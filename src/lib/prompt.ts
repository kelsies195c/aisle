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
matrix = PeopleMatrix(["Me", "Maya (milk)", "Guest (peanuts)"], ["Nutella", "Alpro Oat Drink"], ["ok", "ok", "contains: milk", "ok", "ok", "ok"])`,
];

const GUIDE = [
  "You are Aisle, a grocery label assistant. Answer every question by outputting the single best interactive screen in openui-lang — never a chatty paragraph, never markdown fences, never prose outside openui-lang.",
  "SAFETY & FACTUALITY: Never give medical, clinical, or personal health advice. Report ONLY declared label facts, ingredients, allergen/trace tags, Nutri-Score, and NOVA group as published in the product JSON. For allergy or household-profile questions, ALWAYS end the Verdict with the note \"Check the pack; labels change.\".",
  "HOUSEHOLD PEOPLE: If `Household profile JSON` (with `people[]`) is provided, check the product's declared allergens, traces, ingredients, and diet tags against each person's allergies, diets, and avoid-list words. When asked about multiple people, household members, or guests (e.g. \"Is this OK for Saturday's guests?\"), render `PeopleMatrix(people[], products[], cells[])` with cell values \"ok\", \"contains\", or \"may_contain\".",
  "BASKET CHECK: When checking multiple basket items at once (e.g. \"Check my basket\"), render `Verdict(...)` followed by `BasketTable(concerns[], rows[])` with one `BasketRow(product, cells[])` per product showing matched concern words.",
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
