import { buildAisleSystemPrompt } from "../../src/lib/prompt";
import {
  clientIp,
  consumeQuota,
  defaultMemoryQuota,
  getQuotaSnapshot,
  isLiveEnabled,
  leftHeaderValue,
  MAX_BODY_BYTES,
  MAX_PROMPT_CHARS,
  type AisleEnv,
  type InMemoryQuotaStore,
} from "../lib/quota";

const MAX_TOKENS = 2048;

let cachedSystemPrompt: string | null = null;
function getSystemPrompt(): string {
  if (!cachedSystemPrompt) cachedSystemPrompt = buildAisleSystemPrompt();
  return cachedSystemPrompt;
}

function redactSecret(text: string, apiKey?: string): string {
  if (!apiKey || apiKey.length < 4) return text;
  return text.split(apiKey).join("[redacted]");
}

function jsonError(status: number, body: Record<string, unknown>, extraHeaders?: Record<string, string>): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

/**
 * Streams OpenAI SSE `choices[0].delta.content` chunks immediately as UTF-8 text chunks.
 * Never buffers the full completion and strips any accidental secret echo.
 */
function streamUpstreamToText(
  upstreamBody: ReadableStream<Uint8Array>,
  apiKey?: string,
): ReadableStream<Uint8Array> {
  const reader = upstreamBody.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let lineBuf = "";
  let sawSse = false;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          const tail = lineBuf.trim();
          if (tail && !sawSse) {
            controller.enqueue(encoder.encode(redactSecret(tail, apiKey)));
          }
          controller.close();
          return;
        }

        const chunkStr = decoder.decode(value, { stream: true });
        lineBuf += chunkStr;

        const lines = lineBuf.split("\n");
        lineBuf = lines.pop() ?? "";

        let emitted = false;
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          if (line.startsWith("data:")) {
            sawSse = true;
            const payload = line.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;
            try {
              const parsed = JSON.parse(payload) as {
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const delta = parsed.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta.length > 0) {
                controller.enqueue(encoder.encode(redactSecret(delta, apiKey)));
                emitted = true;
              }
            } catch {
              // Ignore malformed partial SSE frames
            }
          } else if (!sawSse && !line.startsWith(":")) {
            controller.enqueue(encoder.encode(redactSecret(rawLine + "\n", apiKey)));
            emitted = true;
          }
        }
        if (emitted) return;
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}

export interface AskDeps {
  fetchImpl?: typeof fetch;
  memoryStore?: InMemoryQuotaStore;
  now?: () => number;
}

