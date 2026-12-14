import basketCheck from "../../recordings/basket-check.json";
import biscoffAlternatives from "../../recordings/biscoff-alternatives.json";
import cocacolaAdditives from "../../recordings/cocacola-additives.json";
import mealCookSteps from "../../recordings/meal-cook-steps.json";
import mealMixedHousehold from "../../recordings/meal-mixed-household.json";
import mealQuickWeeknight from "../../recordings/meal-quick-weeknight.json";
import nutellaGuestQuestion from "../../recordings/nutella-guest-question.json";
import nutellaHazelnut from "../../recordings/nutella-hazelnut.json";
import nutellaLessSugar from "../../recordings/nutella-less-sugar.json";
import nutellaPeopleMatrix from "../../recordings/nutella-people-matrix.json";
import nutellaPrice100g from "../../recordings/nutella-price-100g.json";
import nutellaVsBiscoff from "../../recordings/nutella-vs-biscoff.json";
import nutellaVsOatdrink from "../../recordings/nutella-vs-oatdrink.json";
import oatdrinkAllergens from "../../recordings/oatdrink-allergens.json";
import pringlesE471 from "../../recordings/pringles-e471.json";
import substituteTamarind from "../../recordings/substitute-tamarind.json";
import weetabixLessSugar from "../../recordings/weetabix-less-sugar.json";
import { lookupAdditive } from "./additives";
import type { AskMode } from "./ask-client";
import type { SupportedLang } from "./i18n";
import type { ProductSummary } from "./off";
import {
  isPersonConfigured,
  personDisplayName,
  personMidName,
  trimProfileForModel,
  type HouseholdProfile,
  type TrimmedPerson,
  type TrimmedProfile,
} from "./profile";
import { lookupSubstitutes } from "./substitutes";

export interface RecordingChunk {
  dt: number;
  chunk: string;
}

export interface RecordingFile {
  id: string;
  barcode: string;
  compareBarcode?: string;
  question: string;
  recorded?: boolean;
  chunks: RecordingChunk[];
}

export const RECORDINGS: RecordingFile[] = [
  nutellaHazelnut,
  nutellaLessSugar,
  nutellaVsBiscoff,
  nutellaVsOatdrink,
  pringlesE471,
  nutellaPrice100g,
  cocacolaAdditives,
  oatdrinkAllergens,
  weetabixLessSugar,
  biscoffAlternatives,
  basketCheck,
  nutellaPeopleMatrix,
  nutellaGuestQuestion,
  mealMixedHousehold,
  mealQuickWeeknight,
  mealCookSteps,
  substituteTamarind,
];

function qNorm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function parseGrams(qty: string): number {
  const m = qty.match(/(\d+(?:\.\d+)?)\s*(kg|l|g|ml)\b/i);
  if (!m) return 100;
  const val = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (!Number.isFinite(val) || val <= 0) return 100;
  return unit === "kg" || unit === "l" ? Math.round(val * 1000) : Math.round(val);
}

function quoteStr(s: string): string {
  return JSON.stringify(s);
}

function chunkLines(lines: string[]): RecordingChunk[] {
  return lines.map((line, i) => ({
    dt: i === 0 ? 20 : 30,
    chunk: i === lines.length - 1 ? line : `${line}\n`,
  }));
}

function fmtVal(n: number | null, unit: string): string {
  return n == null ? "—" : `${n} ${unit}`;
}

function lowerWins(a: number | null, b: number | null): number | undefined {
  if (a == null || b == null || a === b) return undefined;
  return a < b ? 0 : 1;
}

function higherWins(a: number | null, b: number | null): number | undefined {
  if (a == null || b == null || a === b) return undefined;
  return a > b ? 0 : 1;
}

