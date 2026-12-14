# Aisle

**Scan any grocery product, tap a question, and get the right interactive screen — not a chat thread.**

**Demo (71 s):** https://youtu.be/lrM3I2BGl00

**Try it:** https://aisle-4x7.pages.dev (live model, 30 answers per hour per visitor; recorded answers when the quota is spent)

## Features

- **scan:** Camera barcode scanner (`BarcodeDetector` + `@zxing/browser`), manual lookup, and offline `tesseract.js` photo-label OCR.
- **ask:** Streamed OpenUI Lang screens (`Verdict`, `IngredientText` with foreign-label Translate toggle, `NutrientCompare`, `FilterChips` + `ProductList`, `AdditiveCard`, `PricePer100g`), voice question mic, and 6 UI/answer languages (`EN`, `TR`, `DE`, `FR`, `ES`, `HI`).
- **store mode:** Continuous shelf scanning into a bottom basket strip, automatic shopping-list & recipe-ingredient tick-off, dish+person allergen alerts, and full-basket `BasketTable` checks.
- **household:** Multi-person & temporary guest profiles (14 EU allergens, 7 diets, avoid words) checked deterministically on every scan and shown as `PeopleMatrix`.
- **swap:** One-tap `Swap for better` against Open Food Facts (0 model calls) plus weekly basket report (`This week`) with factual swap ideas.
- **meal mode:** Plan (`MealPlan`), scale & export missing ingredients (`IngredientList` → `Mutation`), tick off while shopping, and cook full-screen (`CookSteps` with multi-timers, Wake Lock, and optional `"Hey, next"` voice control).

## Run locally

```bash
npm install
npm run dev          # Vite dev server + /api/ask & /api/quota middleware
npm test             # Vitest unit tests (no network)
npm run build        # Generates spec.json, copies Tesseract assets, builds dist/
npm run pages:dev    # Cloudflare Pages local dev (wrangler pages dev dist)
```

See [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) for architecture and [STATUS.md](STATUS.md) for current coverage. Data from [Open Food Facts](https://world.openfoodfacts.org) (ODbL); product photos by Open Food Facts contributors (CC BY-SA 3.0), demo copies in `public/demo/`. Label facts, not medical advice.
