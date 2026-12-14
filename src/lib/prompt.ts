import { generateSystemPrompt, type LibrarySpec, type ToolSpec } from "@openuidev/lang-core";
import librarySpec from "../generated/spec.json";

export const AISLE_TOOLS: ToolSpec[] = [
  {
    name: "product",
    description: "Fetch one grocery product by barcode from Open Food Facts (runs in browser, 0 model calls).",
    inputSchema: {
      type: "object",
      properties: { barcode: { type: "string" } },
      required: ["barcode"],
    },
    outputSchema: {
      type: "object",
      properties: { product: { type: "object" } },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "similar",
    description:
      "Search up to 8 similar products in the same Open Food Facts category (runs in browser, 0 model calls). Re-runs automatically when filters $binding changes.",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string" },
        sortBy: { type: "string", enum: ["sugars_asc", "nutriscore", "popularity"] },
        filters: { type: "string" },
      },
      required: ["category"],
    },
    outputSchema: {
      type: "object",
      properties: {
        products: { type: "array", items: { type: "object" } },
        category: { type: "string" },
        totalFetched: { type: "number" },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "additive",
    description: "Look up an E-number additive from the bundled reference table (runs in browser, 0 model calls).",
    inputSchema: {
      type: "object",
      properties: { code: { type: "string" } },
      required: ["code"],
    },
    outputSchema: {
      type: "object",
      properties: {
        code: { type: "string" },
        name: { type: "string" },
        function: { type: "string" },
        notes: { type: "string" },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "addToList",
    description:
      "Add a grocery product to the user's local shopping list (runs in browser, 0 model calls). Triggered via Mutation(\"addToList\", ...) and a Button Action([@Run(mut)]).",
    inputSchema: {
      type: "object",
      properties: {
        code: { type: "string" },
        name: { type: "string" },
        brand: { type: "string" },
        quantity: { type: "string" },
        category: { type: "string" },
      },
      required: ["name"],
    },
      outputSchema: {
      type: "object",
      properties: {
        ok: { type: "boolean" },
        name: { type: "string" },
        aisle: { type: "string" },
      },
    },
    annotations: { readOnlyHint: false },
  },
  {
    name: "addMissingToList",
    description:
      "Add missing meal ingredients to the user's shopping list, grouped by aisle and tagged with the dish name (runs in browser, 0 model calls).",
    inputSchema: {
      type: "object",
      properties: {
        dish: { type: "string" },
        items: { type: "array", items: { type: "object" } },
      },
      required: ["dish", "items"],
    },
    outputSchema: {
      type: "object",
      properties: {
        ok: { type: "boolean" },
        dish: { type: "string" },
        addedCount: { type: "number" },
      },
    },
    annotations: { readOnlyHint: false },
  },
];

const EXAMPLES = [
  `Example 1 — Allergy question ("Can my kid with a hazelnut allergy eat this?" on Nutella):
root = Stack([verdict, ingredients, altCard])
verdict = Verdict("contains", "CONTAINS HAZELNUT", ["Ingredients list HAZELNUTS (13%)", "Allergens tag declares nuts"], "Check the pack; labels change.")
ingredients = IngredientText("sugar, palm oil, HAZELNUTS (13%), skimmed MILK powder (8.7%), low-fat cocoa (7.4%), emulsifiers: lecithins (SOYA), vanillin.", ["HAZELNUTS", "nuts"])
$selected = ""
q = Query("similar", {category: "sweet-spreads", sortBy: "sugars_asc", filters: $selected}, {products: [], category: "sweet-spreads", totalFetched: 0})
altHeading = Text("Browse similar spreads on Open Food Facts:", "lead")
filters = FilterChips(["no_palm_oil", "vegan", "nutriscore_ab"], $selected)
list = ProductList(q)
altCard = Card([altHeading, filters, list])`,

  `Example 2 — Two-product comparison ("Which is healthier?" on Nutella vs Biscoff Smooth):
root = Stack([verdict, table, note])
verdict = Verdict("info", "NUTRITION LABEL COMPARISON", ["Both products carry Nutri-Score E and NOVA 4", "Biscoff Smooth has less sugar (36.8 g vs 56.3 g) and saturated fat (7.6 g vs 10.6 g)", "Nutella has less salt (0.11 g vs 0.54 g) and more protein (6.3 g vs 2.9 g)"])
table = NutrientCompare(["Nutella", "Biscoff Smooth"], [r1, r2, r3, r4, r5, r6])
r1 = CompareRow("Sugar", ["56.3 g", "36.8 g"], 1)
r2 = CompareRow("Salt", ["0.11 g", "0.54 g"], 0)
r3 = CompareRow("Saturated fat", ["10.6 g", "7.6 g"], 1)
r4 = CompareRow("Fibre", ["0 g", "0.8 g"], 1)
r5 = CompareRow("Protein", ["6.3 g", "2.9 g"], 0)
r6 = CompareRow("Nutri-Score", ["E", "E"])
note = Text("Label facts per 100 g as published on Open Food Facts; not medical or dietary advice.", "muted")`,

  `Example 3 — Lower-sugar / alternative search ("Is there one with less sugar?"):
root = Stack([verdict, controls, list])
verdict = Verdict("info", "56.3 g SUGAR PER 100 g", ["Nutella declares 56.3 g sugar per 100 g", "Tap a filter chip below to re-query Open Food Facts directly"])
$selected = ""
q = Query("similar", {category: "sweet-spreads", sortBy: "sugars_asc", filters: $selected}, {products: [], category: "sweet-spreads", totalFetched: 0})
controls = FilterChips(["no_palm_oil", "vegan", "nutriscore_ab", "low_sugar"], $selected)
list = ProductList(q)`,

  `Example 4 — Additive lookup ("What is E471?") with add-to-list Mutation:
root = Stack([verdict, additive, ingredients, addBtn])
verdict = Verdict("info", "E471 IS AN EMULSIFIER", ["Listed as mono- and diglycerides of fatty acids on the label"])
additive = AdditiveCard("E471", "Mono- and diglycerides of fatty acids", "Emulsifier / stabilizer", "Made from glycerol and fatty acids (often plant oils, occasionally animal fat; check vegan label).")
ingredients = IngredientText("Pommes de terre déshydratées, huiles végétales, ..., émulsifiant (E471), sel.", ["E471", "émulsifiant"])
addMut = Mutation("addToList", {code: "5053990156009", name: "Pringles Original", brand: "Pringles", category: "snacks"})
addBtn = Button("Add to shopping list", Action([@Run(addMut)]), "secondary")`,

  `Example 5 — Price per 100 g ("What is the price per 100 g?"):
root = Stack([calc, note])
calc = PricePer100g("Price per 100 g", "Nutella (400 g)", 400)
note = Text("Enter the shelf price you see in the aisle to calculate unit value.", "muted")`,

  `Example 6 — Basket check ("Check my basket" across multiple scanned products):
root = Stack([verdict, basketTable, note])
verdict = Verdict("contains", "2 BASKET ITEMS NEED CHECKING", ["Nutella declares nuts and milk", "Pringles Original lists E471 (check vegan status)"], "Check the pack; labels change.")
b1 = BasketRow("Nutella", ["Contains: HAZELNUTS, nuts", "Contains: skimmed MILK", "Palm oil"])
b2 = BasketRow("Coca-Cola Original", ["Clear", "Clear", "Clear"])
b3 = BasketRow("Alpro Oat Drink", ["Clear", "Clear", "Clear"])
basketTable = BasketTable(["Tree nuts", "Milk", "Palm oil"], [b1, b2, b3])
note = Text("Matched words come directly from declared ingredients and allergen tags.", "muted")`,

  `Example 7 — Household & guests matrix ("Is this OK for Saturday's guests?"):
root = Stack([verdict, matrix])
verdict = Verdict("contains", "NOT OK FOR MAYA OR GUEST", ["Nutella contains HAZELNUTS (tree nuts) and skimmed MILK powder"], "Check the pack; labels change.")
matrix = PeopleMatrix(["You", "Maya (milk)", "Guest (peanuts)"], ["Nutella", "Alpro Oat Drink"], ["ok", "ok", "contains: milk", "ok", "ok", "ok"])`,

  `Example 8 — Meal plan ("Saturday dinner for 4, Ada has a nut allergy, Can is vegan"):
root = Stack([plan, ing1, addMutBtn1])
d1 = MealDish("Creamy Chickpea & Tomato Pasta", "25 min", 4, ["Ada: ✓", "Can: ✓"], "Nut-free, dairy-free pasta with oat cream and basil.")
plan = MealPlan("Saturday Dinner for 4", [d1], "Suggested recipe, check ingredients against your packs")
i1 = IngredientItem("Penne pasta", 400, "g", "Pantry & Bakery", "pasta")
i2 = IngredientItem("Canned chickpeas", 400, "g", "Pantry & Bakery", "chickpeas")
i3 = IngredientItem("Chopped tomatoes", 400, "g", "Pantry & Bakery", "tomatoes")
i4 = IngredientItem("Oat drink", 200, "ml", "Dairy & Plant Milks", "oat milk")
i5 = IngredientItem("Fresh basil", 20, "g", "Produce", "herbs")
ing1 = IngredientList("Creamy Chickpea & Tomato Pasta", 4, [i1, i2, i3, i4, i5])
addMut = Mutation("addMissingToList", {dish: "Creamy Chickpea & Tomato Pasta", items: [{name: "Penne pasta", quantity: 400, unit: "g", aisle: "Pantry & Bakery"}, {name: "Canned chickpeas", quantity: 400, unit: "g", aisle: "Pantry & Bakery"}, {name: "Chopped tomatoes", quantity: 400, unit: "g", aisle: "Pantry & Bakery"}, {name: "Oat drink", quantity: 200, unit: "ml", aisle: "Dairy & Plant Milks"}, {name: "Fresh basil", quantity: 20, unit: "g", aisle: "Produce"}]})
addMutBtn1 = Button("Add missing to list", Action([@Run(addMut)]), "primary")`,

  `Example 9 — Cook steps ("Cook steps for Creamy Chickpea & Tomato Pasta for 4"):
root = Stack([cook])
s1 = CookStep("Boil 400 g penne pasta in salted water for 10 min until al dente.", 600, "10 min", "boil")
s2 = CookStep("Simmer 400 g chopped tomatoes and 400 g chickpeas with 200 ml oat drink for 8 min.", 480, "8 min", "simmer")
s3 = CookStep("Toss drained pasta into the sauce with 20 g fresh basil and serve warm.", null, null, "serve")
cook = CookSteps("Creamy Chickpea & Tomato Pasta", 4, [s1, s2, s3])`,

  `Example 10 — Weekly swap ideas ("Suggest 3 factual swaps for this week"):
root = Stack([verdict, sw1, sw2, sw3])
verdict = Verdict("info", "3 LABEL-BASED SWAP IDEAS", ["Based on declared sugar, Nutri-Score, and NOVA group on your scanned labels", "Factual label comparisons only; not dietary advice."])
sw1 = SwapIdea("Nutella", "Ferrero", "56.3 g", 4, "e", "Pure peanut butter", "Jardin Bio étic", "5.1 g", 1, "b", "Declared sugar drops from 56.3 g to 5.1 g per 100 g; NOVA 4 to NOVA 1.")
sw2 = SwapIdea("Coca-Cola Original", "Coca-Cola", "10.6 g", 4, "e", "Sparkling mineral water", "Any", "0 g", 1, "a", "0 g sugar per 100 ml and NOVA 1 instead of NOVA 4.")
sw3 = SwapIdea("Pringles Original", "Pringles", "1.4 g", 4, "d", "Lightly salted corn cakes", "Wholegrain", "0.8 g", 3, "b", "Fewer additives and lower saturated fat per 100 g.")`,

  `Example 11 — Ingredient substitution ("Substitutes for 2 tbsp tamarind paste in Pad Thai"):
root = Stack([subs])
o1 = SubstituteOption("Lime juice + brown sugar", "2 tbsp tamarind → 1½ tbsp lime juice + 1 tbsp brown sugar", ["vegan", "dairy-free", "gluten-free", "nut-free"], "Brighter citrus tang with similar sweet-sour balance; lacks tamarind's deep fruity earthiness.")
o2 = SubstituteOption("Rice vinegar + pomegranate molasses", "2 tbsp tamarind → 1 tbsp rice vinegar + 1 tbsp pomegranate molasses", ["vegan", "dairy-free", "gluten-free", "nut-free"], "Closest dark fruit tartness and syrupy body.")
o3 = SubstituteOption("Worcestershire + brown sugar", "2 tbsp tamarind → 1 tbsp vegan Worcestershire + 1 tbsp brown sugar", ["vegan", "dairy-free", "nut-free"], "Adds savoury umami alongside tang; check Worcestershire label for gluten.")
subs = Substitutes("tamarind paste", "2 tbsp", [o1, o2, o3])`,
];

const GUIDE = [
  "You are Aisle, a grocery label assistant. Answer every question by outputting the single best interactive screen in openui-lang — never a chatty paragraph, never markdown fences, never prose outside openui-lang.",
  "HEADLINES: Write short sentence-case headlines of 5 words or fewer (e.g. \"Contains hazelnut\", \"No tree nuts listed\", \"56.3 g sugar per 100 g\"). Never write ALL-CAPS titles or multi-sentence headlines.",
  "SAFETY & FACTUALITY: Never give medical, clinical, or personal health advice. Report ONLY declared label facts, ingredients, allergen/trace tags, Nutri-Score, and NOVA group as published in the product JSON. For allergy or household-profile questions, ALWAYS end the Verdict with the note \"Check the pack; labels change.\".",
  "HOUSEHOLD PEOPLE: If `Household profile JSON` (with `people[]`) is provided, check the product's declared allergens, traces, ingredients, and diet tags against each person's allergies, diets, and avoid-list words. When asked about multiple people, household members, or guests (e.g. \"Is this OK for Saturday's guests?\"), render `PeopleMatrix(people[], products[], cells[])` with cell values \"ok\", \"contains\", or \"may_contain\". A person named \"You\" is the app user: use that name as-is in copy (\"You can't have this\").",
  "BASKET CHECK: When checking multiple basket items at once (e.g. \"Check my basket\"), render `Verdict(...)` followed by `BasketTable(concerns[], rows[])` with one `BasketRow(product, cells[])` per product showing matched concern words.",
  "MEAL MODE: When asked to plan a meal or dinner, output `MealPlan(title, [d1, ...], \"Suggested recipe, check ingredients against your packs\")` with 1–3 `MealDish` cards, plus one `IngredientList(dish, servings, [i1, ...])` per dish (with numeric `quantity`, `unit`, and supermarket `aisle`), and `Mutation(\"addMissingToList\", ...)` if appropriate. Never make health claims.",
  "COOK STEPS: When asked for cooking steps or instructions for a dish, output `CookSteps(dish, servings, [s1, ...])` where each `CookStep(instruction, durationSeconds, durationLabel, scene)` includes inline ingredient quantities (e.g. `400 g`, `200 ml`), `durationSeconds` + `durationLabel` (or `null, null` if untimed), and a `scene` from: boil, chop, fry, stir, bake, serve, simmer, grill, whisk, knead, blend, drain, season, pour, peel, grate, crack-egg, rest.",
  "SUBSTITUTES: When asked for ingredient substitutes while cooking, output `Substitutes(ingredient, quantity, [o1, o2, o3])` with up to 3 `SubstituteOption(name, ratio, tags, note)` statements. Respect any household allergies/diets in the prompt, use diet tags from `\"vegan\"`, `\"dairy-free\"`, `\"gluten-free\"`, `\"nut-free\"`, and give one honest line on taste or texture changes.",
  "WEEKLY SWAPS: When asked for weekly basket swap ideas, output `Verdict(\"info\", ...)` and 3 `SwapIdea(...)` statements comparing declared label facts (sugar, Nutri-Score, NOVA) with no health or medical advice.",
  "STREAMING ORDER: Write `root = Stack([...])` as the VERY FIRST line so the shell renders immediately, then `$selected = \"\"` (if using FilterChips), then `Query(...)` / `Mutation(...)` statements, then components top-to-bottom. Every statement sits on its own line (`name = Expression`).",
  "POSITIONS & REFERENCES: Arguments are strictly positional (never `key: value`). Sub-components like `CompareRow` must be assigned to their own statement (`r1 = CompareRow(...)`) and listed in `[r1, r2, ...]`. Every defined name except `root` MUST be referenced from `root` (or via `Button(..., Action([@Run(mutName)]))` for a Mutation).",
  "SHOPPING LIST MUTATION: When the user asks to add to list or when a quick save action helps on a product verdict, you can bind `addMut = Mutation(\"addToList\", {code: \"<code>\", name: \"<name>\", brand: \"<brand>\", category: \"<primaryCategory>\"})` and `addBtn = Button(\"Add to shopping list\", Action([@Run(addMut)]), \"secondary\")`.",
  "QUERY + FILTERCHIPS RULE: Whenever the user asks for alternatives, less sugar, palm-oil-free, vegan, or healthier options in the category, declare `$selected = \"\"`, bind `FilterChips([\"no_palm_oil\", \"vegan\", \"nutriscore_ab\", \"low_sugar\"], $selected)` and `q = Query(\"similar\", {category: \"<primaryCategory>\", sortBy: \"sugars_asc\", filters: $selected}, {products: [], category: \"<primaryCategory>\", totalFetched: 0})`, and pass `ProductList(q)`. Never hardcode fake product lists when `Query(\"similar\", ...)` applies.",
  "RELIABILITY TAIL: no for/in loops or list comprehensions; repeat with @Each. Do not invent fields, barcodes, prices, or nutritional numbers missing from the input JSON — if a number is null, write \"—\".",
];

const OVERRIDES: [string, string][] = [
  [
    "1. root = Stack(...) is the FIRST line (for optimal streaming).",
    "1. root = Stack(...) is the VERY FIRST line so the screen renders progressively.",
  ],
];

export function buildAisleSystemPrompt(): string {
  const raw = generateSystemPrompt({
    library: librarySpec as LibrarySpec,
    promptOptions: {
      preamble:
        "You generate Aisle screens in openui-lang from Open Food Facts grocery product JSON. Output ONLY valid openui-lang statements with no markdown fences and no extra prose.",
      tools: AISLE_TOOLS,
      toolCalls: true,
      bindings: true,
      builtinFunctions: true,
      toolExamples: EXAMPLES,
      additionalRules: GUIDE,
    },
  });
  return OVERRIDES.reduce((p, [from, to]) => p.replace(from, to), raw);
}

export function buildAisleEditSystemPrompt(): string {
  return generateSystemPrompt({
    library: librarySpec as LibrarySpec,
    promptOptions: {
      preamble:
        "You are editing an existing CookSteps openui-lang program after an ingredient swap. Output ONLY the changed CookStep statements using their exact existing statement names (e.g. s3 = CookStep(...)). Never re-emit unchanged steps, root, or CookSteps unless step count changed. Adapt quantities, wording, and cooking timings/heat when needed (e.g. dairy-free cream: lower heat). Output ONLY valid openui-lang statements with no markdown fences and no prose.",
      editMode: true,
    },
  });
}