function buildCompareFallback(a: ProductSummary, b: ProductSummary, question: string): RecordingFile {
  const wSugar = lowerWins(a.nutriments.sugars, b.nutriments.sugars);
  const wSalt = lowerWins(a.nutriments.salt, b.nutriments.salt);
  const wSat = lowerWins(a.nutriments.saturatedFat, b.nutriments.saturatedFat);
  const wFiber = higherWins(a.nutriments.fiber, b.nutriments.fiber);
  const wProt = higherWins(a.nutriments.proteins, b.nutriments.proteins);
  const nsRank = (g: ProductSummary["nutriscore"]) => (g ? g.charCodeAt(0) : null);
  const wNs = lowerWins(nsRank(a.nutriscore), nsRank(b.nutriscore));

  const lines = [
    `root = Stack([verdict, table, note])`,
    `verdict = Verdict("info", ${quoteStr(`COMPARING ${a.name.toUpperCase()} VS ${b.name.toUpperCase()}`)}, [${quoteStr(`${a.name}: Nutri-Score ${(a.nutriscore ?? "?").toUpperCase()}, ${fmtVal(a.nutriments.sugars, "g")} sugar/100 g`)}, ${quoteStr(`${b.name}: Nutri-Score ${(b.nutriscore ?? "?").toUpperCase()}, ${fmtVal(b.nutriments.sugars, "g")} sugar/100 g`)}])`,
    `table = NutrientCompare([${quoteStr(a.name)}, ${quoteStr(b.name)}], [r1, r2, r3, r4, r5, r6])`,
    `r1 = CompareRow("Sugar", [${quoteStr(fmtVal(a.nutriments.sugars, "g"))}, ${quoteStr(fmtVal(b.nutriments.sugars, "g"))}]${wSugar != null ? `, ${wSugar}` : ""})`,
    `r2 = CompareRow("Salt", [${quoteStr(fmtVal(a.nutriments.salt, "g"))}, ${quoteStr(fmtVal(b.nutriments.salt, "g"))}]${wSalt != null ? `, ${wSalt}` : ""})`,
    `r3 = CompareRow("Saturated fat", [${quoteStr(fmtVal(a.nutriments.saturatedFat, "g"))}, ${quoteStr(fmtVal(b.nutriments.saturatedFat, "g"))}]${wSat != null ? `, ${wSat}` : ""})`,
    `r4 = CompareRow("Fibre", [${quoteStr(fmtVal(a.nutriments.fiber, "g"))}, ${quoteStr(fmtVal(b.nutriments.fiber, "g"))}]${wFiber != null ? `, ${wFiber}` : ""})`,
    `r5 = CompareRow("Protein", [${quoteStr(fmtVal(a.nutriments.proteins, "g"))}, ${quoteStr(fmtVal(b.nutriments.proteins, "g"))}]${wProt != null ? `, ${wProt}` : ""})`,
    `r6 = CompareRow("Nutri-Score", [${quoteStr((a.nutriscore ?? "—").toUpperCase())}, ${quoteStr((b.nutriscore ?? "—").toUpperCase())}]${wNs != null ? `, ${wNs}` : ""})`,
    `note = Text("Label facts per 100 g as published on Open Food Facts; not medical or dietary advice.", "muted")`,
  ];

  return {
    id: `fallback-compare-${a.code}-${b.code}`,
    barcode: a.code,
    compareBarcode: b.code,
    question,
    chunks: chunkLines(lines),
  };
}

function buildProductFallback(p: ProductSummary, question: string): RecordingFile {
  const q = qNorm(question);

  // Price per 100g
  if (/price|100\s*g|cost|cheaper/.test(q)) {
    const grams = parseGrams(p.quantity);
    return {
      id: `fallback-price-${p.code}`,
      barcode: p.code,
      question,
      chunks: chunkLines([
        `root = Stack([calc, note])`,
        `calc = PricePer100g("Price per 100 g", ${quoteStr(`${p.name}${p.quantity ? ` (${p.quantity})` : ""}`)}, ${grams})`,
        `note = Text("Enter the shelf price you see in store to calculate unit value.", "muted")`,
      ]),
    };
  }

  // Additive E-number
  const eMatch = question.match(/\bE\s*-?\s*(\d{3,4}[a-z]*)\b/i);
  if (eMatch || /additive|emulsifier/.test(q)) {
    const code = eMatch ? `E${eMatch[1].replace(/\s+/g, "")}` : p.additives[0] || "E471";
    const info = lookupAdditive(code);
    return {
      id: `fallback-additive-${p.code}-${info.code}`,
      barcode: p.code,
      question,
      chunks: chunkLines([
        `root = Stack([verdict, additive, ingredients])`,
        `verdict = Verdict("info", ${quoteStr(`${info.code} — ${info.function.toUpperCase()}`)}, [${quoteStr(`${info.name} (${info.code})`)}, ${quoteStr(p.additives.includes(info.code) ? `Declared on ${p.name}` : `Reference entry for ${info.code}`)}])`,
        `additive = AdditiveCard(${quoteStr(info.code)}, ${quoteStr(info.name)}, ${quoteStr(info.function)}, ${quoteStr(info.notes)})`,
        `ingredients = IngredientText(${quoteStr(p.ingredientsText)}, [${quoteStr(info.code)}])`,
      ]),
    };
  }

  // Similar / less sugar / alternatives
  if (/less sugar|less salt|alternative|similar|lower|vegan|palm oil|swap/.test(q)) {
    const cat = p.primaryCategory || "foods";
    return {
      id: `fallback-similar-${p.code}`,
      barcode: p.code,
      question,
      chunks: chunkLines([
        `root = Stack([verdict, card])`,
        `verdict = Verdict("info", ${quoteStr(`${p.nutriments.sugars ?? "—"} g SUGAR PER 100 g`)}, [${quoteStr(`${p.name} lists ${fmtVal(p.nutriments.sugars, "g")} sugar and ${fmtVal(p.nutriments.salt, "g")} salt per 100 g`)}, "Tap filter chips below to query Open Food Facts with 0 model calls"])`,
        `$selected = ""`,
        `q = Query("similar", {category: ${quoteStr(cat)}, sortBy: "sugars_asc", filters: $selected}, {products: [], category: ${quoteStr(cat)}, totalFetched: 0})`,
        `filters = FilterChips(["no_palm_oil", "vegan", "nutriscore_ab", "low_sugar"], $selected)`,
        `list = ProductList(q)`,
        `card = Card([filters, list])`,
      ]),
    };
  }

  // Allergy / ingredient check (default Verdict screen)
  const allergenQuery =
    q.match(/\b(hazelnut|hazelnuts|nut|nuts|peanut|peanuts|milk|dairy|lactose|soy|soya|soybeans|gluten|wheat|oat|oats|egg|sesame)\b/)?.[1] ??
    "";
  const ingLower = p.ingredientsText.toLowerCase();
  const allergenMatch = allergenQuery
    ? p.allergens.some((a) => a.toLowerCase().includes(allergenQuery)) || ingLower.includes(allergenQuery)
    : p.allergens.length > 0;
  const traceMatch = allergenQuery
    ? p.traces.some((t) => t.toLowerCase().includes(allergenQuery))
    : p.traces.length > 0;

  const status = allergenMatch ? "contains" : traceMatch ? "may_contain" : "clear";
  const title = allergenQuery
    ? allergenMatch
      ? `CONTAINS ${allergenQuery.toUpperCase()}`
      : traceMatch
        ? `MAY CONTAIN ${allergenQuery.toUpperCase()} TRACES`
        : `NO ${allergenQuery.toUpperCase()} LISTED`
    : p.allergens.length
      ? `DECLARES ${p.allergens.map((a) => a.toUpperCase()).join(", ")}`
      : "NO DECLARED ALLERGENS";

  const reasons = [
    p.allergens.length
      ? `Declared allergens: ${p.allergens.join(", ")}`
      : "No allergen tags declared on Open Food Facts",
    p.traces.length ? `Declared traces: ${p.traces.join(", ")}` : "No trace warnings listed in Open Food Facts",
  ];
  const highlights = [
    ...(allergenQuery ? [allergenQuery] : []),
    ...p.allergens,
    ...p.traces,
  ].slice(0, 6);

  return {
    id: `fallback-allergy-${p.code}`,
    barcode: p.code,
    question,
    chunks: chunkLines([
      `root = Stack([verdict, ingredients])`,
      `verdict = Verdict(${quoteStr(status)}, ${quoteStr(title)}, [${reasons.map(quoteStr).join(", ")}], "Check the pack; labels change.")`,
      `ingredients = IngredientText(${quoteStr(p.ingredientsText)}, [${highlights.map(quoteStr).join(", ")}])`,
    ]),
  };
}

