import { pickSceneForStep, type CookSceneId } from "../components/cook/scenes";
import type { HistoryEntry } from "./history";
import type { ProductSummary } from "./off";
import { matchProductAgainstPerson, normalizeForMatch, type HouseholdProfile } from "./profile";
import type { ShoppingListItem } from "./shopping-list";

export interface MealEaterStatus {
  name: string;
  ok: boolean;
  reason?: string;
}

export interface MealIngredient {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  aisle: string;
  category?: string;
  ticked?: boolean;
  swappedFrom?: string;
  swappedTo?: string;
}

export interface MealSwapRecord {
  id: string;
  fromName: string;
  toName: string;
  ratio?: string;
  updatedStepIndices: number[];
  at: number;
}

export interface CookStepItem {
  instruction: string;
  durationSeconds?: number;
  durationLabel?: string;
  scene?: CookSceneId;
  sceneSource?: "model" | "fallback";
}

export interface MealDish {
  name: string;
  time: string;
  servings: number;
  summary?: string;
  eaters: MealEaterStatus[];
  ingredients: MealIngredient[];
  steps?: CookStepItem[];
  swaps?: MealSwapRecord[];
}

export interface ActiveMealPlan {
  title: string;
  dishes: MealDish[];
  updatedAt: number;
}

export interface ActiveCookTimer {
  id: string;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
}

const MEAL_STORAGE_KEY = "aisle:active-meal:v1";

/** Scales an ingredient quantity cleanly from baseServings to targetServings. */
export function scaleIngredientQuantity(
  quantity: number,
  baseServings: number,
  targetServings: number,
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  const base = Number.isFinite(baseServings) && baseServings > 0 ? baseServings : 1;
  const target = Number.isFinite(targetServings) && targetServings > 0 ? targetServings : base;
  const scaled = (quantity * target) / base;
  if (scaled >= 10) return Math.round(scaled);
  return Math.round(scaled * 100) / 100;
}

export function formatScaledQuantity(quantity: number, unit: string): string {
  if (!Number.isFinite(quantity) || quantity <= 0) return unit.trim();
  const formatted = Number.isInteger(quantity)
    ? String(quantity)
    : Number(quantity.toFixed(2)).toString();
  return unit.trim() ? `${formatted} ${unit.trim()}` : formatted;
}

/** Extracts duration in seconds from step text when explicit duration is missing. */
export function parseDurationSeconds(text: string): { seconds: number; label: string } | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|hr|minutes?|mins?|min|seconds?|secs?|sec)\b/i);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = m[2].toLowerCase();
  if (unit.startsWith("h")) {
    return { seconds: Math.round(val * 3600), label: `${val} hr` };
  }
  if (unit.startsWith("m")) {
    return { seconds: Math.round(val * 60), label: `${val} min` };
  }
  return { seconds: Math.round(val), label: `${val} sec` };
}

export function formatTimerClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

const STOP_WORDS = new Set([
  "fresh",
  "chopped",
  "diced",
  "sliced",
  "minced",
  "crushed",
  "ground",
  "organic",
  "extra",
  "virgin",
  "canned",
  "tinned",
  "dried",
  "raw",
  "cooked",
  "large",
  "small",
  "medium",
  "whole",
  "unsweetened",
  "plain",
  "natural",
  "smooth",
  "original",
  "drink",
  "and",
  "with",
  "or",
  "of",
  "the",
  "a",
  "to",
  "for",
]);

