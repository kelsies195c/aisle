# Aisle

**Scan any grocery product, tap a question, and get the right interactive screen — not a chat thread.**

## How it works with OpenUI

- **Streamed screens:** Questions stream live from `/api/ask` (Cloudflare Pages Function) into OpenUI Lang (`@openuidev/react-lang` + `@openuidev/react-ui`), rendering purpose-built components (`Verdict`, `IngredientText`, `NutrientCompare`, `FilterChips`, `ProductList`, `AdditiveCard`, `PricePer100g`) chunk by chunk.
- **Query & Mutation with 0 model calls:** Interactive `FilterChips` update a reactive `$selected` binding that re-runs `Query("similar", ...)` directly against Open Food Facts, and `Mutation("addToList", ...)` adds items to the local shopping list — **0 model calls**.
- **Works anywhere:** Household profile (14 EU allergens, 7 diets, avoid words) runs deterministically in-browser on every scan, paired with a 20-scan history, aisle-grouped shopping list, PWA caching, and offline `tesseract.js` label-photo OCR when a barcode isn't in Open Food Facts.
- **Recorded fallback:** 10 pre-recorded chunked streams under `recordings/` replay at real timing when `AISLE_LIVE=0`, quota is spent, or offline.

## Run locally

```bash
npm install
npm run dev          # Vite dev server + /api/ask & /api/quota middleware
npm test             # Vitest unit tests (no network)
npm run build        # Generates spec.json, copies Tesseract assets, builds dist/
npm run pages:dev    # Cloudflare Pages local dev (wrangler pages dev dist)
```

See [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) for architecture details and [STATUS.md](STATUS.md) for current coverage.

## Data & Disclaimer

Product, nutrition, allergen, and additive facts come from **[Open Food Facts](https://world.openfoodfacts.org)** under the **Open Database License (ODbL)**.

**Not medical or dietary advice.** Aisle displays only published label facts, declared allergens/traces, Nutri-Score, and NOVA groups. Always check the physical packaging — labels and recipes change.