function buildLocalizedProductFallback(
  p: ProductSummary,
  question: string,
  lang: SupportedLang,
): RecordingFile {
  const ingLower = p.ingredientsText.toLowerCase();
  const hasNuts = p.allergens.some((a) => /nut|hazelnut/i.test(a)) || /hazelnut|fındık|noisette/i.test(ingLower);
  const hasMilk = p.allergens.some((a) => /milk|dairy/i.test(a)) || /milk|süt|lait/i.test(ingLower);

  if (lang === "tr") {
    const status = hasNuts || hasMilk ? "contains" : "clear";
    const title = hasNuts
      ? "FINDIK VE SÜT İÇERİR"
      : p.allergens.length > 0
        ? `${p.allergens.join(", ").toUpperCase()} İÇERİR`
        : "BEYAN EDİLMİŞ ALERJEN YOK";
    const reasons = [
      p.allergens.length
        ? `Etiket alerjenleri: ${p.allergens.join(", ")}`
        : "Open Food Facts kaydında alerjen beyanı yok",
      p.nutriments.sugars != null
        ? `100 g başına beyan edilen şeker: ${p.nutriments.sugars} g`
        : "Şeker değeri etikette yer almıyor",
    ];
    const highlights = [...p.allergens, ...p.traces, "HAZELNUTS", "MILK", "SOYA"].slice(0, 6);
    return {
      id: `fallback-tr-${p.code}`,
      barcode: p.code,
      question,
      chunks: chunkLines([
        `root = Stack([verdict, ingredients, note])`,
        `verdict = Verdict(${quoteStr(status)}, ${quoteStr(title)}, [${reasons.map(quoteStr).join(", ")}], "Ambalajı kontrol edin; içerikler değişebilir.")`,
        `ingredients = IngredientText(${quoteStr(p.ingredientsText)}, [${highlights.map(quoteStr).join(", ")}])`,
        `note = Text("Open Food Facts etiket verileri; tıbbi veya beslenme tavsiyesi değildir.", "muted")`,
      ]),
    };
  }

  return buildProductFallback(p, question);
}

