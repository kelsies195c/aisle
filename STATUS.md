# Aisle Status

Honest inventory of Phase 1 + Phase 2 + Phase 3 + Phase 4 + Phase 5 capabilities.

## What works

- **Barcode scan & shelf-label camera screen:** Camera barcode scanner (`BarcodeDetector` API with `@zxing/browser` fallback) framed like a shelf label (`3 px` ink border, yellow `"Point at the barcode"` corner tag, animated scan line with `prefers-reduced-motion` static fallback, flash on read, and printer reveal on the scanned card). Clear guidance with photo-label and demo fallbacks appears when no camera is present or permission is denied. Manual barcode entry and Open Food Facts name search (`cgi/search.pl`) also work, and trailing `"e"` / `"℮"` estimate marks are stripped from pack quantities (`"400 g e"` → `"400 g"`).
- **Store mode (continuous scanning):** Dedicated `"Store mode"` view keeps the camera open continuously (and lets users tap demo shelf items without a camera). Scanned products drop into a bottom basket strip with red/amber/green household check indicators, short beep/vibration (`navigator.vibrate`, muted in automated tests), 3-second duplicate suppression, and automatic shopping list tick-off with a `"ticked off your list"` tag. `"Check my basket"` evaluates all basket items at once via `/api/ask` into an OpenUI `BasketTable` (product × concern with matched words).
- **Household people & quick-add guests:** `localStorage`-persisted multi-person profile (automatically migrating legacy v1 single profiles to `"Me"`), 14 EU allergens, 7 diet preferences, custom avoid-words, temporary `"Guest"` quick-add with one allergen (cleared on demand), and a skippable 3-step first-run household setup sheet reachable later from Home or the Household modal. Every product shows per-person chips (`Name ✓` / `✗` / `!`) with tap-to-reveal reasons, the model receives `people[]`, and multi-person/guest questions render `PeopleMatrix(people[], products[], cells[])`.
- **One-tap swap:** `"Swap for better"` on every product card and shopping list row queries the same Open Food Facts category with 0 model calls, excludes products failing the household check, ranks by Nutri-Score → sugar → NOVA, shows a side-by-side mini `NutrientCompare` + per-person chips, and replaces the item on `"Swap"`.
- **Official-style Nutri-Score & NOVA SVGs:** Pure SVG 5-letter Nutri-Score A–E band (enlarged/outlined active letter) and 1–4 NOVA group badge used across product cards, search results, shopping list rows, `ProductList`, `NutrientCompare`, and Swap modal.
- **Label stack & mobile scroll-into-view:** Answers for the current product stack behind the front label (`6 px` offset, up to 4 visible), switchable by tap, tab, or horizontal swipe (`200 ms` slide), with a `"N screens for this product"` counter and capped `localStorage` label history. On mobile (`< 1024 px`), the answer label scrolls into view when streaming starts.
- **Product imagery & offline OCR:** Open Food Facts `ProductThumb` with zero-shift placeholders and lazy/eager loading, plus offline `tesseract.js` photo-to-ingredients OCR served from `/public/tesseract/` (zero CDN requests).
- **Shopping list receipt & OpenUI workspace:** Aisle-grouped local shopping list receipt (`max 420 px` with zig-zag edge, copy/share, OpenUI `Mutation("addToList", ...)`), streamed OpenUI Lang into `@openuidev/react-lang` `Renderer` (`"Printing, N parts so far"` / `"Printed in X.X s"`, docked `360 px` JetBrains Mono OpenUI drawer on desktop), and `FilterChips` zero-model-call OFF re-query.
- **Rate limits & secret safety:** Env-configurable caps via `AISLE_PER_IP_HOUR` (default `30`/hour per IP) and `AISLE_PER_DAY` (default `500`/day global), 400-char prompt limit, 16 KB body limit, API key kept server-side and redacted from streamed errors.
- **PWA & verification:** `manifest.webmanifest`, PNG/SVG icons, `public/sw.js` caching, verified at `390 px` and `1280 px` in light and dark modes (14 screenshots under `docs/shots/`).
- **Tests:** 41 Vitest unit/component tests, Playwright smoke test, Playwright recorded E2E (including swap → list replacement, Store mode 3-item basket → `BasketTable`, `PeopleMatrix`, label stack, Nutri-Score/NOVA SVGs, and offline Tesseract OCR), and Playwright live streaming E2E against `wrangler pages dev` (193 streamed chunks).

## What is recorded

- `recordings/` contains 13 multi-chunk live-recorded OpenUI Lang streams captured from `qwen3-next-80b-instruct` via `wrangler pages dev` (each preserving `model` and `recordedAt`):
  - `nutella-hazelnut.json`, `nutella-less-sugar.json`, `nutella-price-100g.json`
  - `cocacola-additives.json`
  - `weetabix-less-sugar.json`
  - `biscoff-alternatives.json`
  - `pringles-e471.json`
  - `oatdrink-allergens.json`
  - `nutella-vs-biscoff.json`, `nutella-vs-oatdrink.json`
  - `basket-check.json`, `nutella-people-matrix.json`, `nutella-guest-question.json`
- Arbitrary custom questions in offline/recorded mode fall back to deterministic template builders in `src/lib/recordings.ts` when no exact or fuzzy recording matches.

## What is partial

- **OCR nutrition values:** Label photo OCR extracts ingredients text and E-number additives, not structured per-100 g nutrition tables (Nutri-Score/NOVA remain `—` on photographed products unless looked up by barcode).
- **Camera barcode scanning in CI:** Headless Chromium has no physical camera, so live camera frame decoding is verified via error-handling tests and Store mode's demo-shelf tap-to-basket fallback.
- **KV quota binding:** `wrangler.toml` keeps `AISLE_QUOTA` commented out until provisioned for production; local dev uses `InMemoryQuotaStore`.
