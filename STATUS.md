# Aisle Status

Honest inventory of Phase 1 through Phase 13 capabilities.

## What works

- **Phase 13 (compare side by side, also on phones):** compact left-to-right product comparison across mobile (`390 px`) and desktop (`1280 px`).
  - **Side-by-side compare header (`src/components/CompareHeader.tsx`):** replaces stacked product cards when a second product is added with two compact columns separated by a `"vs"` divider: `~96 px` photo on phones, 2-line max name, brand and quantity, Nutri-Score letter badge, dot + short household verdict (`formatShortVerdictLine`: `"Not for Ada"` / `"OK for everyone"`), `×` on column B to leave compare, compact `List` and `Swap` buttons under each column, and horizontal pointer swipe to swap A and B.
  - **Combined At a glance (`CompareAtAGlance` in `src/components/AtAGlance.tsx`, `compareGlanceRows` in `src/lib/glance.ts`):** replaces the two separate panels with a single side-by-side table (`Fat`, `Saturated fat`, `Sugars`, `Salt`), UK FSA traffic-light tints per cell, subtle checkmarks on the better (lower) value, one shared portion slider rescaling both columns live, and a two-column `"Ingredients and details"` disclosure.
  - **Mobile NutrientCompare fit (`src/components/openui/AisleComponents.tsx`):** fixed-width columns at `<= 560 px`, product thumbnails + wrapping product names in column headers, shortened nutrient labels (`Sat. fat`), and zero horizontal scroll at `390 px` (`docs/shots/p13-compare-390.png`, `docs/shots/p13-compare-1280.png`).
  - **Desktop layout:** left column holds the compare header and questions; right column holds the compare answer and combined At a glance.

- **Phase 12 ("I don't have this": swap an ingredient while cooking):** mid-cooking and pre-shopping ingredient substitutions with instant table lookup, household safety filtering, kitchen matching, OpenUI `Substitutes` + edit-mode step updates, deterministic offline replacement, and 10-second undo.
  - **Bundled substitutes table (`src/lib/substitutes.ts`):** 43 common ingredients (`butter`, `egg`, `eggs for baking`, `milk`, `cream`, `sour cream`, `yoghurt`, `buttermilk`, `cheese`, `onion`, `garlic`, `shallot`, `lemon`, `lime`, `vinegar`, `white wine`, `red wine`, `stock`, `sugar`, `honey`, `brown sugar`, `flour`, `cornstarch`, `breadcrumbs`, `baking powder`, `baking soda`, `olive oil`, `vegetable oil`, `soy sauce`, `tomato paste`, `canned tomatoes`, `fresh herbs`, `basil`, `parsley`, `rice`, `pasta`, `chickpeas`, `lentils`, `coconut milk`, `chicken`, `beef`, `mince`, `tofu`), each with 2–3 substitutes, ratio, diet tags (`vegan`, `dairy-free`, `gluten-free`, `nut-free`), and taste/texture note (0 model calls).
  - **Household filtering & "you have this" first:** reuses `matchProductAgainstPerson` on dish eaters (`getDishEaters`) to flag conflicts (`"Not for Ada · contains nuts"`), and fuzzy-matches recent scans and the shopping list (`checkSubstituteInKitchen`) to sort `"you have this"` matches to the top.
  - **Cook mode & Plan screen entry points:** every ingredient pill in Cook mode step text (`splitStepIngredients`) and every row in mise en place opens `IngredientSwapSheet` with `"I don't have this"`; `MealPlan` / `IngredientList` rows also expose `"I don't have this"` so swaps can happen before shopping. Swaps are recorded on the active meal (`"Cream → oat drink + olive oil"`) and missing substitutes offer `"Add to list"`.
  - **OpenUI `Substitutes` fallback & edit-mode step updates:** uncommon ingredients or `"More ideas"` call `/api/ask` (`mode: "substitute"`) returning `Substitutes(ingredient, quantity, [SubstituteOption(...)])`. Tapping `"Use this"` calls `/api/ask` (`mode: "cook_edit"`) with `buildAisleEditSystemPrompt()` (`editMode: true`) and merges changed `CookStep` statements via `mergeStatements`, or falls back offline/without model to `applyDeterministicStepSwap` (`"Updated without the model"`). Changed steps highlight, a swap banner reports updated step numbers, and `"Undo"` reverts steps, ingredients, and active meal for 10 seconds.