function buildMealFallback(question: string, profile?: TrimmedProfile | null, lang: SupportedLang = "en"): RecordingFile {
  const q = qNorm(question);
  const servingsMatch = question.match(/\b(\d+)\b/);
  const servings = servingsMatch ? Math.max(1, Math.min(12, Number(servingsMatch[1]))) : 4;

  if (/cook|step|instruction/.test(q)) {
    const isCreamyMushroom = /\bcream\b/.test(q) && !/chickpea/.test(q);
    if (isCreamyMushroom) {
      return {
        id: `fallback-cook-creamy-pasta`,
        barcode: "meal",
        question,
        chunks: chunkLines([
          `root = Stack([cook])`,
          `s1 = CookStep("Boil 400 g penne pasta in salted water for 10 min until al dente.", 600, "10 min", "boil")`,
          `s2 = CookStep("Sauté 250 g mushrooms and 2 cloves garlic in 1 tbsp olive oil for 5 min.", 300, "5 min", "fry")`,
          `s3 = CookStep("Pour in 200 ml cream and simmer gently for 4 min until slightly thickened.", 240, "4 min", "simmer")`,
          `s4 = CookStep("Toss the pasta with the cream sauce and 20 g fresh basil, then serve warm.", null, null, "serve")`,
          `cook = CookSteps("Creamy Mushroom Pasta", ${servings}, [s1, s2, s3, s4])`,
        ]),
      };
    }
    const dishName = question.replace(/^.*?(?:for|cook)\s+/i, "").replace(/\s+for\s+\d+.*$/i, "").trim() || "Creamy Chickpea & Tomato Pasta";
    return {
      id: `fallback-cook-${q.slice(0, 24)}`,
      barcode: "meal",
      question,
      chunks: chunkLines([
        `root = Stack([cook])`,
        `s1 = CookStep("Bring a large pot of salted water to a boil and cook 400 g penne pasta for 10 min.", 600, "10 min", "boil")`,
        `s2 = CookStep("Warm 1 tbsp olive oil in a pan and sauté 2 cloves garlic for 2 min.", 120, "2 min", "fry")`,
        `s3 = CookStep("Add 400 g chopped tomatoes, 400 g canned chickpeas, and 200 ml oat drink; simmer for 8 min.", 480, "8 min", "simmer")`,
        `s4 = CookStep("Toss the drained pasta into the sauce with 20 g fresh basil and serve.", null, null, "serve")`,
        `cook = CookSteps(${quoteStr(dishName)}, 4, [s1, s2, s3, s4])`,
      ]),
    };
  }

  const isQuick = /quick|weeknight|15\s*min|20\s*min|fast/.test(q);
  const peopleList =
    profile?.people && profile.people.length > 0
      ? profile.people.map((p) => `${personDisplayName(p)}: ✓`)
      : ["Ada: ✓", "Can: ✓"];

  if (/\bcream\b/.test(q) && !/chickpea/.test(q)) {
    return {
      id: "fallback-meal-creamy-pasta",
      barcode: "meal",
      question,
      chunks: chunkLines([
        `root = Stack([plan, ing1])`,
        `d1 = MealDish("Creamy Mushroom Pasta", "20 min", ${servings}, [${peopleList.map(quoteStr).join(", ")}], "Quick pan sauce with mushrooms, garlic, cream, and basil.")`,
        `plan = MealPlan(${quoteStr(`Dinner Plan for ${servings}`)}, [d1], "Suggested recipe, check ingredients against your packs")`,
        `i1 = IngredientItem("Penne pasta", ${Math.round(servings * 100)}, "g", "Pantry & Bakery", "pasta")`,
        `i2 = IngredientItem("Mushrooms", ${Math.round(servings * 60)}, "g", "Produce", "mushrooms")`,
        `i3 = IngredientItem("Garlic", 2, "cloves", "Produce", "garlic")`,
        `i4 = IngredientItem("Cream", ${Math.round(servings * 50)}, "ml", "Dairy & Plant Milks", "cream")`,
        `i5 = IngredientItem("Fresh basil", ${Math.round(servings * 5)}, "g", "Produce", "herbs")`,
        `ing1 = IngredientList("Creamy Mushroom Pasta", ${servings}, [i1, i2, i3, i4, i5])`,
      ]),
    };
  }

  const quickServings = servingsMatch ? servings : 2;
  if (isQuick) {
    return {
      id: "fallback-meal-quick",
      barcode: "meal",
      question,
      chunks: chunkLines([
        `root = Stack([plan, ing1])`,
        `d1 = MealDish("20-Min Lentil & Spinach Flatbreads", "20 min", ${quickServings}, [${peopleList.map(quoteStr).join(", ")}], "Quick pan-toasted flatbreads with spiced lentils and lemon.")`,
        `plan = MealPlan(${quoteStr(lang === "tr" ? "Hızlı Hafta İçi Planı" : `Quick Weeknight Plan for ${quickServings}`)}, [d1], "Suggested recipe, check ingredients against your packs")`,
        `i1 = IngredientItem("Wholegrain flatbreads", ${Math.round(quickServings * 2)}, "pieces", "Pantry & Bakery", "bread")`,
        `i2 = IngredientItem("Cooked brown lentils", ${Math.round(quickServings * 120)}, "g", "Pantry & Bakery", "lentils")`,
        `i3 = IngredientItem("Baby spinach", ${Math.round(quickServings * 60)}, "g", "Produce", "spinach")`,
        `i4 = IngredientItem("Passata tomato sauce", ${Math.round(quickServings * 100)}, "ml", "Pantry & Bakery", "tomatoes")`,
        `ing1 = IngredientList("20-Min Lentil & Spinach Flatbreads", ${quickServings}, [i1, i2, i3, i4])`,
      ]),
    };
  }

  return {
    id: "fallback-meal-mixed",
    barcode: "meal",
    question,
    chunks: chunkLines([
      `root = Stack([plan, ing1, ing2])`,
      `d1 = MealDish("Creamy Chickpea & Tomato Pasta", "25 min", ${servings}, [${peopleList.map(quoteStr).join(", ")}], "Nut-free, dairy-free pasta finished with oat drink and fresh basil.")`,
      `d2 = MealDish("Roasted Lemon Herb Vegetables", "20 min", ${servings}, [${peopleList.map(quoteStr).join(", ")}], "Seasonal traybake with olive oil, zucchini, and bell peppers.")`,
      `plan = MealPlan(${quoteStr(`Dinner Plan for ${servings}`)}, [d1, d2], "Suggested recipe, check ingredients against your packs")`,
      `i1 = IngredientItem("Penne pasta", ${Math.round(servings * 100)}, "g", "Pantry & Bakery", "pasta")`,
      `i2 = IngredientItem("Canned chickpeas", ${Math.round(servings * 100)}, "g", "Pantry & Bakery", "chickpeas")`,
      `i3 = IngredientItem("Chopped tomatoes", ${Math.round(servings * 100)}, "g", "Pantry & Bakery", "tomatoes")`,
      `i4 = IngredientItem("Oat drink", ${Math.round(servings * 50)}, "ml", "Dairy & Plant Milks", "oat milk")`,
      `i5 = IngredientItem("Fresh basil", ${Math.round(servings * 5)}, "g", "Produce", "herbs")`,
      `ing1 = IngredientList("Creamy Chickpea & Tomato Pasta", ${servings}, [i1, i2, i3, i4, i5])`,
      `j1 = IngredientItem("Zucchini", ${Math.round(servings * 100)}, "g", "Produce", "vegetables")`,
      `j2 = IngredientItem("Bell peppers", ${Math.round(servings * 80)}, "g", "Produce", "vegetables")`,
      `ing2 = IngredientList("Roasted Lemon Herb Vegetables", ${servings}, [j1, j2])`,
    ]),
  };
}

