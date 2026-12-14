# Aisle

**Scan any grocery product, tap a question, and get the right interactive screen — not a chat thread.**

Live demo: https://aisle.pages.dev

## How it works with OpenUI

- **Streamed screens:** Questions stream live from `/api/ask` (Cloudflare Pages Function) into OpenUI Lang (`@openuidev/react-lang` + `@openuidev/react-ui`), rendering purpose-built components (`Verdict`, `IngredientText`, `NutrientCompare`, `FilterChips`, `ProductList`, `AdditiveCard`, `PricePer100g`) chunk by chunk as tokens arrive.
- **Query with 0 model calls:** Interactive `FilterChips` (`no_palm_oil`, `vegan`, `nutriscore_ab`, `low_sugar`) update a reactive `$selected` binding that automatically re-runs `Query("similar", ...)` directly against Open Food Facts in the browser — **0 model calls** per filter tap.
- **Recorded fallback:** Pre-recorded chunked streams under `recordings/` replay at real timing when `AISLE_LIVE=0`, quota is spent, or offline.

## Run locally

```bash
npm install
npm run dev          # Vite dev server + /api/ask & /api/quota middleware
npm test             # Vitest unit tests (no network)
npm run build        # Generates spec.json, typechecks, and builds dist/
npm run pages:dev    # Cloudflare Pages local dev (wrangler pages dev dist)
```

Configure `OPENUI_LLM_API_BASE`, `OPENUI_LLM_API_KEY`, `OPENUI_LLM_MODEL` (and optional `AISLE_LIVE=0|1`) in `.dev.vars` for local Pages Functions or Cloudflare Pages secrets in production.

## Data & Disclaimer

Product, nutrition, allergen, and additive facts come from **[Open Food Facts](https://world.openfoodfacts.org)** under the **Open Database License (ODbL)**.

**Not medical or dietary advice.** Aisle displays only published label facts, declared allergens/traces, Nutri-Score, and NOVA groups. Always check the physical packaging — labels and recipes change.