- **Phase 11 (animated cook-mode scenes):** 18-scene inline SVG library (`src/components/cook/scenes/`), OpenUI `CookStep` `scene` selection with keyword fallback, mise en place checklist, ring timer, and confetti finish.
  - **18 animated scenes:** kept the 6 approved scenes (`boil`, `chop`, `fry`, `stir`, `bake`, `serve`) and added 12 new scenes (`simmer`, `grill`, `whisk`, `knead`, `blend`, `drain`, `season`, `pour`, `peel`, `grate`, `crack-egg`, `rest`) with CSS keyframe animations and `prefers-reduced-motion` static/no-confetti fallback (`docs/design/cook/all-18.png`).
  - **OpenUI `CookStep` `scene` + keyword fallback:** optional `scene` enum on `CookStep` in `src/lib/library.tsx` and `src/lib/prompt.ts` (`"Scene picked by OpenUI: <scene>"`), falling back via `SCENE_KEYWORDS` / `matchSceneByKeywords` (`"Scene: <scene>"`, default `stir`). Re-recorded `recordings/meal-cook-steps.json` against `qwen3-next-80b-instruct` with `scene` arguments (`model` and `recordedAt` preserved).
  - **Mise en place & Cook mode layout:** ingredient checklist first screen reusing static scene art icons and `"Start cooking"` button; `220 px` phone / `280 px` desktop scene stage with `200 ms` slide transitions, white quantity pills, circular ring timer around `mm:ss` (ring pulse, scene bounce, and `navigator.vibrate` on timer end), and final-step `serve` confetti burst + `"Enjoy your meal!"` banner (`docs/shots/p11-cook-*.png`).

- **Phase 10 (simpler Aisle):** calmer Design D layout with `17 px` body typography, wider spacing, and every feature preserved behind disclosures, sheets, or modes (`docs/design/CHANGES.md`).
  - **Single household verdict:** shown once as a tappable line under the product name (`"Not for Ada · contains hazelnuts"` or `"OK for everyone"`) that opens the person view; removed the duplicate card box and At a glance household banner.
  - **Product card & questions:** one row of 3 action tiles (`List`, `Swap`, `Compare` — removed the separate Compare button below), 3 household- and product-specific question rows, and one `"Ask anything"` bar with voice mic.
  - **Goals & answer stack:** `"My goals"` moved into the Household sheet with a single `"Sorted for: …"` header tag when active; answer history uses small dots above the answer instead of `"N screens for this product"`, with quiet `View OpenUI` footer and `0 model calls` flashes.
  - **At a glance & list rows:** 4 traffic-light tiles + portion slider (teaspoons appear only when moved), everything else behind one collapsed `"Ingredients and details"` disclosure; `ProductList` shows photo, name, sugar/salt metric, single Nutri letter badge, `+` button (top 3 with `"Show all"`, `Select` toggle for inline compare).
  - **Home & secondary screens:** `"Scan a product"` + search field + `Store mode`/`Photo label` row, 3 `"Try asking"` cards, `"Demo products"`, and `"Recent scans"`; same simplicity applied to Store mode, Meal mode (`Options` disclosure), Cook mode, Shopping list, Weekly report, Household sheet, Compare, and Not-found/OCR fallback.
  - **Screenshots:** refreshed `docs/shots/` at `390 px` and `1280 px` (`p10-*.png` plus updated `e2e`, `phase6-e2e`, and `touch-e2e` shots).