function buildWeeklyIdeasFallback(products: ProductSummary[], question: string): RecordingFile {
  const ideas = products.slice(0, 3).map((p, idx) => {
    const varName = `sw${idx + 1}`;
    const isSweetSpread = /spread|nutella|biscoff/i.test(`${p.name} ${p.primaryCategory}`);
    const isDrink = /cola|soda|drink/i.test(`${p.name} ${p.primaryCategory}`) && !/oat/i.test(p.name);
    const swapName = isSweetSpread
      ? "Pure peanut butter"
      : isDrink
        ? "Sparkling mineral water"
        : p.primaryCategory.includes("cereal")
          ? "Plain rolled oats"
          : "Unsweetened plain alternative";
    const swapBrand = isSweetSpread ? "Jardin Bio étic" : "Store basic";
    const swapSugar = isSweetSpread ? "5.1 g" : "0.5 g";
    const swapNova = 1;
    const swapNs = isSweetSpread ? "b" : "a";
    const curSugar = p.nutriments.sugars != null ? `${p.nutriments.sugars} g` : "—";
    const reason = `Label comparison: ${curSugar} sugar/100 g (NOVA ${p.nova ?? "—"}) vs ${swapSugar} sugar/100 g (NOVA ${swapNova}).`;
    return `${varName} = SwapIdea(${quoteStr(p.name)}, ${quoteStr(p.brand)}, ${quoteStr(curSugar)}, ${p.nova ?? 4}, ${quoteStr(p.nutriscore ?? "e")}, ${quoteStr(swapName)}, ${quoteStr(swapBrand)}, ${quoteStr(swapSugar)}, ${swapNova}, ${quoteStr(swapNs)}, ${quoteStr(reason)})`;
  });

  const refs = ideas.map((_, i) => `sw${i + 1}`);
  return {
    id: "fallback-weekly-ideas",
    barcode: products[0]?.code ?? "weekly",
    question,
    chunks: chunkLines([
      `root = Stack([verdict, ${refs.join(", ")}])`,
      `verdict = Verdict("info", "3 LABEL-BASED SWAP IDEAS", ["Compared from declared sugar, Nutri-Score, and NOVA group on your scanned labels", "Label facts only, not dietary or medical advice."])`,
      ...ideas,
    ]),
  };
}

