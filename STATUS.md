# Aisle Status

Honest inventory of Phase 1 + Phase 2 + Phase 3 + Phase 4 capabilities.

## What works

- **Barcode scan & lookup:** Camera barcode scanner (`BarcodeDetector` API with `@zxing/browser` fallback) plus manual barcode entry and Open Food Facts name search (`cgi/search.pl`).
- **Product imagery & zero-shift placeholders:** Uses Open Food Facts `image_front_small_url` / `image_front_url` (`ProductThumb`) with lazy loading in lists/search/history, eager loading on the active card, fixed dimensions, and category/initials placeholders on missing or loading images.
- **Not-found & offline label OCR:** Dedicated "Not in the database yet" view with an "Add it on Open Food Facts" link and an offline `tesseract.js` photo-to-ingredients workflow. Worker, WASM LSTM cores, and `eng.traineddata.gz` are served from `/public/tesseract/` (zero CDN requests at runtime), and extracted text is editable before querying.
- **Household profile & instant check:** `localStorage`-persisted profile with optional names, 14 EU allergens (rectangular tags, yellow when selected), 7 diet preferences, and custom avoid-list words. Home shows a "Your household" chip row when configured, a "Recent scans" shorter shelf (last 20 scans), and a plain "How it works" sentence under the scan button. Every product label and shopping list item shows a deterministic green/yellow/red bar naming matched allergens, traces, or ingredients plus "check the pack" wording. Profile context is also forwarded to `/api/ask`.
- **Shopping list receipt:** Add from product labels, search rows, `ProductList` rows (`+ List`), or OpenUI `Mutation("addToList", ...)` buttons. Persists in `localStorage` and renders as a narrow (`max 420 px`) receipt with a zig-zag bottom edge, aisle groups, condensed 600 item names, square ink checkboxes, bottom total count, and plain-text copy/share.
- **Streamed OpenUI screens & docked source viewer:** `/api/ask` streams UTF-8 text chunks unbuffered through Cloudflare Pages Functions (`no-transform` + `identity`) into `@openuidev/react-lang` `Renderer`. Each OpenUI component prints in with a mechanical clip-path label-printer reveal (`180 ms`, `steps(6)`, respecting `prefers-reduced-motion`). While streaming, the label header displays `"Printing, N parts so far"` and switches to `"Printed in X.X s by <model>"` when complete. On desktop (`1280 px`), "View OpenUI" docks as a third `360 px` column beside the sticky answer label (`max 720 px`), revealing syntax-coloured OpenUI Lang in self-hosted JetBrains Mono. `FilterChips` re-query Open Food Facts (`Query("similar", ...)`) with a `"0 model calls, from Open Food Facts"` yellow flash (`400 ms`).
- **Supermarket-label visual system:** Single token source in `src/styles/tokens.css` (`--paper`, `--shelf`, `--ink`, `--tag`, `--alert`, `--clear`, official Nutri-Score A–E, and high-contrast dark mode). Self-hosted variable `Archivo` (`wdth` + `wght` axes, condensed 900 display + normal body, `13/16/20/28/44/72` scale, `tabular-nums`) and `JetBrains Mono` (OpenUI source only). Home is a literal shelf with the 6 demo products standing on a `6 px` ink rail above yellow shelf-edge price tags. Heavy Nutrition-Facts rules (`8 px`, `4 px`, `1 px`), rectangular ink-bordered chips/buttons, and one hard offset shadow (`6px 6px 0 var(--ink)`) on the active answer label.
- **Rate limits & secret safety:** Env-configurable caps via `AISLE_PER_IP_HOUR` (default `30`/hour per IP) and `AISLE_PER_DAY` (default `500`/day global) reflected across `/api/quota` and limit messages; 400-char prompt limit, 16 KB body limit, API key kept server-side and redacted from streamed errors.
- **PWA & error handling:** `manifest.webmanifest`, 192/512 PNG + SVG icons, `public/sw.js` app-shell/asset caching, offline/camera/OFF/quota fallbacks, verified at `390 px` and `1280 px` in light and dark modes (10 screenshots under `docs/shots/`).
- **Tests:** 31 Vitest unit/component tests, Playwright smoke test, Playwright recorded E2E (including offline Tesseract OCR fixture and mid-stream docked OpenUI drawer), and Playwright live streaming E2E against `wrangler pages dev` (220 streamed chunks).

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
