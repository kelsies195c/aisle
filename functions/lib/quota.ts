export interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface AisleEnv {
  OPENUI_LLM_API_BASE?: string;
  OPENUI_LLM_API_KEY?: string;
  OPENUI_LLM_MODEL?: string;
  AISLE_LIVE?: string;
  AISLE_PER_IP_HOUR?: string;
  AISLE_PER_DAY?: string;
  AISLE_QUOTA?: KVNamespaceLike;
}

export const HOUR_CAP = 30;
export const DAY_CAP = 500;
export const MAX_PROMPT_CHARS = 400;
export const MAX_BODY_BYTES = 16 * 1024; // 16 KB

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = Number(raw.trim());
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

export function resolveQuotaCaps(
  env: Pick<AisleEnv, "AISLE_PER_IP_HOUR" | "AISLE_PER_DAY">,
): { hourCap: number; dayCap: number } {
  return {
    hourCap: parsePositiveInt(env.AISLE_PER_IP_HOUR, HOUR_CAP),
    dayCap: parsePositiveInt(env.AISLE_PER_DAY, DAY_CAP),
  };
}

const HOUR_MS = 60 * 60 * 1000;

export interface QuotaSnapshot {
  live: boolean;
  model: string;
  hourLeft: number;
  hourCap: number;
  dayLeft: number;
  dayCap: number;
}

export type QuotaTakeResult =
  | { ok: true; snapshot: QuotaSnapshot }
  | {
      ok: false;
      scope: "ip" | "day";
      retryAfter: number;
      error: string;
      snapshot: QuotaSnapshot;
    };

export class InMemoryQuotaStore {
  private ipHits = new Map<string, number[]>();
  private dayKey = "";
  private dayUsed = 0;

  constructor(private now: () => number = Date.now) {}

  private pruneIp(ip: string, t: number): number[] {
    const list = (this.ipHits.get(ip) ?? []).filter((ts) => t - ts < HOUR_MS);
    if (list.length) this.ipHits.set(ip, list);
    else this.ipHits.delete(ip);
    return list;
  }

  private syncDay(t: number) {
    const key = new Date(t).toISOString().slice(0, 10);
    if (this.dayKey !== key) {
      this.dayKey = key;
      this.dayUsed = 0;
    }
  }

  peek(
    ip: string,
    caps: { hourCap?: number; dayCap?: number } = {},
  ): { hourLeft: number; dayLeft: number } {
    const hourCap = caps.hourCap ?? HOUR_CAP;
    const dayCap = caps.dayCap ?? DAY_CAP;
    const t = this.now();
    this.syncDay(t);
    const hits = this.pruneIp(ip, t);
    return {
      hourLeft: Math.max(0, hourCap - hits.length),
      dayLeft: Math.max(0, dayCap - this.dayUsed),
    };
  }

  take(
    ip: string,
    caps: { hourCap?: number; dayCap?: number } = {},
  ): { ok: true; hourLeft: number; dayLeft: number } | { ok: false; scope: "ip" | "day"; retryAfter: number; hourLeft: number; dayLeft: number } {
    const hourCap = caps.hourCap ?? HOUR_CAP;
    const dayCap = caps.dayCap ?? DAY_CAP;
    const t = this.now();
    this.syncDay(t);
    const hits = this.pruneIp(ip, t);

    if (this.dayUsed >= dayCap) {
      const d = new Date(t);
      const nextMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
      return {
        ok: false,
        scope: "day",
        retryAfter: Math.max(1, Math.ceil((nextMidnight - t) / 1000)),
        hourLeft: Math.max(0, hourCap - hits.length),
        dayLeft: 0,
      };
    }

    if (hits.length >= hourCap) {
      const oldest = Math.min(...hits);
      return {
        ok: false,
        scope: "ip",
        retryAfter: Math.max(1, Math.ceil((oldest + HOUR_MS - t) / 1000)),
        hourLeft: 0,
        dayLeft: Math.max(0, dayCap - this.dayUsed),
      };
    }

    hits.push(t);
    this.ipHits.set(ip, hits);
    this.dayUsed += 1;

    return {
      ok: true,
      hourLeft: Math.max(0, hourCap - hits.length),
      dayLeft: Math.max(0, dayCap - this.dayUsed),
    };
  }
}

export const defaultMemoryQuota = new InMemoryQuotaStore();

export function isLiveEnabled(env: Pick<AisleEnv, "AISLE_LIVE">): boolean {
  const raw = env.AISLE_LIVE?.trim().toLowerCase();
  if (!raw) return true; // default 1
  return raw !== "0" && raw !== "false" && raw !== "off";
}

export function clientIp(headers: Headers): string {
  const cf = headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const fwd = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (fwd) return fwd;
  return headers.get("x-real-ip")?.trim() || "local";
}

