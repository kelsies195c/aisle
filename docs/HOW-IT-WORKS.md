# How Aisle Works

Aisle turns a grocery barcode, search query, or photographed ingredients label into a purpose-built interactive OpenUI screen rather than a linear chat transcript.

## 1. OpenUI Library (`src/lib/library.tsx` & `src/components/openui/AisleComponents.tsx`)

The component library is registered with `createLibrary` (`@openuidev/react-lang`) and exported to `src/generated/spec.json` by `scripts/gen-spec.ts` (`npm run spec`).

- **Root & layout:** `Stack`, `Card`, `Text`, `Tag`, `Button`
- **Allergy & label verdict:** `Verdict(status, title, reasons, note?)`, `IngredientText(text, highlight)`
- **Comparison:** `NutrientCompare(products, rows)` with `CompareRow(nutrient, values, winner?)`
- **Live alternatives:** `FilterChips(options, $selected)` bound to a reactive `$selected` string and `ProductList(query)`
- **Additives & value:** `AdditiveCard(code, name, function, notes)`, `PricePer100g(title, productName, weightGrams, ...)`

`buildAisleSystemPrompt()` (`src/lib/prompt.ts`) generates the system prompt from `spec.json` using `generateSystemPrompt` from `@openuidev/lang-core`, adding OpenUI Lang examples, tool definitions, safety constraints (no medical/dietary advice, `"Check the pack; labels change."`), and the reliability tail (`no for/in loops or list comprehensions; repeat with @Each`).

## 2. Browser Tools — 0 Model Calls (`src/lib/tools.ts`)

`makeAisleToolProvider` supplies OpenUI `Query` and `Mutation` handlers that execute directly in the browser:

| Tool | Kind | Source / Storage | Model Calls |
| --- | --- | --- | --- |
| `product({ barcode })` | `Query` | Open Food Facts `/api/v2/product/{code}.json` (cached in memory) | 0 |
| `similar({ category, sortBy, filters })` | `Query` | Open Food Facts `/api/v2/search` (fallback `/cgi/search.pl`) | 0 |
| `additive({ code })` | `Query` | Bundled E-number reference table (`src/lib/additives.ts`) | 0 |
| `addToList({ code, name, brand, quantity, category })` | `Mutation` | Browser `localStorage` shopping list (`aisle:shopping-list:v1`) | 0 |

When a user taps a `FilterChips` chip, `$selected` updates reactively and OpenUI's `QueryManager` re-runs `Query("similar", ...)` against Open Food Facts without calling `/api/ask`. When the model attaches `addMut = Mutation("addToList", ...)` to a `Button(..., Action([@Run(addMut)]))`, clicking it adds the product straight to the local shopping list.

## 3. Streaming (`/api/ask` & `src/lib/ask-client.ts`)

1. The browser sends `POST /api/ask` with `{ question, products, profile? }`.
2. The Cloudflare Pages Function (`functions/api/ask.ts`) forwards the prompt to the configured OpenAI-compatible `/chat/completions` endpoint with `stream: true`.
3. `streamUpstreamToText` reads upstream SSE `data:` frames and enqueues each `choices[0].delta.content` immediately into a `ReadableStream<Uint8Array>`, redacting the API key if echoed.
4. Response headers include `Cache-Control: no-store, no-transform` and `Content-Encoding: identity` so Cloudflare / `wrangler pages dev` does not buffer chunks for gzip compression.
5. `askAisle` reads chunks incrementally via `res.body.getReader()`, strips any markdown fences, and feeds partial OpenUI Lang strings to `<Renderer response={program} isStreaming={isStreaming} />`.
6. Because the prompt instructs `root = Stack([...])` on line 1, the screen shell mounts immediately and fills in top-to-bottom without layout jumps.

## 4. Server Limits (`functions/lib/quota.ts`)

- **Body size:** `MAX_BODY_BYTES = 16 * 1024` (16 KB, HTTP 413 if exceeded)
- **Question length:** `MAX_PROMPT_CHARS = 400` (HTTP 400 if exceeded)
- **Products:** 1 or 2 trimmed product objects per request
- **Token cap:** `MAX_TOKENS = 2048`
- **Rate limits:** `HOUR_CAP = 12` requests/hour per client IP and `DAY_CAP = 300` requests/day globally (backed by `AISLE_QUOTA` KV when bound, or `InMemoryQuotaStore` locally). Remaining quota is returned in `x-aisle-left` and `GET /api/quota`.
- **Kill switch:** Setting `AISLE_LIVE=0` returns HTTP 503 and plays local `recordings/` instead.

## 5. End-to-End Data Flow

```
Barcode / Search / Label Photo (Tesseract WASM from /tesseract/)
        │
        ▼
ProductSummary (OFF API or edited OCR text)
        │
        ├──► Instant Household Profile Check (local, deterministic, green/amber/red strip)
        ├──► Scan History (last 20 scans in localStorage)
        └──► Question chip or typed question
                │
                ├─ Live mode (AISLE_LIVE=1 & quota > 0 & online)
                │     └─► POST /api/ask ─► streamed OpenUI Lang ─► <Renderer />
                │
                └─ Recorded fallback (AISLE_LIVE=0 / 429 / offline / upstream error)
                      └─► recordings/*.json ─► chunked replay ─► <Renderer />
```
