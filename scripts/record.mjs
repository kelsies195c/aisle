#!/usr/bin/env node
/**
 * Records live streamed OpenUI Lang answers from /api/ask into recordings/*.json
 * with per-chunk timing (`dt` in ms). Run while `npm run dev` or `npm run pages:dev`
 * is serving with OPENUI_LLM_API_KEY configured:
 *
 *   AISLE_ORIGIN=http://127.0.0.1:8788 node scripts/record.mjs
 */

import { mkdirSync, writeFileSync } from "node:fs";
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
    id: "nutella-vs-biscoff",
    barcode: "3017620422003",
    compareBarcode: "5410126116953",
    question: "Which is healthier?",
  },
  {
    id: "pringles-e471",
    barcode: "5053990156009",
    question: "What is E471?",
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
    id: "oatdrink-allergens",
    barcode: "5411188124689",
    question: "Can my kid with a hazelnut allergy eat this?",
  },
  {
    id: "weetabix-less-sugar",
    barcode: "5010029229110",
    question: "Is there one with less sugar?",
  },
];

async function fetchTrimmedProduct(barcode) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${encodeURIComponent(FIELDS)}`;
  const res = await fetch(url, { headers: { "User-Agent": OFF_UA } });
  if (!res.ok) throw new Error(`OFF ${barcode} failed: ${res.status}`);
  const data = await res.json();
  const p = data.product;
  if (!p) throw new Error(`OFF ${barcode} empty`);
  const cleanTags = (arr) =>
    Array.isArray(arr) ? arr.map((s) => String(s).replace(/^[a-z]{2}:/, "").replace(/-/g, " ")) : [];
  const cats = Array.isArray(p.categories_tags) ? p.categories_tags : [];
  const primaryCategory = (cats.find((c) => c.startsWith("en:sweet-spreads")) || cats[cats.length - 2] || cats[0] || "foods").replace(/^en:/, "");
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
    nutrimentsPer100g: {
      energyKcal: p.nutriments?.["energy-kcal_100g"] ?? null,
      sugars: p.nutriments?.sugars_100g ?? null,
      salt: p.nutriments?.salt_100g ?? null,
      saturatedFat: p.nutriments?.["saturated-fat_100g"] ?? null,
      fiber: p.nutriments?.fiber_100g ?? null,
      proteins: p.nutriments?.proteins_100g ?? null,
    },
  };
}

async function recordOne(target) {
  const products = [await fetchTrimmedProduct(target.barcode)];
  if (target.compareBarcode) {
    products.push(await fetchTrimmedProduct(target.compareBarcode));
  }

  const res = await fetch(`${ORIGIN}/api/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: target.question, products }),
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
        chunks,
      },
      null,
      2,
    ) + "\n",
    "utf8",
  );
  console.log(`Recorded ${target.id} (${chunks.length} chunks) -> recordings/${target.id}.json`);
}

mkdirSync(resolve(process.cwd(), "recordings"), { recursive: true });
for (const target of TARGETS) {
  await recordOne(target);
}