export function leftHeaderValue(snap: { hourLeft: number; dayLeft: number }): string {
  return String(Math.max(0, Math.min(snap.hourLeft, snap.dayLeft)));
}

export async function getQuotaSnapshot(
  ip: string,
  env: AisleEnv,
  memoryStore: InMemoryQuotaStore = defaultMemoryQuota,
  now: () => number = Date.now,
): Promise<QuotaSnapshot> {
  const live = isLiveEnabled(env);
  const model = env.OPENUI_LLM_MODEL?.trim() || "recorded";
  const { hourCap, dayCap } = resolveQuotaCaps(env);

  if (env.AISLE_QUOTA) {
    const iso = new Date(now()).toISOString();
    const dayKey = `day:${iso.slice(0, 10)}`;
    const hourKey = `ip:${ip}:${iso.slice(0, 13)}`;
    const [dayRaw, hourRaw] = await Promise.all([env.AISLE_QUOTA.get(dayKey), env.AISLE_QUOTA.get(hourKey)]);
    const dayUsed = Number(dayRaw ?? 0) || 0;
    const hourUsed = Number(hourRaw ?? 0) || 0;
    return {
      live,
      model,
      hourLeft: Math.max(0, hourCap - hourUsed),
      hourCap,
      dayLeft: Math.max(0, dayCap - dayUsed),
      dayCap,
    };
  }

  const mem = memoryStore.peek(ip, { hourCap, dayCap });
  return {
    live,
    model,
    hourLeft: mem.hourLeft,
    hourCap,
    dayLeft: mem.dayLeft,
    dayCap,
  };
}

export async function consumeQuota(
  ip: string,
  env: AisleEnv,
  memoryStore: InMemoryQuotaStore = defaultMemoryQuota,
  now: () => number = Date.now,
): Promise<QuotaTakeResult> {
  const live = isLiveEnabled(env);
  const model = env.OPENUI_LLM_MODEL?.trim() || "recorded";
  const { hourCap, dayCap } = resolveQuotaCaps(env);

  if (env.AISLE_QUOTA) {
    const t = now();
    const iso = new Date(t).toISOString();
    const dayKey = `day:${iso.slice(0, 10)}`;
    const hourKey = `ip:${ip}:${iso.slice(0, 13)}`;
    const [dayRaw, hourRaw] = await Promise.all([env.AISLE_QUOTA.get(dayKey), env.AISLE_QUOTA.get(hourKey)]);
    const dayUsed = Number(dayRaw ?? 0) || 0;
    const hourUsed = Number(hourRaw ?? 0) || 0;

    if (dayUsed >= dayCap) {
      const d = new Date(t);
      const nextMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
      return {
        ok: false,
        scope: "day",
        retryAfter: Math.max(1, Math.ceil((nextMidnight - t) / 1000)),
        error: `Today's shared live budget (${dayCap}/day) is used up. Playing recorded answers instead.`,
        snapshot: {
          live,
          model,
          hourLeft: Math.max(0, hourCap - hourUsed),
          hourCap,
          dayLeft: 0,
          dayCap,
        },
      };
    }

    if (hourUsed >= hourCap) {
      const d = new Date(t);
      const nextHour = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours() + 1);
      return {
        ok: false,
        scope: "ip",
        retryAfter: Math.max(1, Math.ceil((nextHour - t) / 1000)),
        error: `You have used all ${hourCap} live answers this hour. Recorded demo answers still work right away.`,
        snapshot: {
          live,
          model,
          hourLeft: 0,
          hourCap,
          dayLeft: Math.max(0, dayCap - dayUsed),
          dayCap,
        },
      };
    }

    const nextDay = dayUsed + 1;
    const nextHour = hourUsed + 1;
    await Promise.all([
      env.AISLE_QUOTA.put(dayKey, String(nextDay), { expirationTtl: 2 * 86400 }),
      env.AISLE_QUOTA.put(hourKey, String(nextHour), { expirationTtl: 7200 }),
    ]);

    return {
      ok: true,
      snapshot: {
        live,
        model,
        hourLeft: Math.max(0, hourCap - nextHour),
        hourCap,
        dayLeft: Math.max(0, dayCap - nextDay),
        dayCap,
      },
    };
  }

  const res = memoryStore.take(ip, { hourCap, dayCap });
  const snapshot: QuotaSnapshot = {
    live,
    model,
    hourLeft: res.hourLeft,
    hourCap,
    dayLeft: res.dayLeft,
    dayCap,
  };
  if (!res.ok) {
    return {
      ok: false,
      scope: res.scope,
      retryAfter: res.retryAfter,
      error:
        res.scope === "day"
          ? `Today's shared live budget (${dayCap}/day) is used up. Playing recorded answers instead.`
          : `You have used all ${hourCap} live answers this hour. Recorded demo answers still work right away.`,
      snapshot,
    };
  }
  return { ok: true, snapshot };
}