- **Phase 9 (touch, not chat):** everything on the label is a question, answered with 0 model calls.
  - **Touch the label:** ingredient words (dotted underline; additives open AdditiveCard, others a short "what it is / who it affects" card), traffic-light pills with chevron (same-category list sorted by that nutrient), Nutri-Score letter (A/B list), allergen pills (household verdict). Programs are built in `src/lib/instant.ts` and rendered by the same OpenUI components; a flash tag "0 model calls, from Open Food Facts / your label" shows on each.
  - **Touch a person:** person chips re-render the answer area from that person's view (matched words highlighted, "pick instead" list filtered with `safe:`/`diet:`/`avoid:` filters on the `similar` Query); "Everyone" returns to the household matrix.
  - **Drag and toggle:** portion slider (OFF serving, else 15 g spreads / 30 g other) rescales values live, sugar as teaspoon icons; "My goals" toggles (localStorage, header strip and Household sheet) re-sort/filter ProductList and the swap sheet with a "sorted by your goals" tag.
  - **Swipe in store mode:** pointer-event swipe card (right = Got it, left = Swap sheet), buttons and arrow keys as fallback; threshold logic in `swipeDecision`.
  - **Play with answers:** NutrientCompare row tap (reactive `$row`) outlines the winner card and dims the other; ProductList per-row Compare checkboxes (reactive `$picked`), two picks build a local compare (`buildCompareRows`, also a `compare` host tool).
  - **Session counter** in More: "Model calls N · Instant answers M".
  - Not covered by goals: model-generated weekly SwapIdea cards. Tests: `tests/touch.test.ts`, `tests/touch-e2e.mjs` (shots `docs/shots/p9-*`).

- **Phase 8 (instant content, fewer empty states):**
  - **At a glance panel** (`AtAGlance`) on every opened product, no model call: FSA traffic lights per 100 g (thresholds in `src/lib/glance.ts`, unit-tested), ingredients with household allergens highlighted and listed, additive pills (tap asks "What is E322?"), one-line Nutri-Score and NOVA notes, and an inline household check. Answers appear above it.
  - **Home:** "Try asking" row of 5 colour cards (recorded answers, plus meal mode), Recent scans, "This week" summary card, new one-line intro. Demo shelf photos are now bundled in `public/demo/` (remote URL second, tinted initials last).
  - **Fixes:** answer parts render as stacked sibling colour blocks (`splitAnswerParts`, no nesting), metric values keep number and unit together, status is a dot (full text in More), desktop header has a segmented Meal/Store/List/This week nav and a More menu for language and theme.
  - With a household set, opening a product that has a recorded household answer plays it automatically.

- **Barcode scan & shelf-label camera screen:** Camera barcode scanner (`BarcodeDetector` API with `@zxing/browser` fallback) framed like a shelf label (`3 px` ink border, yellow `"Point at the barcode"` corner tag, animated scan line with `prefers-reduced-motion` static fallback, flash on read, and printer reveal on the scanned card). Manual barcode entry, Open Food Facts name search (`cgi/search.pl`), and offline `tesseract.js` label-photo OCR (`/public/tesseract/`, zero CDN requests) also work.
- **Meal mode (plan → shop → cook):**
  - **Plan:** Dedicated `"Meal"` tab with prompt input, voice mic, and quick-tap chips (guests, time, budget feel, cuisine). Outputs OpenUI `MealPlan` (1–3 dishes, per-person ✓/✗ row, time, servings, and `"Suggested recipe, check ingredients against your packs"` disclaimer) plus `IngredientList` per dish.
  - **Ingredients to list:** Live servings scaler (`-` / `+`), aisle grouping, automatic `"have it"` badges from recent scans and the shopping list, and `"Add missing to list"` (`Mutation("addMissingToList", ...)`), tagging added items with the dish name.
  - **Shop:** Store mode fuzzy-matches scanned products against recipe ingredients to tick them off, and displays a red alert naming the dish and person if a scanned item fails an eater of that dish.
  - **Cook:** Full-screen `CookSteps` / Cook mode showing one step at a time at the `44/72` type scale with inline highlighted ingredient quantities, per-step duration timers (multiple concurrent countdown tags), large Back/Next buttons, Screen Wake Lock API when supported, and optional `"Hey, next"` Web Speech API control (off by default, with mic toggle).
