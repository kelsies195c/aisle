import basketCheck from "../../recordings/basket-check.json";
import biscoffAlternatives from "../../recordings/biscoff-alternatives.json";
import cocacolaAdditives from "../../recordings/cocacola-additives.json";
import nutellaGuestQuestion from "../../recordings/nutella-guest-question.json";
import nutellaHazelnut from "../../recordings/nutella-hazelnut.json";
import nutellaLessSugar from "../../recordings/nutella-less-sugar.json";
import nutellaPeopleMatrix from "../../recordings/nutella-people-matrix.json";
import nutellaPrice100g from "../../recordings/nutella-price-100g.json";
import nutellaVsBiscoff from "../../recordings/nutella-vs-biscoff.json";
import nutellaVsOatdrink from "../../recordings/nutella-vs-oatdrink.json";
import oatdrinkAllergens from "../../recordings/oatdrink-allergens.json";
import pringlesE471 from "../../recordings/pringles-e471.json";
import weetabixLessSugar from "../../recordings/weetabix-less-sugar.json";
import { lookupAdditive } from "./additives";
import type { ProductSummary } from "./off";
import type { TrimmedProfile } from "./profile";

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
        issues.push(`${person.name}: ${prod.name} (${hit})`);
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

export function findRecording(
  products: ProductSummary[],
  question: string,
  profile?: TrimmedProfile | null,
): RecordingFile {
  const primary = products[0];
  const secondary = products[1];
  const normQ = qNorm(question);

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

export function suggestedQuestionsFor(products: ProductSummary[], hasPeopleOrGuests = false): string[] {
  if (products.length >= 2) {
    const [a, b] = products;
    return [
      "Which is healthier?",
      `Compare price per 100 g (${a.name} vs ${b.name})`,
      `Which has fewer allergens?`,
      "Is this OK for Saturday's guests?",
      `Is there one with less sugar than ${a.name}?`,
    ];
  }

  const p = products[0];
  if (!p) return [];

  const chips: string[] = [];
  if (p.code === "3017620422003" || p.ingredientsText.toLowerCase().includes("hazelnut")) {
    chips.push("Can my kid with a hazelnut allergy eat this?");
  } else if (p.code === "5411188124689") {
    chips.push("Can my kid with a hazelnut allergy eat this?");
  } else if (p.allergens.length > 0) {
    chips.push(`Can someone with a ${p.allergens[0]} allergy eat this?`);
  } else {
    chips.push("Can my kid with a nut allergy eat this?");
  }

  chips.push(hasPeopleOrGuests ? "Is this OK for everyone and our guests?" : "Is this OK for Saturday's guests?");
  chips.push("Is there one with less sugar?");

  if (p.additives.length > 0) {
    const featured = p.additives.includes("E471") ? "E471" : p.additives[0];
    if (p.code === "5449000000996" && featured === "E150d") {
      chips.push("What is E150d and how much sugar is in this?");
    } else {
      chips.push(`What is ${featured}?`);
    }
  } else {
    chips.push("What additives are in this?");
  }

  chips.push("What is the price per 100 g?");
  chips.push(p.palmOil === "yes" ? "Are there palm-oil-free alternatives?" : "Are there vegan alternatives?");
  return chips;
}
