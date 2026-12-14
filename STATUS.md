# Aisle Status

Honest inventory of Phase 1 + Phase 2 capabilities.

## What works

- **Barcode scan & lookup:** Camera barcode scanner (`BarcodeDetector` API with `@zxing/browser` fallback) plus manual barcode entry and Open Food Facts name search (`cgi/search.pl`).
- **Not-found & offline label OCR:** Dedicated "Not in the database yet" screen with an "Add it on Open Food Facts" link and an offline `tesseract.js` photo-to-ingredients workflow. Worker, WASM LSTM cores, and `eng.traineddata.gz` are served from `/public/tesseract/` (zero CDN requests at runtime), and extracted text is editable before querying.
- **Household profile & instant check:** `localStorage`-persisted profile with optional names, 14 EU allergens, 7 diet preferences, and custom avoid-list words. Every product card and shopping list item shows a deterministic green/amber/red check naming matched allergens, traces, or ingredients (with case/accent normalization and synonym matching) plus "check the pack" wording. Profile context is also forwarded to `/api/ask`.
- **Shopping list:** Add from product cards, search rows, `ProductList` items, or OpenUI `Mutation("addToList", ...)` buttons. Persists in `localStorage`, groups items by grocery aisle/category, supports checking off, clearing checked, removing, reopening products, and plain-text copy/share.
- **Scan history:** Stores the last 20 scanned, searched, or OCR products in `localStorage` for one-tap reload.
- **Streamed OpenUI screens & 0-call tools:** `/api/ask` streams UTF-8 text chunks unbuffered through Cloudflare Pages Functions (`no-transform` + `identity`) into `@openuidev/react-lang` `Renderer`. `FilterChips` re-query Open Food Facts (`Query("similar", ...)`) with 0 model calls.
- **Rate limits & secret safety:** 12/hour per IP, 300/day global, 400-char prompt limit, 16 KB body limit, API key kept server-side and redacted from streamed errors.
- **PWA & polish:** `manifest.webmanifest`, 192/512 PNG + SVG icons, `public/sw.js` app-shell/asset caching, light & dark themes, loading skeletons, readable error fallbacks (camera denied, no camera, offline, OFF down, quota spent, model error), verified at 390 px and 1280 px.
- **Tests:** 26 Vitest unit tests, Playwright recorded E2E (including offline Tesseract OCR fixture), and Playwright live streaming E2E against `wrangler pages dev`.

## What is recorded

- `recordings/` contains 10 multi-chunk live-recorded OpenUI Lang streams captured from `qwen3-next-80b-instruct` via `wrangler pages dev`:
  - `nutella-hazelnut.json`, `nutella-less-sugar.json`, `nutella-price-100g.json`
  - `cocacola-additives.json`
  - `weetabix-less-sugar.json`
  - `biscoff-alternatives.json`
  - `pringles-e471.json`
  - `oatdrink-allergens.json`
  - `nutella-vs-biscoff.json`, `nutella-vs-oatdrink.json`
- Arbitrary custom questions in offline/recorded mode fall back to deterministic template builders in `src/lib/recordings.ts` when no exact or fuzzy recording matches.

## What is partial

- **OCR nutrition values:** Label photo OCR extracts ingredients text and E-number additives, not structured per-100 g nutrition tables (Nutri-Score/NOVA remain `—` on photographed products unless looked up by barcode).
- **Camera barcode scanning in CI:** Headless Chromium has no physical camera, so live camera frame decoding is verified via error-handling tests and fallback paths rather than a physical camera feed.
- **KV quota binding:** `wrangler.toml` keeps `AISLE_QUOTA` commented out until provisioned for production; local dev uses `InMemoryQuotaStore`.