- **Weekly basket report (`This week`):** Computed locally from 7-day scan history and shopping list (0 model calls): items scanned, average sugar per 100 g, NOVA 4 share, and Nutri-Score A–E band chart. `"Ideas"` requests 3 factual label-based `SwapIdea` cards rendered with the shared `SwapComparisonCard` component.
- **Languages & foreign-label translation:** Header language picker (`EN`, `TR`, `DE`, `FR`, `ES`, `HI`) auto-detected from `navigator.language`, UI dictionary with English fallback, language-aware `/api/ask` responses, and a `"Translate"` toggle on foreign `IngredientText` labels that runs allergen matching on the original text and highlights matched words in both original and translated text.
- **Voice question:** Mic button next to the ask box (and meal prompt) using Web Speech API `SpeechRecognition` with live transcript and send-on-pause, hidden when unsupported.
- **Store mode, household people, swaps & label stack:** Continuous scanning with 3 s duplicate suppression, `BasketTable`, multi-person & guest `PeopleMatrix`, 0-model-call `Swap for better`, Nutri-Score/NOVA SVGs, and swipeable label stack (`LabelStack`).
- **Rate limits & secret safety:** Env-configurable caps via `AISLE_PER_IP_HOUR` (default `30`/hour per IP) and `AISLE_PER_DAY` (default `500`/day global), 400-char prompt limit, 16 KB body limit, API key kept server-side and redacted from streamed errors.
- **Tests:** 101 Vitest unit/component tests (`tests/*.test.ts(x)`), Playwright smoke test, Playwright Phase 1–5 E2E (including Phase 13 side-by-side compare checks), Playwright Phase 6/11 E2E, Playwright Phase 9 touch E2E, Playwright Phase 12 E2E (`tests/phase12-e2e.mjs`, screenshots `docs/shots/p12-swap-*.png` at `390 px` and `1280 px`), and Playwright live streaming E2E against `wrangler pages dev`.

## What is recorded

- `recordings/` contains 18 multi-chunk live-recorded OpenUI Lang streams captured from `qwen3-next-80b-instruct` via `wrangler pages dev` (each preserving `model` and `recordedAt`):
  - `nutella-hazelnut.json`, `nutella-less-sugar.json`, `nutella-price-100g.json`
  - `cocacola-additives.json`
  - `weetabix-less-sugar.json`
  - `biscoff-alternatives.json`
  - `pringles-e471.json`
  - `oatdrink-allergens.json`
  - `nutella-vs-biscoff.json`, `nutella-vs-oatdrink.json`
  - `basket-check.json`, `nutella-people-matrix.json`, `nutella-guest-question.json`
  - `meal-mixed-household.json`, `meal-quick-weeknight.json`, `meal-cook-steps.json`
  - `substitute-tamarind.json`, `cook-edit-cream-swap.json`
- Arbitrary custom questions, weekly swap ideas, and non-English answers in offline/recorded mode fall back to deterministic template builders in `src/lib/recordings.ts`.

## What is partial

- **OCR nutrition values:** Label photo OCR extracts ingredients text and E-number additives, not structured per-100 g nutrition tables.
- **Camera & Web Speech in headless CI:** Headless Chromium lacks physical camera/microphone input, so camera scanning uses demo-shelf fallbacks in E2E and Web Speech API behavior is verified via UI presence/toggle tests and unit tests.
- **KV quota binding:** `wrangler.toml` keeps `AISLE_QUOTA` commented out until provisioned for production; local dev uses `InMemoryQuotaStore`.