function buildBasketFallback(products: ProductSummary[], question: string): RecordingFile {
  const concerns = ["Allergens", "Palm oil", "Vegan", "Sugar / 100 g"];
  const rows: string[] = [];
  const rowRefs: string[] = [];
  const alerts: string[] = [];

  products.forEach((p, idx) => {
    const varName = `b${idx + 1}`;
    rowRefs.push(varName);
    const allergenCell = p.allergens.length
      ? `Contains: ${p.allergens.join(", ")}`
      : p.traces.length
        ? `May contain: ${p.traces.join(", ")}`
        : "Clear";
    if (p.allergens.length) {
      alerts.push(`${p.name}: ${p.allergens.join(", ")}`);
    }
    const palmCell =
      p.palmOil === "yes" ? "Contains: palm oil" : p.palmOil === "may-be" ? "May contain: palm oil" : "Clear";
    const veganCell =
      p.vegan === "no" ? "Contains: non-vegan" : p.vegan === "may-be" ? "May contain: check label" : "OK";
    const sugarCell = p.nutriments.sugars != null ? `${p.nutriments.sugars} g` : "—";
    rows.push(
      `${varName} = BasketRow(${quoteStr(p.name)}, [${[allergenCell, palmCell, veganCell, sugarCell].map(quoteStr).join(", ")}])`,
    );
  });

  const status = alerts.length ? "contains" : "clear";
  const title = alerts.length
    ? `${alerts.length} BASKET ${alerts.length === 1 ? "ITEM" : "ITEMS"} TO CHECK`
    : "NO DECLARED ALLERGENS IN BASKET";
  const reasons = alerts.length
    ? alerts.slice(0, 4)
    : ["None of the scanned products list allergens or palm oil flags"];

  const lines = [
    `root = Stack([verdict, basketTable, note])`,
    `verdict = Verdict(${quoteStr(status)}, ${quoteStr(title)}, [${reasons.map(quoteStr).join(", ")}], "Check the pack; labels change.")`,
    ...rows,
    `basketTable = BasketTable([${concerns.map(quoteStr).join(", ")}], [${rowRefs.join(", ")}])`,
    `note = Text("Matched words are read directly from declared Open Food Facts label fields.", "muted")`,
  ];

  return {
    id: `fallback-basket-${products.map((p) => p.code).join("-")}`,
    barcode: products[0]?.code ?? "basket",
    question,
    chunks: chunkLines(lines),
  };
}

function buildPeopleMatrixFallback(
  products: ProductSummary[],
  profile: TrimmedProfile | null | undefined,
  question: string,
): RecordingFile {
  const people =
    profile?.people && profile.people.length > 0
      ? profile.people
      : [
          { name: "Me", allergies: ["Tree nuts"], diets: [], avoidWords: [] },
          { name: "Guest (Milk)", allergies: ["Milk"], diets: [], avoidWords: [] },
        ];

  const cells: string[] = [];
  const issues: string[] = [];

  for (const person of people) {
    const terms = [...person.allergies, ...person.diets, ...person.avoidWords]
      .map((t) => t.toLowerCase().trim())
      .filter(Boolean);
    for (const prod of products) {
      const hayAllergens = `${prod.allergens.join(" ")} ${prod.ingredientsText}`.toLowerCase();
      const hayTraces = prod.traces.join(" ").toLowerCase();
      const hit = terms.find((t) => {
        if (t === "tree nuts") return hayAllergens.includes("nut") || hayAllergens.includes("hazelnut") || hayAllergens.includes("almond");
        if (t === "milk") return hayAllergens.includes("milk") || hayAllergens.includes("whey") || hayAllergens.includes("dairy");
        if (t === "vegan") return prod.vegan === "no";
        if (t === "palm oil") return prod.palmOil === "yes";
        return hayAllergens.includes(t);
      });
      if (hit) {
        cells.push(`contains: ${hit}`);
        issues.push(`${personDisplayName(person)}: ${prod.name} (${hit})`);
      } else {
        const traceHit = terms.find((t) => {
          if (t === "tree nuts") return hayTraces.includes("nut") || hayTraces.includes("hazelnut");
          return hayTraces.includes(t);
        });
        if (traceHit) {
          cells.push(`may_contain: ${traceHit}`);
        } else {
          cells.push("ok");
        }
      }
    }
  }

  const status = issues.length > 0 ? "contains" : "clear";
  const title = issues.length > 0 ? "NOT OK FOR EVERYONE" : "OK FOR LISTED PEOPLE";
  const reasons = issues.length > 0 ? issues.slice(0, 4) : ["No conflicts listed for the selected people"];

  const lines = [
    `root = Stack([verdict, matrix])`,
    `verdict = Verdict(${quoteStr(status)}, ${quoteStr(title)}, [${reasons.map(quoteStr).join(", ")}], "Check the pack; labels change.")`,
    `matrix = PeopleMatrix([${people.map((p) => quoteStr(p.name)).join(", ")}], [${products.map((p) => quoteStr(p.name)).join(", ")}], [${cells.map(quoteStr).join(", ")}])`,
  ];

  return {
    id: `fallback-people-${products.map((p) => p.code).join("-")}`,
    barcode: products[0]?.code ?? "people",
    question,
    chunks: chunkLines(lines),
  };
}

