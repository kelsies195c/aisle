# Aisle Status

Honest inventory of Phase 1 + Phase 2 + Phase 3 capabilities.

## What works

- **Barcode scan & lookup:** Camera barcode scanner (`BarcodeDetector` API with `@zxing/browser` fallback) plus manual barcode entry and Open Food Facts name search (`cgi/search.pl`).
- **Product imagery & zero-shift placeholders:** Uses Open Food Facts `image_front_small_url` / `image_front_url` (`ProductThumb`) with lazy loading in lists/search/history, eager loading on the active card, fixed dimensions, and tinted category-emoji / initials placeholders on missing or loading images.
- **Not-found & offline label OCR:** Dedicated "Not in the database yet" screen with an "Add it on Open Food Facts" link and an offline `tesseract.js` photo-to-ingredients workflow. Worker, WASM LSTM cores, and `eng.traineddata.gz` are served from `/public/tesseract/` (zero CDN requests at runtime), and extracted text is editable before querying.
- **Household profile & instant check:** `localStorage`-persisted profile with optional names, 14 EU allergens, 7 diet preferences, and custom avoid-list words. Home shows a "Your household" chip row when configured, a "Recent scans" history row (last 20 scans), and a first-visit "How it works" guide. Every product card and shopping list item shows a deterministic green/amber/red check naming matched allergens, traces, or ingredients plus "check the pack" wording. Profile context is also forwarded to `/api/ask`.
- **Shopping list:** Add from product cards, search rows, `ProductList` rows (`+ List` target), or OpenUI `Mutation("addToList", ...)` buttons. Persists in `localStorage`, groups items by grocery aisle/category, supports checking off, clearing checked, removing, reopening products, and plain-text copy/share.
- **Streamed OpenUI screens & live source viewer:** `/api/ask` streams UTF-8 text chunks unbuffered through Cloudflare Pages Functions (`no-transform` + `identity`) into `@openuidev/react-lang` `Renderer`. While streaming, a slim "Building your screen…" bar shows live parsed component count (`onParseResult`), and a collapsible "View OpenUI" drawer (closed by default) reveals syntax-coloured OpenUI Lang streaming in monospace. `FilterChips` re-query Open Food Facts (`Query("similar", ...)`) with an animated "0 model calls" badge on filter updates.
- **Visual system & responsive layout:** Unified CSS variable tokens in `src/styles/aisle.css` (warm off-white canvas, deep green + amber accents, official Nutri-Score A–E colours, 8 px spacing grid, 16–20 px card radii, 28/22/16/13 type scale, tuned dark mode, 180 ms entrance animations respecting `prefers-reduced-motion`). Single-column on mobile (390 px) and two-column sticky answer layout on desktop (1280 px), with arm's-length Verdict hierarchy and user-friendly status pill (`Live · <model> · <n> left this hour` / `Demo answers (live model resting)`).
- **Rate limits & secret safety:** 12/hour per IP, 300/day global, 400-char prompt limit, 16 KB body limit, API key kept server-side and redacted from streamed errors.
- **PWA & error handling:** `manifest.webmanifest`, 192/512 PNG + SVG icons, `public/sw.js` app-shell/asset caching, offline/camera/OFF/quota fallbacks, verified at 390 px and 1280 px in light and dark modes (10 screenshots under `docs/shots/`).
- **Tests:** 30 Vitest unit/component tests, Playwright smoke test, Playwright recorded E2E (including offline Tesseract OCR fixture and mid-stream OpenUI drawer), and Playwright live streaming E2E against `wrangler pages dev`.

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
