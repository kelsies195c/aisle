import type { CompareRowInput } from "../components/openui/AisleComponents";
import type { NutrientValues, ProductSummary, SimilarProductItem } from "./off";

/* ── Ingredient tokens ─────────────────────────────────────────────────── */

export interface IngredientToken {
  start: number;
  end: number;
  /** Cleaned lower-case label, e.g. "palm oil". */
  label: string;
  /** Normalised E-number when the token carries one, e.g. "E471". */
  additiveCode: string | null;
}

const E_CODE_RE = /\bE\s?-?(\d{3,4}[a-z]?)\b/i;

/** Splits an ingredients text into tappable tokens (one per comma / bracket separated item). */
export function ingredientTokens(text: string): IngredientToken[] {
  const out: IngredientToken[] = [];
  if (!text) return out;
  const sep = /[,;:()[\]]|\.(?=\s|$)/g;
  let from = 0;
  const push = (a: number, b: number) => {
    let start = a;
    let end = b;
    while (start < end && /[\s*_"'-]/.test(text[start])) start++;
    while (end > start && /[\s*_"'.-]/.test(text[end - 1])) end--;
    if (end <= start) return;
    const raw = text.slice(start, end);
    const label = raw
      .replace(/\d+(?:[.,]\d+)?\s*%/g, "")
      .replace(/^(?:and|contains|including|of)\s+/i, "")
      .replace(/[*_]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
    const letters = label.match(/\p{L}/gu) ?? [];
    const code = raw.match(E_CODE_RE);
    if (letters.length < 3 && !code) return;
    out.push({ start, end, label, additiveCode: code ? `E${code[1].toLowerCase()}` : null });
  };
  for (const m of text.matchAll(sep)) {
    push(from, m.index ?? 0);
    from = (m.index ?? 0) + m[0].length;
  }
  push(from, text.length);
  return out;
}

/* ── My goals ──────────────────────────────────────────────────────────── */

export type GoalId = "less_sugar" | "more_protein" | "no_palm_oil" | "vegan" | "high_fibre";

export const GOALS: Array<{ id: GoalId; label: string }> = [
  { id: "less_sugar", label: "Less sugar" },
  { id: "more_protein", label: "More protein" },
  { id: "no_palm_oil", label: "No palm oil" },
  { id: "vegan", label: "Vegan" },
  { id: "high_fibre", label: "High fibre" },
];

const GOALS_KEY = "aisle:goals:v1";

export function loadGoals(): GoalId[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(GOALS_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return GOALS.map((g) => g.id).filter((id) => raw.includes(id));
  } catch {
    return [];
  }
}

export function saveGoals(goals: GoalId[]): void {
  try {
    window.localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
  } catch {
    // Ignore storage errors
  }
}

export function toggleGoal(goals: GoalId[], id: GoalId): GoalId[] {
  const next = goals.includes(id) ? goals.filter((g) => g !== id) : [...goals, id];
  return GOALS.map((g) => g.id).filter((g) => next.includes(g));
}

export interface GoalFacts {
  sugars?: number | null;
  proteins?: number | null;
  fiber?: number | null;
  palmOil: string;
  vegan: string;
}

/** Fibre per 100 g that counts as "a source of fibre" for the high fibre goal. */
export const HIGH_FIBRE_MIN = 3;

function passesGoals(f: GoalFacts, goals: GoalId[]): boolean {
  if (goals.includes("no_palm_oil") && f.palmOil !== "no") return false;
  if (goals.includes("vegan") && f.vegan !== "yes") return false;
  if (goals.includes("high_fibre") && !(typeof f.fiber === "number" && f.fiber >= HIGH_FIBRE_MIN)) return false;
  return true;
}

function compareGoals(a: GoalFacts, b: GoalFacts, goals: GoalId[]): number {
  const asc = (x: number | null | undefined, y: number | null | undefined) =>
    (x ?? Number.POSITIVE_INFINITY) - (y ?? Number.POSITIVE_INFINITY);
  const desc = (x: number | null | undefined, y: number | null | undefined) =>
    (y ?? Number.NEGATIVE_INFINITY) - (x ?? Number.NEGATIVE_INFINITY);
  for (const g of goals) {
    let d = 0;
    if (g === "less_sugar") d = asc(a.sugars, b.sugars);
    else if (g === "more_protein") d = desc(a.proteins, b.proteins);
    else if (g === "high_fibre") d = desc(a.fiber, b.fiber);
    if (Number.isFinite(d) && d !== 0) return d;
  }
  return 0;
}

/** Filters and re-sorts any list by the active goals (stable; no goals returns the input order). */
export function applyGoalsBy<T>(items: T[], goals: GoalId[], facts: (t: T) => GoalFacts): T[] {
  if (goals.length === 0) return items;
  return items
    .map((item, i) => ({ item, i, f: facts(item) }))
    .filter((x) => passesGoals(x.f, goals))
    .sort((a, b) => compareGoals(a.f, b.f, goals) || a.i - b.i)
    .map((x) => x.item);
}

export function applyGoals(items: SimilarProductItem[], goals: GoalId[]): SimilarProductItem[] {
  return applyGoalsBy(items, goals, (p) => p);
}

export function productGoalFacts(p: ProductSummary): GoalFacts {
  return {
    sugars: p.nutriments.sugars,
    proteins: p.nutriments.proteins,
    fiber: p.nutriments.fiber,
    palmOil: p.palmOil,
    vegan: p.vegan,
  };
}

export { compareGoals, passesGoals };

/* ── Portion slider ────────────────────────────────────────────────────── */

export function typicalPortionGrams(
  p: Pick<ProductSummary, "primaryCategory" | "servingGrams"> & { categories?: string[] },
): number {
  const s = p.servingGrams;
  if (typeof s === "number" && s >= 5 && s < 100) return Math.round(s);
  const cat = [p.primaryCategory, ...(p.categories ?? [])].join(" ").toLowerCase();
  if (/spread|chocolate|jam|honey|hazelnut|nutella|butter|paste/.test(cat)) return 15;
  return 30;
}

export function scaleNutrient(per100: number | null | undefined, grams: number): number | null {
  if (typeof per100 !== "number" || !Number.isFinite(per100)) return null;
  return Math.round(((per100 * grams) / 100) * 10) / 10;
}

/** Sugar in teaspoons (4 g each): rounded to the nearest half. */
export function teaspoonsOfSugar(sugarGrams: number | null | undefined): { full: number; half: boolean; value: number } {
  if (typeof sugarGrams !== "number" || !Number.isFinite(sugarGrams) || sugarGrams <= 0) {
    return { full: 0, half: false, value: 0 };
  }
  const halves = Math.round(sugarGrams / 4 / 0.5);
  return { full: Math.floor(halves / 2), half: halves % 2 === 1, value: halves / 2 };
}

/* ── Swipe ─────────────────────────────────────────────────────────────── */

export const SWIPE_THRESHOLD = 80;

export function swipeDecision(dx: number, threshold = SWIPE_THRESHOLD): "got" | "swap" | null {
  if (dx >= threshold) return "got";
  if (dx <= -threshold) return "swap";
  return null;
}

/* ── Local compare ─────────────────────────────────────────────────────── */

export interface ComparableProduct {
  name: string;
  nutriscore: string | null;
  nutriments: Partial<NutrientValues>;
}

const g1 = (n: number | null | undefined) => (typeof n === "number" ? `${n} g` : "—");
const lower = (a?: number | null, b?: number | null): number | undefined =>
  typeof a !== "number" || typeof b !== "number" || a === b ? undefined : a < b ? 0 : 1;
const higher = (a?: number | null, b?: number | null): number | undefined =>
  typeof a !== "number" || typeof b !== "number" || a === b ? undefined : a > b ? 0 : 1;

export function fromSimilarItem(i: SimilarProductItem): ComparableProduct {
  return {
    name: i.name,
    nutriscore: i.nutriscore,
    nutriments: {
      sugars: i.sugars,
      salt: i.salt,
      saturatedFat: i.saturatedFat ?? null,
      fiber: i.fiber ?? null,
      proteins: i.proteins ?? null,
    },
  };
}

/** Deterministic side-by-side rows for two products (no model call). */
export function buildCompareRows(a: ComparableProduct, b: ComparableProduct): { names: string[]; rows: CompareRowInput[] } {
  const ns = (g: string | null) => (g ? g.charCodeAt(0) : null);
  const rows: CompareRowInput[] = [
    { nutrient: "Sugar", values: [g1(a.nutriments.sugars), g1(b.nutriments.sugars)], winner: lower(a.nutriments.sugars, b.nutriments.sugars) },
    { nutrient: "Salt", values: [g1(a.nutriments.salt), g1(b.nutriments.salt)], winner: lower(a.nutriments.salt, b.nutriments.salt) },
    { nutrient: "Saturated fat", values: [g1(a.nutriments.saturatedFat), g1(b.nutriments.saturatedFat)], winner: lower(a.nutriments.saturatedFat, b.nutriments.saturatedFat) },
    { nutrient: "Fibre", values: [g1(a.nutriments.fiber), g1(b.nutriments.fiber)], winner: higher(a.nutriments.fiber, b.nutriments.fiber) },
    { nutrient: "Protein", values: [g1(a.nutriments.proteins), g1(b.nutriments.proteins)], winner: higher(a.nutriments.proteins, b.nutriments.proteins) },
    {
      nutrient: "Nutri-Score",
      values: [(a.nutriscore ?? "—").toUpperCase(), (b.nutriscore ?? "—").toUpperCase()],
      winner: lower(ns(a.nutriscore), ns(b.nutriscore)),
    },
  ];
  return { names: [a.name, b.name], rows };
}
