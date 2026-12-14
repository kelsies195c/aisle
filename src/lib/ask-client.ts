import type { QuotaSnapshot } from "../../functions/lib/quota";
import { translateIngredientsOffline, type SupportedLang } from "./i18n";
import { trimProductForModel, type ProductSummary } from "./off";
import type { TrimmedProfile } from "./profile";
import { findRecording, type RecordingFile } from "./recordings";

export type AskFallbackKind = "live_off" | "offline" | "quota" | "model";
export type AskMode = "ask" | "meal" | "weekly" | "translate" | "substitute" | "cook_edit";

export interface CookAskContext {
  dish?: string;
  ingredient?: string;
  quantity?: string;
  step?: string;
  substitute?: string;
  ratio?: string;
  fromStepIndex?: number;
  remainingSteps?: string[];
  currentProgram?: string;
}

export interface AskResult {
  source: "live" | "recorded";
  reason?: string;
  fallbackKind?: AskFallbackKind;
  program: string;
  hourLeft?: number;
}

export async function fetchQuota(fetchImpl: typeof fetch = fetch): Promise<QuotaSnapshot | null> {
  try {
    const res = await fetchImpl("/api/quota", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as QuotaSnapshot;
  } catch {
    return null;
  }
}

export function stripMarkdownFences(raw: string): string {
  return raw
    .replace(/^```(?:openui-lang|openui)?\s*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .trimStart();
}

async function playRecording(
  recording: RecordingFile,
  onPartial: (program: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  let acc = "";
  for (const step of recording.chunks) {
    if (signal?.aborted) break;
    if (step.dt > 0) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, Math.min(step.dt, 120));
        signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true },
        );
      });
    }
    if (signal?.aborted) break;
    acc += step.chunk;
    onPartial(stripMarkdownFences(acc));
  }
  return stripMarkdownFences(acc);
}

export async function askAisle(opts: {
  question: string;
  products: ProductSummary[];
  profile?: TrimmedProfile | null;
  lang?: SupportedLang;
  mode?: AskMode;
  cookContext?: CookAskContext;
  liveEnabled: boolean;
  /** Play the matching recording without calling the live model (Try asking cards). */
  recordedOnly?: boolean;
  onPartial: (program: string) => void;
  onQuotaLeft?: (left: number) => void;
  signal?: AbortSignal;
}): Promise<AskResult> {
  const { question, products, profile, lang = "en", mode = "ask", cookContext, liveEnabled, recordedOnly, onPartial, onQuotaLeft, signal } = opts;

  const fallbackToRecording = async (reason?: string, fallbackKind?: AskFallbackKind): Promise<AskResult> => {
    const rec = findRecording(products, question, profile, { lang, mode });
    const program = await playRecording(rec, onPartial, signal);
    return { source: "recorded", reason, fallbackKind, program };
  };

  if (recordedOnly) {
    const rec = findRecording(products, question, profile, { lang, mode });
    const program = await playRecording(rec, onPartial, signal);
    return { source: "recorded", reason: "Recorded answer", fallbackKind: "live_off", program };
  }

  if (!liveEnabled) {
    return fallbackToRecording("Demo answers (live model resting)", "live_off");
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return fallbackToRecording("You appear to be offline — playing a recorded answer instead.", "offline");
  }

  try {
    const trimmedProducts = products.slice(0, 12).map((p) => {
      const t = trimProductForModel(p);
      if (products.length > 2) {
        return { ...t, ingredientsText: t.ingredientsText.slice(0, 500) };
      }
      return t;
    });
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: question.trim().slice(0, 400),
        products: trimmedProducts,
        lang,
        mode,
        ...(cookContext ? { cookContext } : {}),
        ...(profile ? { profile } : {}),
      }),
      signal,
    });

    const leftHeader = res.headers.get("x-aisle-left");
    if (leftHeader != null && leftHeader !== "") {
      const n = Number(leftHeader);
      if (Number.isFinite(n)) onQuotaLeft?.(n);
    }

    if (!res.ok || !res.body) {
      const payload = (await res.json().catch(() => null)) as { error?: string; live?: boolean } | null;
      const kind: AskFallbackKind =
        res.status === 429 ? "quota" : res.status === 503 && payload?.live === false ? "live_off" : "model";
      return fallbackToRecording(payload?.error || `Live model unavailable (${res.status})`, kind);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let raw = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      raw += decoder.decode(value, { stream: true });
      onPartial(stripMarkdownFences(raw));
    }
    raw += decoder.decode();
    const finalProgram = stripMarkdownFences(raw);
    if (!finalProgram.trim()) {
      return fallbackToRecording("Empty response from live model — playing a recorded answer instead.", "model");
    }
    onPartial(finalProgram);
    return {
      source: "live",
      program: finalProgram,
      hourLeft: leftHeader != null ? Number(leftHeader) : undefined,
    };
  } catch (err) {
    if (signal?.aborted) {
      return { source: "live", program: "" };
    }
    const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;
    const msg = err instanceof Error ? err.message : "Network error";
    return fallbackToRecording(
      isOffline ? "You appear to be offline — playing a recorded answer instead." : msg,
      isOffline ? "offline" : "model",
    );
  }
}

export async function translateIngredientsText(opts: {
  text: string;
  targetLang: SupportedLang;
  liveEnabled: boolean;
}): Promise<{ translated: string; source: "live" | "local" }> {
  const { text, targetLang, liveEnabled } = opts;
  const fallback = () => ({
    translated: translateIngredientsOffline(text, targetLang),
    source: "local" as const,
  });

  if (!liveEnabled || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    return fallback();
  }

  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: text.trim().slice(0, 400),
        products: [],
        lang: targetLang,
        mode: "translate",
      }),
    });
    if (!res.ok || !res.body) return fallback();
    const translated = (await res.text()).trim();
    if (!translated) return fallback();
    return { translated, source: "live" };
  } catch {
    return fallback();
  }
}
