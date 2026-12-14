import { describe, expect, it } from "vitest";
import { handleAsk } from "../functions/api/ask";
import { handleQuota } from "../functions/api/quota";
import { DAY_CAP, HOUR_CAP, InMemoryQuotaStore, type AisleEnv, type KVNamespaceLike } from "../functions/lib/quota";

const SECRET_KEY = "sk-test-super-secret-do-not-leak-987654";

function makeEnv(overrides: Partial<AisleEnv> = {}): AisleEnv {
  return {
    OPENUI_LLM_API_BASE: "https://fake-llm.example/v1",
    OPENUI_LLM_API_KEY: SECRET_KEY,
    OPENUI_LLM_MODEL: "test-model",
    AISLE_LIVE: "1",
    ...overrides,
  };
}

function makeAskRequest(body: unknown, ip = "203.0.113.10") {
  return new Request("https://aisle.pages.dev/api/ask", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "cf-connecting-ip": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Pages Function /api/ask & /api/quota", () => {
  it("streams chunks incrementally without buffering and never leaks the API key", async () => {
    const store = new InMemoryQuotaStore(() => 1_700_000_000_000);
    const encoder = new TextEncoder();

    const fakeFetch: typeof fetch = async (_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      expect(auth).toBe(`Bearer ${SECRET_KEY}`);

      // Emit 3 delayed SSE chunks (plus an intentional secret echo to verify redaction)
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"root = Stack([v])\\n"}}]}\n\n'));
          await new Promise((r) => setTimeout(r, 15));
          controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"v = Verdict(\\"contains\\", "}}]}\n\n'));
          await new Promise((r) => setTimeout(r, 15));
          controller.enqueue(
            encoder.encode(
              `data: {"choices":[{"delta":{"content":"\\"CONTAINS HAZELNUT\\", [\\"ok ${SECRET_KEY}\\"])"}}]}\n\n`,
            ),
          );
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        },
      });

      return new Response(stream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      });
    };

    const res = await handleAsk(
      makeAskRequest({
        question: "Can my kid with a hazelnut allergy eat this?",
        products: [{ code: "3017620422003", name: "Nutella" }],
      }),
      makeEnv(),
      { fetchImpl: fakeFetch, memoryStore: store },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("x-aisle-left")).toBe(String(HOUR_CAP - 1));
    expect(res.body).toBeTruthy();

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    const receivedPieces: string[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      receivedPieces.push(decoder.decode(value, { stream: true }));
    }

    // Must arrive in multiple streamed pieces, not buffered into one blob
    expect(receivedPieces.length).toBeGreaterThanOrEqual(2);
    const full = receivedPieces.join("");
    expect(full).toContain("root = Stack([v])");
    expect(full).toContain("CONTAINS HAZELNUT");
    expect(full).not.toContain(SECRET_KEY);
    expect(JSON.stringify([...res.headers.entries()])).not.toContain(SECRET_KEY);
  });

  it("enforces 400-char prompt limit and 16 KB body limit", async () => {
    const store = new InMemoryQuotaStore();
    const longQ = "x".repeat(401);
    const resQ = await handleAsk(
      makeAskRequest({ question: longQ, products: [{ code: "1" }] }),
      makeEnv(),
      { memoryStore: store },
    );
    expect(resQ.status).toBe(400);

    const bigBody = JSON.stringify({
      question: "Compare?",
      products: [{ code: "1", padding: "a".repeat(17_000) }],
    });
    const resBig = await handleAsk(makeAskRequest(bigBody), makeEnv(), { memoryStore: store });
    expect(resBig.status).toBe(413);
  });

  it("enforces default 30/hour per-IP limit and reports remaining via x-aisle-left and /api/quota", async () => {
    const store = new InMemoryQuotaStore(() => 1_700_000_000_000);
    const okUpstream: typeof fetch = async () =>
      new Response('data: {"choices":[{"delta":{"content":"root = Stack([])"}}]}\n\n', { status: 200 });

    for (let i = 0; i < HOUR_CAP; i++) {
      const r = await handleAsk(
        makeAskRequest({ question: "Any nuts?", products: [{ code: "3017620422003" }] }, "198.51.100.7"),
        makeEnv(),
        { fetchImpl: okUpstream, memoryStore: store },
      );
      expect(r.status).toBe(200);
      expect(r.headers.get("x-aisle-left")).toBe(String(HOUR_CAP - 1 - i));
    }

    // 31st request from same IP -> 429
    const blocked = await handleAsk(
      makeAskRequest({ question: "Any nuts?", products: [{ code: "3017620422003" }] }, "198.51.100.7"),
      makeEnv(),
      { fetchImpl: okUpstream, memoryStore: store },
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("x-aisle-left")).toBe("0");
    const errJson = (await blocked.json()) as { error: string; scope: string };
    expect(errJson.scope).toBe("ip");
    expect(errJson.error).toContain("30");

    // GET /api/quota returns matching 0 hourLeft
    const qRes = await handleQuota(
      new Request("https://aisle.pages.dev/api/quota", { headers: { "cf-connecting-ip": "198.51.100.7" } }),
      makeEnv(),
      store,
    );
    expect(qRes.status).toBe(200);
    const qJson = (await qRes.json()) as { hourLeft: number; dayLeft: number; hourCap: number; dayCap: number };
    expect(qJson.hourLeft).toBe(0);
    expect(qJson.hourCap).toBe(30);
    expect(qJson.dayCap).toBe(500);
    expect(qJson.dayLeft).toBe(DAY_CAP - HOUR_CAP);
  });

  it("uses env-configured AISLE_PER_IP_HOUR and AISLE_PER_DAY in /api/quota and limit messages", async () => {
    const store = new InMemoryQuotaStore(() => 1_700_000_000_000);
    const customEnv = makeEnv({ AISLE_PER_IP_HOUR: "2", AISLE_PER_DAY: "5" });
    const okUpstream: typeof fetch = async () =>
      new Response('data: {"choices":[{"delta":{"content":"root = Stack([])"}}]}\n\n', { status: 200 });

    const initialQuota = await handleQuota(
      new Request("https://aisle.pages.dev/api/quota", { headers: { "cf-connecting-ip": "198.51.100.9" } }),
      customEnv,
      store,
    );
    const initialJson = (await initialQuota.json()) as { hourCap: number; dayCap: number; hourLeft: number; dayLeft: number };
    expect(initialJson.hourCap).toBe(2);
    expect(initialJson.dayCap).toBe(5);
    expect(initialJson.hourLeft).toBe(2);
    expect(initialJson.dayLeft).toBe(5);

    for (let i = 0; i < 2; i++) {
      const r = await handleAsk(
        makeAskRequest({ question: "Any nuts?", products: [{ code: "3017620422003" }] }, "198.51.100.9"),
        customEnv,
        { fetchImpl: okUpstream, memoryStore: store },
      );
      expect(r.status).toBe(200);
    }

    const ipBlocked = await handleAsk(
      makeAskRequest({ question: "Any nuts?", products: [{ code: "3017620422003" }] }, "198.51.100.9"),
      customEnv,
      { fetchImpl: okUpstream, memoryStore: store },
    );
    expect(ipBlocked.status).toBe(429);
    const ipErr = (await ipBlocked.json()) as { error: string; scope: string };
    expect(ipErr.scope).toBe("ip");
    expect(ipErr.error).toContain("all 2 live answers");

    // Exhaust remaining daily cap (5 total) from another IP
    for (let i = 0; i < 3; i++) {
      const r = await handleAsk(
        makeAskRequest({ question: "Any nuts?", products: [{ code: "3017620422003" }] }, `198.51.100.${10 + i}`),
        customEnv,
        { fetchImpl: okUpstream, memoryStore: store },
      );
      expect(r.status).toBe(200);
    }
    const dayBlocked = await handleAsk(
      makeAskRequest({ question: "Any nuts?", products: [{ code: "3017620422003" }] }, "198.51.100.99"),
      customEnv,
      { fetchImpl: okUpstream, memoryStore: store },
    );
    expect(dayBlocked.status).toBe(429);
    const dayErr = (await dayBlocked.json()) as { error: string; scope: string };
    expect(dayErr.scope).toBe("day");
    expect(dayErr.error).toContain("5/day");
  });

  it("uses KV binding AISLE_QUOTA when present and enforces global 500/day cap", async () => {
    const kvData = new Map<string, string>();
    const kv: KVNamespaceLike = {
      get: async (k) => kvData.get(k) ?? null,
      put: async (k, v) => {
        kvData.set(k, v);
      },
    };
    const fixedNow = () => Date.UTC(2026, 11, 14, 10, 0, 0);
    kvData.set("day:2026-12-14", String(DAY_CAP));

    const res = await handleAsk(
      makeAskRequest({ question: "Any nuts?", products: [{ code: "3017620422003" }] }, "192.0.2.55"),
      makeEnv({ AISLE_QUOTA: kv }),
      { now: fixedNow },
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("x-aisle-left")).toBe("0");
    const body = (await res.json()) as { scope: string };
    expect(body.scope).toBe("day");
  });

  it("returns 503 when AISLE_LIVE=0 and never leaks key on upstream errors", async () => {
    const store = new InMemoryQuotaStore();
    const offRes = await handleAsk(
      makeAskRequest({ question: "Any nuts?", products: [{ code: "3017620422003" }] }),
      makeEnv({ AISLE_LIVE: "0" }),
      { memoryStore: store },
    );
    expect(offRes.status).toBe(503);

    const errUpstream: typeof fetch = async () =>
      new Response(`Unauthorized for key ${SECRET_KEY}`, { status: 401 });
    const badRes = await handleAsk(
      makeAskRequest({ question: "Any nuts?", products: [{ code: "3017620422003" }] }),
      makeEnv(),
      { fetchImpl: errUpstream, memoryStore: store },
    );
    expect(badRes.status).toBe(401);
    const txt = await badRes.text();
    expect(txt).not.toContain(SECRET_KEY);
  });

  it("includes household profile context in the upstream prompt when supplied", async () => {
    const store = new InMemoryQuotaStore();
    let capturedUserMessage = "";
    const captureFetch: typeof fetch = async (_url, init) => {
      const payload = JSON.parse(String(init?.body)) as { messages: Array<{ role: string; content: string }> };
      capturedUserMessage = payload.messages.find((m) => m.role === "user")?.content ?? "";
      return new Response('data: {"choices":[{"delta":{"content":"root = Stack([])"}}]}\n\n', { status: 200 });
    };

    const res = await handleAsk(
      makeAskRequest({
        question: "Can we eat this?",
        products: [{ code: "3017620422003", name: "Nutella" }],
        profile: {
          names: "Maya",
          allergies: ["Tree nuts"],
          diets: ["Vegan"],
          avoidWords: ["palm oil"],
        },
      }),
      makeEnv(),
      { fetchImpl: captureFetch, memoryStore: store },
    );
    expect(res.status).toBe(200);
    expect(capturedUserMessage).toContain("Household profile JSON:");
    expect(capturedUserMessage).toContain("Tree nuts");
    expect(capturedUserMessage).toContain("palm oil");
  });

  it("includes multi-person household people[] and allows up to 12 basket products", async () => {
    const store = new InMemoryQuotaStore();
    let capturedUserMessage = "";
    const captureFetch: typeof fetch = async (_url, init) => {
      const payload = JSON.parse(String(init?.body)) as { messages: Array<{ role: string; content: string }> };
      capturedUserMessage = payload.messages.find((m) => m.role === "user")?.content ?? "";
      return new Response('data: {"choices":[{"delta":{"content":"root = Stack([])"}}]}\n\n', { status: 200 });
    };

    const res = await handleAsk(
      makeAskRequest({
        question: "Check my basket",
        products: [
          { code: "1", name: "Nutella" },
          { code: "2", name: "Coca-Cola" },
          { code: "3", name: "Oat Drink" },
        ],
        profile: {
          people: [
            { name: "Me", allergies: ["Tree nuts"], diets: [], avoidWords: [] },
            { name: "Guest (Milk)", allergies: ["Milk"], diets: [], avoidWords: [], isGuest: true },
          ],
        },
      }),
      makeEnv(),
      { fetchImpl: captureFetch, memoryStore: store },
    );
    expect(res.status).toBe(200);
    expect(capturedUserMessage).toContain("Guest (Milk)");
    expect(capturedUserMessage).toContain("Oat Drink");
  });

  it("supports substitute and cook_edit modes with cookContext and edit-mode system prompt", async () => {
    const store = new InMemoryQuotaStore();
    const captured: Array<{ system: string; user: string }> = [];
    const captureFetch: typeof fetch = async (_url, init) => {
      const payload = JSON.parse(String(init?.body)) as { messages: Array<{ role: string; content: string }> };
      captured.push({
        system: payload.messages.find((m) => m.role === "system")?.content ?? "",
        user: payload.messages.find((m) => m.role === "user")?.content ?? "",
      });
      return new Response('data: {"choices":[{"delta":{"content":"root = Stack([])"}}]}\n\n', { status: 200 });
    };

    const subRes = await handleAsk(
      makeAskRequest({
        question: "Substitutes for 2 tbsp tamarind paste in Pad Thai",
        products: [],
        mode: "substitute",
        cookContext: {
          dish: "Pad Thai",
          ingredient: "tamarind paste",
          quantity: "2 tbsp",
          step: "Stir in 2 tbsp tamarind paste.",
          remainingSteps: ["Stir in 2 tbsp tamarind paste.", "Serve with lime."],
        },
        profile: {
          people: [{ name: "Ada", allergies: ["Tree nuts"], diets: [], avoidWords: [] }],
        },
      }),
      makeEnv(),
      { fetchImpl: captureFetch, memoryStore: store },
    );
    expect(subRes.status).toBe(200);
    expect(captured[0].system).toContain("Substitutes(");
    expect(captured[0].user).toContain("Pad Thai");
    expect(captured[0].user).toContain("tamarind paste");
    expect(captured[0].user).toContain("Ada");

    const editRes = await handleAsk(
      makeAskRequest({
        question: "Swap 200 ml cream for oat drink + olive oil",
        products: [],
        mode: "cook_edit",
        cookContext: {
          dish: "Creamy Mushroom Pasta",
          ingredient: "cream",
          substitute: "oat drink + olive oil",
          ratio: "1 cup cream → ¾ cup oat drink + ¼ cup olive oil",
          fromStepIndex: 2,
          currentProgram: 'root = Stack([cook])\ns1 = CookStep("Boil pasta", 600, "10 min", "boil")\ncook = CookSteps("Creamy Mushroom Pasta", 4, [s1])',
        },
      }),
      makeEnv(),
      { fetchImpl: captureFetch, memoryStore: store },
    );
    expect(editRes.status).toBe(200);
    expect(captured[1].system).toContain("## Edit Mode");
    expect(captured[1].user).toContain("Current CookSteps program:");
    expect(captured[1].user).toContain("oat drink + olive oil");
  });
});