function tokenizeIngredient(raw: string): string[] {
  return normalizeForMatch(raw)
    .split(/[^a-z0-9]+/)
    .map((t) => {
      if (t.length > 4 && t.endsWith("es")) return t.slice(0, -2);
      if (t.length > 3 && t.endsWith("s")) return t.slice(0, -1);
      return t;
    })
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

const CATEGORY_ALIASES: Array<{ ingredient: RegExp; categoryOrName: RegExp }> = [
  { ingredient: /\b(oat\s*(?:milk|drink)|plant\s*(?:milk|drink)|milk\s*alternative)\b/i, categoryOrName: /\b(plant[\s-]*based[\s-]*milks?|oat[\s-]*drink|alpro)\b/i },
  { ingredient: /\b(soy\s*(?:milk|drink)|soya\s*(?:milk|drink))\b/i, categoryOrName: /\b(plant[\s-]*based[\s-]*milks?|soy[\s-]*drink|soya[\s-]*drink)\b/i },
  { ingredient: /\b(almond\s*(?:milk|drink))\b/i, categoryOrName: /\b(plant[\s-]*based[\s-]*milks?|almond[\s-]*drink)\b/i },
  { ingredient: /\b(chocolate\s*spread|hazelnut\s*spread|spread)\b/i, categoryOrName: /\b(spreads?|nutella|biscoff|peanut[\s-]*butter)\b/i },
  { ingredient: /\b(cereal|oat|oats|wheat\s*biscuit)\b/i, categoryOrName: /\b(cereal|breakfast|weetabix|granola|muesli)\b/i },
  { ingredient: /\b(tomato|tomatoes)\b/i, categoryOrName: /\b(tomato|tomatoes|passata)\b/i },
  { ingredient: /\b(pasta|spaghetti|penne|fusilli)\b/i, categoryOrName: /\b(pasta|spaghetti|penne|noodles)\b/i },
  { ingredient: /\b(chickpea|chickpeas|lentil|beans)\b/i, categoryOrName: /\b(chickpea|legume|pulses|lentil|beans)\b/i },
  { ingredient: /\b(soda|cola|sparkling)\b/i, categoryOrName: /\b(cola|soda|soft[\s-]*drinks?)\b/i },
  { ingredient: /\b(chips?|crisps?|potato\s*crisps?)\b/i, categoryOrName: /\b(crisps?|chips?|pringles|salty[\s-]*snacks?)\b/i },
];

/**
 * Fuzzy-matches a recipe ingredient against a grocery product on name or category.
 */
export function fuzzyMatchIngredient(
  ingredientName: string,
  ingredientCategory: string | undefined,
  product: Pick<ProductSummary, "name" | "brand" | "primaryCategory" | "categories">,
): boolean {
  const ingClean = normalizeForMatch(ingredientName).trim();
  if (!ingClean) return false;

  const prodText = normalizeForMatch(
    [product.name, product.brand, product.primaryCategory, ...(product.categories ?? [])].join(" "),
  );
  const prodName = normalizeForMatch(product.name);

  if (prodName.includes(ingClean) || ingClean.includes(prodName)) {
    return true;
  }

  for (const alias of CATEGORY_ALIASES) {
    if (alias.ingredient.test(ingClean) && alias.categoryOrName.test(prodText)) {
      return true;
    }
  }

  const ingTokens = tokenizeIngredient(ingredientName);
  const catTokens = tokenizeIngredient(ingredientCategory ?? "");
  const prodTokens = new Set(tokenizeIngredient(`${product.name} ${product.primaryCategory}`));

  if (ingTokens.length > 0) {
    const overlap = ingTokens.filter((t) => prodTokens.has(t));
    if (overlap.length > 0 && (overlap.length >= ingTokens.length || overlap.some((t) => t.length >= 4))) {
      return true;
    }
  }

  if (catTokens.length > 0) {
    const catOverlap = catTokens.filter((t) => prodTokens.has(t));
    if (catOverlap.length > 0) return true;
  }

  return false;
}

/**
 * Returns true if the ingredient is already covered by recent scans or the shopping list.
 */
export function isIngredientHaveIt(
  ingredientName: string,
  ingredientCategory: string | undefined,
  history: HistoryEntry[],
  shoppingList: ShoppingListItem[],
): boolean {
  const inHistory = history.some((entry) =>
    fuzzyMatchIngredient(ingredientName, ingredientCategory, entry.product),
  );
  if (inHistory) return true;

  const ingTokens = tokenizeIngredient(ingredientName);
  const normIng = normalizeForMatch(ingredientName);
  return shoppingList.some((item) => {
    if (item.product && fuzzyMatchIngredient(ingredientName, ingredientCategory, item.product)) {
      return true;
    }
    const normItem = normalizeForMatch(item.name);
    if (normItem === normIng || normItem.includes(normIng) || normIng.includes(normItem)) {
      return true;
    }
    if (ingTokens.length > 0) {
      const itemTokens = new Set(tokenizeIngredient(item.name));
      return ingTokens.every((t) => itemTokens.has(t));
    }
    return false;
  });
}

export function parseEaterToken(raw: string): MealEaterStatus {
  const s = raw.trim();
  const colonIdx = s.indexOf(":");
  if (colonIdx > 0) {
    const name = s.slice(0, colonIdx).trim();
    const rest = s.slice(colonIdx + 1).trim();
    const lower = rest.toLowerCase();
    const isFail =
      lower.startsWith("✗") ||
      lower.startsWith("x") ||
      lower.startsWith("no") ||
      lower.includes("contains") ||
      lower.includes("fail") ||
      lower.includes("allerg") ||
      lower.includes("avoid") ||
      lower.includes("not ");
    return {
      name,
      ok: !isFail,
      ...(rest && !/^(ok|✓|yes|clear)$/i.test(rest) ? { reason: rest } : {}),
    };
  }
  const isFail = s.includes("✗") || /\b(no|fail)\b/i.test(s);
  const name = s.replace(/[✓✗]/g, "").trim() || "Guest";
  return { name, ok: !isFail };
}

export interface MealScanWarning {
  dishName: string;
  personName: string;
  headline: string;
}

/** Returns configured household members who eat the given dish (or all people if eaters list is unset). */
export function getDishEaters(
  dish: Pick<MealDish, "eaters"> | null | undefined,
  profile: HouseholdProfile,
): HouseholdProfile["people"] {
  const eaterNames = (dish?.eaters ?? []).filter((e) => e.ok).map((e) => normalizeForMatch(e.name));
  if (eaterNames.length === 0) return profile.people;
  const matched = profile.people.filter((p) => {
    const pNorm = normalizeForMatch(p.name);
    const displayNorm = pNorm === "me" ? "you" : pNorm;
    return eaterNames.some(
      (en) =>
        en === pNorm ||
        en === displayNorm ||
        pNorm.includes(en) ||
        en.includes(pNorm) ||
        displayNorm.includes(en) ||
        en.includes(displayNorm),
    );
  });
  return matched.length > 0 ? matched : profile.people;
}

/**
 * When a product is scanned in Store mode:
 * - Ticks matching recipe ingredients across active dishes
 * - Checks if the product fails any person who will eat that dish (ok === true)
 */
export function tickMealAndCheckEaters(
  activeMeal: ActiveMealPlan | null,
  product: ProductSummary,
  profile: HouseholdProfile,
): {
  updatedMeal: ActiveMealPlan | null;
  tickedIngredients: Array<{ dishName: string; ingredientName: string }>;
  warnings: MealScanWarning[];
} {
  if (!activeMeal || activeMeal.dishes.length === 0) {
    return { updatedMeal: activeMeal, tickedIngredients: [], warnings: [] };
  }

  const tickedIngredients: Array<{ dishName: string; ingredientName: string }> = [];
  const warnings: MealScanWarning[] = [];
  let changed = false;

  const nextDishes = activeMeal.dishes.map((dish) => {
    let dishMatched = false;
    const nextIngredients = dish.ingredients.map((ing) => {
      if (fuzzyMatchIngredient(ing.name, ing.category ?? ing.aisle, product)) {
        dishMatched = true;
        tickedIngredients.push({ dishName: dish.name, ingredientName: ing.name });
        if (!ing.ticked) {
          changed = true;
          return { ...ing, ticked: true };
        }
      }
      return ing;
    });

    if (dishMatched) {
      const candidatePeople = getDishEaters(dish, profile);

      for (const person of candidatePeople) {
        const res = matchProductAgainstPerson(product, person);
        if (res.status === "red") {
          warnings.push({
            dishName: dish.name,
            personName: person.name,
            headline: res.headline,
          });
        }
      }
    }

    return { ...dish, ingredients: nextIngredients };
  });

  return {
    updatedMeal: changed ? { ...activeMeal, dishes: nextDishes, updatedAt: Date.now() } : activeMeal,
    tickedIngredients,
    warnings,
  };
}

/** Splits step instruction text so inline ingredient quantities (e.g. `400 g`, `2 tbsp`) stand out. */
export function splitStepQuantities(text: string): Array<{ text: string; isQty: boolean }> {
  const re = /(\b\d+(?:[./]\d+)?\s*(?:kg|g|mg|ml|l|tbsp|tsp|cups?|cloves?|cans?|slices?|pieces?|min|mins|minutes?|sec|secs|seconds?|°C|°F)\b)/gi;
  const parts: Array<{ text: string; isQty: boolean }> = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    if (idx > last) {
      parts.push({ text: text.slice(last, idx), isQty: false });
    }
    parts.push({ text: m[0], isQty: true });
    last = idx + m[0].length;
  }
  if (last < text.length) {
    parts.push({ text: text.slice(last), isQty: false });
  }
  return parts.length ? parts : [{ text, isQty: false }];
}