export async function handleAsk(request: Request, env: AisleEnv, deps: AskDeps = {}): Promise<Response> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const memoryStore = deps.memoryStore ?? defaultMemoryQuota;
  const now = deps.now ?? Date.now;
  const ip = clientIp(request.headers);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }
  if (request.method !== "POST") {
    return jsonError(405, { error: "POST only" });
  }

  if (!isLiveEnabled(env)) {
    const snap = await getQuotaSnapshot(ip, env, memoryStore, now);
    return jsonError(
      503,
      { error: "Live model is resting. Playing demo answers.", live: false },
      { "x-aisle-left": leftHeaderValue(snap) },
    );
  }

  const declaredLen = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLen) && declaredLen > MAX_BODY_BYTES) {
    return jsonError(413, { error: "Request body is larger than the 16 KB limit." });
  }

  const rawBuffer = await request.arrayBuffer();
  if (rawBuffer.byteLength > MAX_BODY_BYTES) {
    return jsonError(413, { error: "Request body is larger than the 16 KB limit." });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(rawBuffer));
  } catch {
    return jsonError(400, { error: "Expected JSON body." });
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return jsonError(400, { error: "Expected a JSON object." });
  }

  const record = parsed as {
    question?: unknown;
    products?: unknown;
    profile?: unknown;
    lang?: unknown;
    mode?: unknown;
  };
  if (typeof record.question !== "string" || !record.question.trim()) {
    return jsonError(400, { error: "question is required." });
  }
  const question = record.question.trim();
  if (question.length > MAX_PROMPT_CHARS) {
    return jsonError(400, {
      error: `Question is too long (${question.length}/${MAX_PROMPT_CHARS} chars max).`,
    });
  }

  const mode =
    record.mode === "meal" || record.mode === "weekly" || record.mode === "translate"
      ? record.mode
      : "ask";

  const LANG_NAMES: Record<string, string> = {
    en: "English",
    tr: "Turkish",
    de: "German",
    fr: "French",
    es: "Spanish",
    hi: "Hindi",
  };
  const langCode = typeof record.lang === "string" && record.lang in LANG_NAMES ? record.lang : "en";
  const langName = LANG_NAMES[langCode] ?? "English";

  const productsArr = Array.isArray(record.products) ? record.products : [];
  if (mode === "meal") {
    if (productsArr.length > 12) {
      return jsonError(400, { error: "products must contain at most 12 product objects." });
    }
  } else if (mode === "translate") {
    if (productsArr.length > 12) {
      return jsonError(400, { error: "products must contain at most 12 product objects." });
    }
  } else if (!Array.isArray(record.products) || productsArr.length === 0 || productsArr.length > 12) {
    return jsonError(400, { error: "products must contain 1 to 12 product objects." });
  }

  let profileContext = "";
  if (record.profile && typeof record.profile === "object" && !Array.isArray(record.profile)) {
    const strArr = (v: unknown, max: number) =>
      Array.isArray(v)
        ? v
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .map((x) => x.trim().slice(0, 40))
            .slice(0, max)
        : [];
    const p = record.profile as {
      people?: unknown;
      names?: unknown;
      allergies?: unknown;
      diets?: unknown;
      avoidWords?: unknown;
    };

    if (Array.isArray(p.people)) {
      const people = p.people
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object" && !Array.isArray(x)))
        .slice(0, 10)
        .map((person) => ({
          name: typeof person.name === "string" && person.name.trim() ? person.name.trim().slice(0, 40) : "Me",
          allergies: strArr(person.allergies, 14),
          diets: strArr(person.diets, 7),
          avoidWords: strArr(person.avoidWords, 20),
          ...(person.isGuest === true ? { isGuest: true } : {}),
        }))
        .filter((person) => person.allergies.length || person.diets.length || person.avoidWords.length);
      if (people.length > 0) {
        profileContext = `\n\nHousehold profile JSON:\n${JSON.stringify({ people })}`;
      }
    } else {
      const compact = {
        ...(typeof p.names === "string" && p.names.trim() ? { names: p.names.trim().slice(0, 60) } : {}),
        allergies: strArr(p.allergies, 14),
        diets: strArr(p.diets, 7),
        avoidWords: strArr(p.avoidWords, 20),
      };
      if (compact.allergies.length || compact.diets.length || compact.avoidWords.length) {
        profileContext = `\n\nHousehold profile JSON:\n${JSON.stringify(compact)}`;
      }
    }
  }

  const apiBase = env.OPENUI_LLM_API_BASE?.trim();
  const apiKey = env.OPENUI_LLM_API_KEY?.trim();
  const model = env.OPENUI_LLM_MODEL?.trim();
  if (!apiBase || !apiKey || !model) {
    return jsonError(503, { error: "Model endpoint is not configured on this server." });
  }

  const quota = await consumeQuota(ip, env, memoryStore, now);
  if (!quota.ok) {
    return jsonError(
      429,
      {
        error: quota.error,
        scope: quota.scope,
        hourLeft: quota.snapshot.hourLeft,
        dayLeft: quota.snapshot.dayLeft,
        retryAfter: quota.retryAfter,
      },
      {
        "x-aisle-left": leftHeaderValue(quota.snapshot),
        "Retry-After": String(quota.retryAfter),
      },
    );
  }

  const base = apiBase.replace(/\/$/, "");
  const upstreamUrl = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
  const langRule =
    langCode === "en"
      ? ""
      : `\nLanguage requirement: Write all user-visible labels, titles, reasons, dish names, ingredients, steps, and notes in ${langName} (${langCode}). Keep openui-lang component names, enum keywords, and $variable identifiers in English.`;

  const isTranslate = mode === "translate";
  const systemContent = isTranslate
    ? `You are a literal grocery-label translator. Translate the provided ingredients list accurately into ${langName} (${langCode}). Output ONLY the translated ingredients text with no commentary, no quotes, and no markdown.`
    : getSystemPrompt();
  const userMessage = isTranslate
    ? `Translate into ${langName}:\n${question}`
    : `Question: ${question}${profileContext}${langRule}\n\nProducts JSON:\n${JSON.stringify(productsArr)}`;

  let upstream: Response;
  try {
    upstream = await fetchImpl(upstreamUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        stream: true,
        max_tokens: MAX_TOKENS,
        temperature: 0.1,
        messages: [
          { role: "system", content: systemContent },
          { role: "user", content: userMessage },
        ],
      }),
    });
  } catch {
    return jsonError(
      502,
      { error: "Could not reach the model upstream." },
      { "x-aisle-left": leftHeaderValue(quota.snapshot) },
    );
  }

  if (!upstream.ok || !upstream.body) {
    return jsonError(
      upstream.status >= 400 ? upstream.status : 502,
      { error: `Model upstream returned status ${upstream.status}.` },
      { "x-aisle-left": leftHeaderValue(quota.snapshot) },
    );
  }

  const stream = streamUpstreamToText(upstream.body, apiKey);
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "Content-Encoding": "identity",
      "X-Content-Type-Options": "nosniff",
      "x-aisle-left": leftHeaderValue(quota.snapshot),
      "x-aisle-model": model,
    },
  });
}

export const onRequestOptions = async () => new Response(null, { status: 204 });

export const onRequestPost = async (context: { request: Request; env: AisleEnv }) => {
  return handleAsk(context.request, context.env);
};