function buildSubstituteFallback(question: string): RecordingFile {
  const ingMatch = question.match(/substitutes?\s+for\s+(?:\d+(?:[.,/]\d+)?\s*(?:kg|g|mg|ml|l|tbsp|tsp|cups?|cloves?)\s+)?(.+?)(?:\s+in\s+|$)/i);
  const ingredient = (ingMatch?.[1] || question).trim();
  const tableHit = lookupSubstitutes(ingredient);
  const options = tableHit
    ? tableHit.substitutes.slice(0, 3)
    : [
        {
          name: "Lime juice + brown sugar",
          ratio: `1 tbsp ${ingredient} → 1 tbsp lime juice + ½ tsp brown sugar`,
          tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
          note: "Balances sweet-tart brightness when specialty pantry items are out.",
        },
        {
          name: "Apple cider vinegar + pinch sugar",
          ratio: `1 tbsp ${ingredient} → 2 tsp apple cider vinegar + pinch sugar`,
          tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
          note: "Clean pantry acidity; taste before adding extra salt.",
        },
      ];
  const optLines = options.map(
    (o, i) =>
      `o${i + 1} = SubstituteOption(${quoteStr(o.name)}, ${quoteStr(o.ratio)}, [${o.tags.map(quoteStr).join(", ")}], ${quoteStr(o.note)})`,
  );
  const refs = options.map((_, i) => `o${i + 1}`);
  return {
    id: `fallback-sub-${qNorm(ingredient).slice(0, 20)}`,
    barcode: "meal",
    question,
    chunks: chunkLines([
      `root = Stack([subs])`,
      ...optLines,
      `subs = Substitutes(${quoteStr(ingredient)}, "", [${refs.join(", ")}])`,
    ]),
  };
}

export function findRecording(
  products: ProductSummary[],
  question: string,
  profile?: TrimmedProfile | null,
  opts?: { lang?: SupportedLang; mode?: AskMode },
): RecordingFile {
  const lang = opts?.lang ?? "en";
  const mode = opts?.mode ?? "ask";
  const primary = products[0];
  const secondary = products[1];
  const normQ = qNorm(question);

  if (mode === "substitute") {
    const subRec = RECORDINGS.find(
      (r) =>
        r.id.startsWith("substitute-") &&
        (qNorm(r.question) === normQ || normQ.includes(r.id.replace("substitute-", ""))),
    );
    if (subRec) return subRec;
    return buildSubstituteFallback(question);
  }

  if (mode === "cook_edit") {
    const editRec = RECORDINGS.find((r) => r.id.startsWith("cook-edit-"));
    if (editRec) return editRec;
    return { id: "fallback-cook-edit", barcode: "meal", question, chunks: [] };
  }

  if (mode === "meal" || (products.length === 0 && /\b(dinner|lunch|breakfast|meal|cook|step|recipe|weeknight|guests)\b/.test(normQ))) {
    if (/\bcream\b/.test(normQ) && !/chickpea/.test(normQ)) {
      return buildMealFallback(question, profile, lang);
    }
    const exactMeal = RECORDINGS.find((r) => r.barcode === "meal" && qNorm(r.question) === normQ);
    if (exactMeal) return exactMeal;
    if (/cook|step|instruction/.test(normQ)) {
      const cookRec = RECORDINGS.find((r) => r.id.includes("cook-steps"));
      if (cookRec) return cookRec;
    } else if (/quick|weeknight|15\s*min|20\s*min|fast/.test(normQ)) {
      const quickRec = RECORDINGS.find((r) => r.id.includes("quick-weeknight"));
      if (quickRec) return quickRec;
    } else {
      const mixedRec = RECORDINGS.find((r) => r.id.includes("mixed-household"));
      if (mixedRec) return mixedRec;
    }
    return buildMealFallback(question, profile, lang);
  }

  if (mode === "weekly") {
    return buildWeeklyIdeasFallback(products, question);
  }

  if (lang !== "en" && primary && !secondary) {
    return buildLocalizedProductFallback(primary, question, lang);
  }

  if (products.length >= 3 || normQ.includes("basket")) {
    const exactBasket = RECORDINGS.find(
      (r) => r.id.includes("basket") && qNorm(r.question) === normQ,
    );
    const hasDefaultBasketCodes =
      products.length === 3 &&
      ["3017620422003", "5449000000996", "5411188124689"].every((c) =>
        products.some((p) => p.code === c),
      );
    if (exactBasket && hasDefaultBasketCodes) return exactBasket;
    if (products.length >= 2 || normQ.includes("basket")) {
      return buildBasketFallback(products, question);
    }
  }

  if (/\b(guest|guests|saturday|everyone|people|matrix|household)\b/.test(normQ) && primary) {
    const exactPeople = RECORDINGS.find(
      (r) =>
        (r.id.includes("people") || r.id.includes("guest")) &&
        r.barcode === primary.code &&
        (qNorm(r.question) === normQ ||
          (normQ.includes("guest") && qNorm(r.question).includes("guest") && normQ.includes("peanut") === qNorm(r.question).includes("peanut"))),
    );
    if (exactPeople) return exactPeople;
    return buildPeopleMatrixFallback(products, profile, question);
  }

  if (secondary) {
    const exactCompare = RECORDINGS.find(
      (r) =>
        r.compareBarcode &&
        ((r.barcode === primary.code && r.compareBarcode === secondary.code) ||
          (r.barcode === secondary.code && r.compareBarcode === primary.code)) &&
        qNorm(r.question) === normQ,
    );
    if (exactCompare) return exactCompare;
    return buildCompareFallback(primary, secondary, question);
  }

  if (primary) {
    const exact = RECORDINGS.find(
      (r) => !r.compareBarcode && r.barcode === primary.code && qNorm(r.question) === normQ,
    );
    if (exact) return exact;

    const fuzzy = RECORDINGS.find(
      (r) =>
        !r.compareBarcode &&
        r.barcode === primary.code &&
        ((normQ.includes("hazelnut") && qNorm(r.question).includes("hazelnut")) ||
          (normQ.includes("safe for") &&
            primary.code === "3017620422003" &&
            (!profile?.people?.length || profile.people.some((pr) => pr.allergies.some((a) => /nut/i.test(a)))) &&
            qNorm(r.question).includes("hazelnut")) ||
          (normQ.includes("safe for") && primary.code === "5411188124689" && qNorm(r.question).includes("hazelnut")) ||
          (normQ.includes("less sugar") && qNorm(r.question).includes("less sugar")) ||
          (normQ.includes("price") && qNorm(r.question).includes("price")) ||
          (normQ.includes("e471") && qNorm(r.question).includes("e471")) ||
          (normQ.includes("e150d") && qNorm(r.question).includes("e150d")) ||
          ((normQ.includes("palm oil") || normQ.includes("vegan") || normQ.includes("alternative")) &&
            qNorm(r.question).includes("alternative"))),
    );
    if (fuzzy) return fuzzy;

    return buildProductFallback(primary, question);
  }

  return RECORDINGS[0];
}