function splitPositionalArgs(argStr: string): string[] {
  const args: string[] = [];
  let current = "";
  let inQuote = false;
  let escape = false;
  for (let i = 0; i < argStr.length; i += 1) {
    const ch = argStr[i];
    if (escape) {
      current += ch;
      escape = false;
      continue;
    }
    if (ch === "\\" && inQuote) {
      current += ch;
      escape = true;
      continue;
    }
    if (ch === '"') {
      inQuote = !inQuote;
      current += ch;
      continue;
    }
    if (ch === "," && !inQuote) {
      args.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim().length > 0) {
    args.push(current.trim());
  }
  return args;
}

function unquoteOpenUiString(token: string | undefined): string | undefined {
  if (!token || token === "null" || token === "undefined") return undefined;
  const trimmed = token.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return undefined;
}

export function normalizeCookStepInput(input: {
  instruction: string;
  durationSeconds?: number | null;
  durationLabel?: string | null;
  scene?: string | null;
}): CookStepItem {
  const instruction = input.instruction.trim();
  const parsedDur = parseDurationSeconds(instruction);
  const durationSeconds =
    typeof input.durationSeconds === "number" && input.durationSeconds > 0
      ? input.durationSeconds
      : parsedDur?.seconds;
  const rawLabel = typeof input.durationLabel === "string" ? input.durationLabel.trim() : "";
  const durationLabel = rawLabel || parsedDur?.label;
  const resolved = pickSceneForStep(instruction, input.scene);
  return {
    instruction,
    durationSeconds,
    durationLabel,
    scene: resolved.scene,
    sceneSource: resolved.source,
  };
}

/** Parses `CookStep(...)` statements from an OpenUI Lang program string. */
export function parseCookStepsFromProgram(program: string): CookStepItem[] {
  const steps: CookStepItem[] = [];
  for (const line of program.split(/\r?\n/)) {
    const m = line.match(/CookStep\s*\((.+)\)\s*$/);
    if (!m) continue;
    const args = splitPositionalArgs(m[1]);
    const instruction = unquoteOpenUiString(args[0]);
    if (!instruction) continue;
    const numRaw = args[1]?.trim();
    const durationSeconds = numRaw && /^\d+$/.test(numRaw) ? Number(numRaw) : undefined;
    const durationLabel = unquoteOpenUiString(args[2]);
    const sceneArg = unquoteOpenUiString(args[3]);
    steps.push(
      normalizeCookStepInput({
        instruction,
        durationSeconds,
        durationLabel,
        scene: sceneArg,
      }),
    );
  }
  return steps;
}

/** Serializes CookMode steps into a canonical OpenUI Lang CookSteps program for edit-mode updates. */
export function serializeCookStepsProgram(
  dishName: string,
  servings: number,
  steps: CookStepItem[],
): string {
  const stepLines: string[] = [];
  const refs: string[] = [];
  steps.forEach((step, idx) => {
    const id = `s${idx + 1}`;
    refs.push(id);
    const durSec = typeof step.durationSeconds === "number" && step.durationSeconds > 0 ? String(Math.round(step.durationSeconds)) : "null";
    const durLbl = step.durationLabel ? JSON.stringify(step.durationLabel) : "null";
    const scene = step.scene ? JSON.stringify(step.scene) : "null";
    stepLines.push(`${id} = CookStep(${JSON.stringify(step.instruction)}, ${durSec}, ${durLbl}, ${scene})`);
  });
  return [
    "root = Stack([cook])",
    ...stepLines,
    `cook = CookSteps(${JSON.stringify(dishName)}, ${Math.max(1, Math.round(servings || 4))}, [${refs.join(", ")}])`,
  ].join("\n");
}

export function loadActiveMeal(): ActiveMealPlan | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(MEAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveMealPlan;
    if (!parsed || !Array.isArray(parsed.dishes)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveMeal(plan: ActiveMealPlan | null): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (!plan) {
      window.localStorage.removeItem(MEAL_STORAGE_KEY);
    } else {
      window.localStorage.setItem(MEAL_STORAGE_KEY, JSON.stringify(plan));
    }
  } catch {
    // Ignore storage errors
  }
}
