#!/usr/bin/env node
/**
 * Records live streamed OpenUI Lang answers from /api/ask into recordings/*.json
 * with per-chunk timing (`dt` in ms). Run while `npm run dev` or `npm run pages:dev`
 * is serving with OPENUI_LLM_API_KEY configured:
 *
 *   AISLE_ORIGIN=http://127.0.0.1:8788 node scripts/record.mjs
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ORIGIN = (process.env.AISLE_ORIGIN || "http://127.0.0.1:8788").replace(/\/$/, "");
const OFF_UA = "Aisle/0.1 (buildathon demo)";
const FIELDS =
  "code,product_name,product_name_en,brands,quantity,nutriscore_grade,nova_group,allergens_tags,traces_tags,ingredients_text,ingredients_text_en,additives_tags,categories_tags,ingredients_analysis_tags,nutriments";

const TARGETS = [
  {
    id: "nutella-hazelnut",
    barcode: "3017620422003",
    question: "Can my kid with a hazelnut allergy eat this?",
  },
  {
    id: "nutella-less-sugar",
    barcode: "3017620422003",
    question: "Is there one with less sugar?",
  },
  {
    id: "nutella-price-100g",
    barcode: "3017620422003",
    question: "What is the price per 100 g?",
  },
  {
    id: "cocacola-additives",
    barcode: "5449000000996",
    question: "What is E150d and how much sugar is in this?",
  },
  {
    id: "weetabix-less-sugar",
    barcode: "5010029229110",
    question: "Is there one with less sugar?",
  },
  {
    id: "biscoff-alternatives",
    barcode: "5410126116953",
    question: "Are there palm-oil-free or vegan alternatives?",
  },
  {
    id: "pringles-e471",
    barcode: "5053990156009",
    question: "What is E471?",
  },
  {
    id: "oatdrink-allergens",
    barcode: "5411188124689",
    question: "Can my kid with a hazelnut allergy eat this?",
  },
  {
    id: "nutella-vs-biscoff",
    barcode: "3017620422003",
    compareBarcode: "5410126116953",
    question: "Which is healthier?",
  },
  {
    id: "nutella-vs-oatdrink",
    barcode: "3017620422003",
    compareBarcode: "5411188124689",
    question: "Which has fewer allergens?",
  },
  {
    id: "basket-check",
    barcode: "3017620422003",
    barcodes: ["3017620422003", "5449000000996", "5411188124689"],
    question: "Check my basket for household allergens, diets, and concerns.",
    profile: {
      people: [
        { name: "Me", allergies: ["Tree nuts"], diets: [], avoidWords: ["palm oil"] },
        { name: "Maya", allergies: ["Milk"], diets: ["Vegan"], avoidWords: [] },
      ],
    },
  },
  {
    id: "nutella-people-matrix",
    barcode: "3017620422003",
    question: "Is this OK for Saturday's guests?",
    profile: {
      people: [
        { name: "Me", allergies: ["Tree nuts"], diets: [], avoidWords: [] },
        { name: "Maya", allergies: ["Milk"], diets: [], avoidWords: [] },
        { name: "Guest (Peanuts)", allergies: ["Peanuts"], diets: [], avoidWords: [], isGuest: true },
      ],
    },
  },
  {
    id: "nutella-guest-question",
    barcode: "3017620422003",
    question: "Can my guest with a peanut allergy eat this?",
    profile: {
      people: [
        { name: "Me", allergies: ["Tree nuts"], diets: [], avoidWords: [] },
        { name: "Guest (Peanuts)", allergies: ["Peanuts"], diets: [], avoidWords: [], isGuest: true },
      ],
    },
  },
  {
    id: "meal-mixed-household",
    barcode: "meal",
    barcodes: [],
    mode: "meal",
    question: "Saturday dinner for 4, Ada has a nut allergy, Can is vegan",
    profile: {
      people: [
        { name: "Ada", allergies: ["Tree nuts", "Peanuts"], diets: [], avoidWords: [] },
        { name: "Can", allergies: [], diets: ["Vegan"], avoidWords: [] },
      ],
    },
  },
  {
    id: "meal-quick-weeknight",
    barcode: "meal",
    barcodes: [],
    mode: "meal",
    question: "Quick 20-minute weeknight dinner for 2",
  },
  {
    id: "meal-cook-steps",
    barcode: "meal",
    barcodes: [],
    mode: "meal",
    question: "Give CookSteps for Creamy Chickpea and Tomato Pasta for 4 with timers and inline ingredient quantities",
  },
  {
    id: "substitute-tamarind",
    barcode: "meal",
    barcodes: [],
    mode: "substitute",
    question: "Substitutes for 2 tbsp tamarind paste in Pad Thai",
    profile: {
      people: [
        { name: "Ada", allergies: ["Tree nuts", "Peanuts"], diets: [], avoidWords: [] },
        { name: "Can", allergies: [], diets: ["Vegan"], avoidWords: [] },
      ],
    },
    cookContext: {
      dish: "Pad Thai",
      ingredient: "tamarind paste",
      quantity: "2 tbsp",
      step: "Stir in 2 tbsp tamarind paste and simmer for 2 min.",
      remainingSteps: [
        "Stir in 2 tbsp tamarind paste and simmer for 2 min.",
        "Toss with rice noodles and serve warm with lime wedges.",
      ],
    },
  },
  {
    id: "cook-edit-cream-swap",
    barcode: "meal",
    barcodes: [],
    mode: "cook_edit",
    question: "Swap 200 ml cream for oat drink + olive oil in remaining steps",
    profile: {
      people: [
        { name: "Ada", allergies: ["Tree nuts"], diets: [], avoidWords: [] },
        { name: "Can", allergies: [], diets: ["Vegan"], avoidWords: [] },
      ],
    },
    cookContext: {
      dish: "Creamy Mushroom Pasta",
      ingredient: "cream",
      quantity: "200 ml",
      substitute: "oat drink + olive oil",
      ratio: "1 cup cream → ¾ cup oat drink + ¼ cup olive oil",
      fromStepIndex: 2,
      remainingSteps: [
        "Pour in 200 ml cream and simmer gently for 4 min until slightly thickened.",
        "Toss the pasta with the cream sauce and 20 g fresh basil, then serve warm.",
      ],
      currentProgram: [
        "root = Stack([cook])",
        's1 = CookStep("Boil 400 g penne pasta in salted water for 10 min until al dente.", 600, "10 min", "boil")',
        's2 = CookStep("Sauté 250 g mushrooms and 2 cloves garlic in 1 tbsp olive oil for 5 min.", 300, "5 min", "fry")',
        's3 = CookStep("Pour in 200 ml cream and simmer gently for 4 min until slightly thickened.", 240, "4 min", "simmer")',
        's4 = CookStep("Toss the pasta with the cream sauce and 20 g fresh basil, then serve warm.", null, null, "serve")',
        'cook = CookSteps("Creamy Mushroom Pasta", 4, [s1, s2, s3, s4])',
      ].join("\n"),
    },
  },
];

const fixtureProducts = JSON.parse(
  readFileSync(resolve(process.cwd(), "tests/fixtures/off-products.json"), "utf8"),
);

function pickPrimaryCategory(categories) {
  const generic = new Set([
    "en:beverages",
    "en:beverages-and-beverages-preparations",
    "en:plant-based-foods-and-beverages",
    "en:plant-based-foods",
    "en:foods",
    "en:snacks",
    "en:sweet-snacks",
    "en:salty-snacks",
  ]);
  const enCats = categories.filter((c) => typeof c === "string" && c.startsWith("en:"));
  const pool = enCats.length ? enCats : categories;
  const specific = pool.filter((c) => !generic.has(c));
  if (specific.length >= 2) return specific[specific.length - 2].replace(/^en:/, "");
  if (specific.length === 1) return specific[0].replace(/^en:/, "");
  if (pool.length) return String(pool[pool.length - 1]).replace(/^en:/, "");
  return "foods";
}

function parseAnalysis(tags) {
  const arr = Array.isArray(tags) ? tags : [];
  let palmOil = "unknown";
  if (arr.includes("en:palm-oil-free")) palmOil = "no";
  else if (arr.includes("en:palm-oil")) palmOil = "yes";
  else if (arr.includes("en:may-contain-palm-oil") || arr.includes("en:palm-oil-content-unknown")) palmOil = "may-be";

  let vegan = "unknown";
  if (arr.includes("en:vegan")) vegan = "yes";
  else if (arr.includes("en:non-vegan")) vegan = "no";
  else if (arr.includes("en:maybe-vegan")) vegan = "may-be";
  return { palmOil, vegan };
}

async function fetchTrimmedProduct(barcode) {
  let p = null;
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${encodeURIComponent(FIELDS)}`;
    const res = await fetch(url, { headers: { "User-Agent": OFF_UA } });
    if (res.ok) {
      const data = await res.json();
      p = data.product ?? null;
    }
  } catch {
    // Fall back to local fixture snapshot
  }
  if (!p) {
    p = fixtureProducts[barcode]?.product ?? null;
  }
  if (!p) throw new Error(`OFF ${barcode} empty`);

  const cleanTags = (arr) =>
    Array.isArray(arr) ? arr.map((s) => String(s).replace(/^[a-z]{2}:/, "").replace(/-/g, " ")) : [];
  const cats = Array.isArray(p.categories_tags) ? p.categories_tags : [];
  const primaryCategory = pickPrimaryCategory(cats);
  const { palmOil, vegan } = parseAnalysis(p.ingredients_analysis_tags);

  return {
    code: barcode,
    name: p.product_name_en || p.product_name || barcode,
    brand: String(p.brands || "").split(",")[0] || "Unknown",
    quantity: p.quantity || "",
    nutriscore: p.nutriscore_grade || null,
    nova: p.nova_group || null,
    allergens: cleanTags(p.allergens_tags),
    traces: cleanTags(p.traces_tags),
    ingredientsText: String(p.ingredients_text_en || p.ingredients_text || "").slice(0, 1200),
    additives: cleanTags(p.additives_tags).map((s) => s.toUpperCase()),
    primaryCategory,
    palmOil,
    vegan,
    nutrimentsPer100g: {
      energyKcal: p.nutriments?.["energy-kcal_100g"] ?? null,
      sugars: p.nutriments?.sugars_100g ?? null,
      salt: p.nutriments?.salt_100g ?? null,
      saturatedFat: p.nutriments?.["saturated-fat_100g"] ?? null,
      fat: p.nutriments?.fat_100g ?? null,
      fiber: p.nutriments?.fiber_100g ?? null,
      proteins: p.nutriments?.proteins_100g ?? null,
    },
  };
}

async function recordOne(target) {
  const codes = Array.isArray(target.barcodes)
    ? target.barcodes
    : [target.barcode, ...(target.compareBarcode ? [target.compareBarcode] : [])];
  const products = [];
  for (const code of codes) {
    products.push(await fetchTrimmedProduct(code));
  }

  const res = await fetch(`${ORIGIN}/api/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: target.question,
      products,
      ...(target.mode ? { mode: target.mode } : {}),
      ...(target.profile ? { profile: target.profile } : {}),
      ...(target.cookContext ? { cookContext: target.cookContext } : {}),
    }),
  });

  if (!res.ok || !res.body) {
    const errText = await res.text();
    throw new Error(`/api/ask failed for ${target.id} (${res.status}): ${errText}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let lastAt = performance.now();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const now = performance.now();
    const text = decoder.decode(value, { stream: true });
    if (text) {
      chunks.push({ dt: Math.round(now - lastAt), chunk: text });
      lastAt = now;
    }
  }

  const outPath = resolve(process.cwd(), "recordings", `${target.id}.json`);
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        id: target.id,
        barcode: target.barcode,
        ...(target.compareBarcode ? { compareBarcode: target.compareBarcode } : {}),
        question: target.question,
        recorded: true,
        model: res.headers.get("x-aisle-model") || "unknown",
        recordedAt: new Date().toISOString().slice(0, 10),
        chunks,
      },
      null,
      2,
    ) + "\n",
    "utf8",
  );
  console.log(`Recorded ${target.id} (${chunks.length} chunks) -> recordings/${target.id}.json`);
}

const filterIds = process.argv.slice(2);
const selected = filterIds.length
  ? TARGETS.filter((t) => filterIds.includes(t.id))
  : TARGETS;

mkdirSync(resolve(process.cwd(), "recordings"), { recursive: true });
for (const target of selected) {
  await recordOne(target);
}