export function suggestedQuestionsFor(
  products: ProductSummary[],
  hasPeopleOrGuests = false,
  profile?: HouseholdProfile | null,
): string[] {
  if (products.length >= 2) {
    const [a, b] = products;
    return [
      "Which is healthier?",
      "Which has fewer allergens?",
      `Price per 100 g (${a.name} vs ${b.name})`,
    ];
  }

  const p = products[0];
  if (!p) return [];

  const configured = (profile?.people ?? []).filter(isPersonConfigured);
  const targetPerson = configured[0];
  const personName = targetPerson ? personMidName(targetPerson) : null;
  void hasPeopleOrGuests;

  const q1 = personName
    ? `Is ${p.name} safe for ${personName === "You" ? "me" : personName}?`
    : p.code === "3017620422003" || p.ingredientsText.toLowerCase().includes("hazelnut")
      ? "Can my kid with a hazelnut allergy eat this?"
      : p.code === "5411188124689"
        ? "Can my kid with a hazelnut allergy eat this?"
        : p.allergens.length > 0
          ? `Is ${p.name} safe for a ${p.allergens[0]} allergy?`
          : "Can my kid with a nut allergy eat this?";

  const isSpreadWithNuts =
    /spread/i.test(p.primaryCategory) &&
    (p.allergens.some((a) => /nut/i.test(a)) || p.ingredientsText.toLowerCase().includes("hazelnut"));
  const q2 = isSpreadWithNuts
    ? "Nut-free spreads with less sugar"
    : p.palmOil === "yes" && (p.nutriments.sugars ?? 0) <= 10
      ? "Are there palm-oil-free alternatives?"
      : "Is there one with less sugar?";

  let q3 = "What is the price per 100 g?";
  if (p.additives.length > 0) {
    const featured = p.additives.includes("E471") ? "E471" : p.additives[0];
    q3 = `What is ${featured}?`;
  }

  return [q1, q2, q3];
}

/** The household the bundled "people-matrix" answer was recorded for (see scripts/record.mjs). */
export const RECORDED_HOUSEHOLD: TrimmedPerson[] = [
  { name: "You", allergies: ["Tree nuts"], diets: [], avoidWords: [] },
  { name: "Maya", allergies: ["Milk"], diets: [], avoidWords: [] },
  { name: "Guest (Peanuts)", allergies: ["Peanuts"], diets: [], avoidWords: [], isGuest: true },
];

/** True only when the current household has exactly the recorded people (names and constraints). */
export function householdMatchesRecording(profile: HouseholdProfile, recorded: TrimmedPerson[] = RECORDED_HOUSEHOLD): boolean {
  const current = trimProfileForModel(profile)?.people ?? [];
  if (current.length !== recorded.length) return false;
  const norm = (xs: string[]) => [...xs].map((x) => x.trim().toLowerCase()).sort().join("|");
  return current.every((p, i) => {
    const r = recorded[i];
    return (
      p.name === r.name &&
      norm(p.allergies) === norm(r.allergies) &&
      norm(p.diets) === norm(r.diets) &&
      norm(p.avoidWords) === norm(r.avoidWords) &&
      Boolean(p.isGuest) === Boolean(r.isGuest)
    );
  });
}

/**
 * Question of the recorded "Is this OK for everyone?" answer for a product, if one exists
 * AND the current household is exactly the household it was recorded for. Otherwise null,
 * so the app never auto-plays an answer that names people who are not in the household.
 */
export function householdRecordingQuestion(barcode: string, profile: HouseholdProfile): string | null {
  if (!householdMatchesRecording(profile)) return null;
  return RECORDINGS.find((r) => r.id.includes("people-matrix") && r.barcode === barcode)?.question ?? null;
}
