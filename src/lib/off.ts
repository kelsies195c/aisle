import { createPerson, matchProductAgainstPerson, type DietId, type EuAllergenId } from "./profile";

export interface DemoProductEntry {
  barcode: string;
  label: string;
  categoryLabel: string;
  quantity: string;
  imageUrl: string;
}

export const DEMO_PRODUCTS: DemoProductEntry[] = [
  {
    barcode: "3017620422003",
    label: "Nutella",
    categoryLabel: "Spread",
    quantity: "400 g",
    imageUrl: "https://images.openfoodfacts.org/images/products/301/762/042/2003/front_en.879.200.jpg",
  },
  {
    barcode: "5449000000996",
    label: "Coca-Cola",
    categoryLabel: "Drink",
    quantity: "330 ml",
    imageUrl: "https://images.openfoodfacts.org/images/products/544/900/000/0996/front_en.1129.200.jpg",
  },
  {
    barcode: "5010029229110",
    label: "Weetabix Minis",
    categoryLabel: "Cereal",
    quantity: "500 g",
    imageUrl: "https://images.openfoodfacts.org/images/products/501/002/922/9110/front_en.3.200.jpg",
  },
  {
    barcode: "5410126116953",
    label: "Biscoff Smooth",
    categoryLabel: "Spread",
    quantity: "400 g",
    imageUrl: "https://images.openfoodfacts.org/images/products/541/012/611/6953/front_en.237.200.jpg",
  },
  {
    barcode: "5053990156009",
    label: "Pringles Original",
    categoryLabel: "Snack",
    quantity: "175 g",
    imageUrl: "https://images.openfoodfacts.org/images/products/505/399/015/6009/front_fr.288.200.jpg",
  },
  {
    barcode: "5411188124689",
    label: "Alpro Oat Drink",
    categoryLabel: "Plant milk",
    quantity: "1 l",
    imageUrl: "https://images.openfoodfacts.org/images/products/541/118/812/4689/front_en.486.200.jpg",
  },
];

/** Bundled copy of a demo product photo (public/demo), so the shelf never waits on the network. */
export function localDemoImage(code: string): string | null {
  return DEMO_PRODUCTS.some((d) => d.barcode === code) ? `/demo/${code}.jpg` : null;
}

export interface NutrientValues {
  energyKcal: number | null;
  sugars: number | null;
  salt: number | null;
  saturatedFat: number | null;
  fat: number | null;
  fiber: number | null;
  proteins: number | null;
}

export interface ProductSummary {
  code: string;
  name: string;
  brand: string;
  quantity: string;
  imageUrl: string | null;
  imageFullUrl?: string | null;
  nutriscore: "a" | "b" | "c" | "d" | "e" | null;
  nova: 1 | 2 | 3 | 4 | null;
  allergens: string[];
  traces: string[];
  ingredientsText: string;
  additives: string[];
  categories: string[];
  primaryCategory: string;
  palmOil: "yes" | "no" | "may-be" | "unknown";
  vegan: "yes" | "no" | "may-be" | "unknown";
  nutriments: NutrientValues;
  /** Typical serving in grams, from Open Food Facts serving data when present. */
  servingGrams?: number | null;
  source?: "off" | "ocr";
}

export interface TrimmedProduct {
  code: string;
  name: string;
  brand: string;
  quantity: string;
  nutriscore: string | null;
  nova: number | null;
  allergens: string[];
  traces: string[];
  ingredientsText: string;
  additives: string[];
  primaryCategory: string;
  palmOil: string;
  vegan: string;
  nutrimentsPer100g: NutrientValues;
}

export interface SimilarProductItem {
  code: string;
  name: string;
  brand: string;
  quantity: string;
  imageUrl: string | null;
  primaryCategory?: string;
  nutriscore: string | null;
  nova: number | null;
  sugars: number | null;
  salt: number | null;
  fat?: number | null;
  saturatedFat?: number | null;
  proteins?: number | null;
  fiber?: number | null;
  palmOil: string;
  vegan: string;
}

export type SimilarFilter =
  | "no_palm_oil"
  | "vegan"
  | "nutriscore_ab"
  | "low_sugar"
  | `safe:${string}`
  | `diet:${string}`
  | `avoid:${string}`;
export type SimilarSort = "sugars_asc" | "salt_asc" | "fat_asc" | "satfat_asc" | "nutriscore" | "popularity";

export const OFF_FIELDS = [
  "code",
  "product_name",
  "product_name_en",
  "brands",
  "quantity",
  "image_front_small_url",
  "image_front_url",
  "nutriscore_grade",
  "nova_group",
  "allergens_tags",
  "traces_tags",
  "ingredients_text",
  "ingredients_text_en",
  "additives_tags",
  "categories_tags",
  "ingredients_analysis_tags",
  "nutriments",
  "serving_size",
  "serving_quantity",
].join(",");

const USER_AGENT = "Aisle/0.1 (buildathon demo)";
const OFF_BASE = "https://world.openfoodfacts.org";

function offHeaders(): Record<string, string> | undefined {
  // Browsers forbid setting User-Agent on fetch; we send app_name query param everywhere and User-Agent in Node/CLI.
  if (typeof window === "undefined") {
    return { "User-Agent": USER_AGENT };
  }
  return undefined;
}

function cleanTag(tag: string): string {
  return tag
    .replace(/^[a-z]{2}:/, "")
    .replace(/-/g, " ")
    .trim();
}

function cleanTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    if (typeof t !== "string") continue;
    const cleaned = cleanTag(t);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

function cleanAdditives(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    if (typeof t !== "string") continue;
    const m = t.replace(/^[a-z]{2}:/i, "").toUpperCase();
    const formatted = m.replace(/^E(\d+)([A-Z]*)$/, (_, d, s) => `E${d}${s.toLowerCase()}`);
    if (!seen.has(formatted)) {
      seen.add(formatted);
      out.push(formatted);
    }
  }
  return out;
}

function numOrNull(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return Math.round(v * 100) / 100;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return Math.round(n * 100) / 100;
  }
  return null;
}

/** Strips Open Food Facts trailing "e" / "℮" estimate marks from pack quantities (e.g. "400 g e" -> "400 g"). */
export function cleanQuantity(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .replace(/(\d\s*(?:k?g|mg|m?l|cl|dl|oz|lb)?)\s+e\s*$/i, "$1")
    .replace(/\s*℮\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function parseNutriscore(v: unknown): ProductSummary["nutriscore"] {
  if (typeof v !== "string") return null;
  const g = v.trim().toLowerCase();
  return g === "a" || g === "b" || g === "c" || g === "d" || g === "e" ? g : null;
}

function parseNova(v: unknown): ProductSummary["nova"] {
  const n = Number(v);
  return n === 1 || n === 2 || n === 3 || n === 4 ? n : null;
}

function parseAnalysis(tags: unknown): { palmOil: ProductSummary["palmOil"]; vegan: ProductSummary["vegan"] } {
  const arr = Array.isArray(tags) ? tags.filter((t): t is string => typeof t === "string") : [];
  let palmOil: ProductSummary["palmOil"] = "unknown";
  if (arr.includes("en:palm-oil-free")) palmOil = "no";
  else if (arr.includes("en:palm-oil")) palmOil = "yes";
  else if (arr.includes("en:may-contain-palm-oil") || arr.includes("en:palm-oil-content-unknown")) palmOil = "may-be";

  let vegan: ProductSummary["vegan"] = "unknown";
  if (arr.includes("en:vegan")) vegan = "yes";
  else if (arr.includes("en:non-vegan")) vegan = "no";
  else if (arr.includes("en:maybe-vegan")) vegan = "may-be";

  return { palmOil, vegan };
}

function pickPrimaryCategory(categories: string[]): string {
  const enCats = categories.filter((c) => c.startsWith("en:"));
  const pool = enCats.length ? enCats : categories;
  // Prefer a mid-specific category over overly broad ones or ultra-narrow ones when available.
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
  const specific = pool.filter((c) => !generic.has(c));
  if (specific.length >= 2) return specific[specific.length - 2].replace(/^en:/, "");
  if (specific.length === 1) return specific[0].replace(/^en:/, "");
  if (pool.length) return pool[pool.length - 1].replace(/^en:/, "");
  return "foods";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseServingGrams(quantity: unknown, size: unknown): number | null {
  const q = Number(quantity);
  if (Number.isFinite(q) && q > 0) return q;
  const m = String(size ?? "").match(/(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseOffProduct(raw: any): ProductSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const code = String(raw.code ?? "").trim();
  const name = String(raw.product_name_en || raw.product_name || "").trim();
  if (!code || !name) return null;

  const nutriments = (raw.nutriments && typeof raw.nutriments === "object" ? raw.nutriments : {}) as Record<
    string,
    unknown
  >;
  const categories = Array.isArray(raw.categories_tags)
    ? raw.categories_tags.filter((c: unknown): c is string => typeof c === "string")
    : [];
  const { palmOil, vegan } = parseAnalysis(raw.ingredients_analysis_tags);
  const ingredientsText = String(raw.ingredients_text_en || raw.ingredients_text || "").trim();

  return {
    code,
    name,
    brand: String(raw.brands || "").split(",")[0]?.trim() || "Unknown brand",
    quantity: cleanQuantity(raw.quantity),
    imageUrl:
      typeof raw.image_front_small_url === "string" && raw.image_front_small_url
        ? raw.image_front_small_url
        : typeof raw.image_front_url === "string" && raw.image_front_url
          ? raw.image_front_url
          : null,
    imageFullUrl:
      typeof raw.image_front_url === "string" && raw.image_front_url
        ? raw.image_front_url
        : typeof raw.image_front_small_url === "string" && raw.image_front_small_url
          ? raw.image_front_small_url
          : null,
    nutriscore: parseNutriscore(raw.nutriscore_grade),
    nova: parseNova(raw.nova_group),
    allergens: cleanTags(raw.allergens_tags),
    traces: cleanTags(raw.traces_tags),
    ingredientsText,
    additives: cleanAdditives(raw.additives_tags),
    categories,
    primaryCategory: pickPrimaryCategory(categories),
    palmOil,
    vegan,
    servingGrams: parseServingGrams(raw.serving_quantity, raw.serving_size),
    nutriments: {
      energyKcal: numOrNull(nutriments["energy-kcal_100g"] ?? nutriments["energy-kcal"]),
      sugars: numOrNull(nutriments.sugars_100g ?? nutriments.sugars),
      salt: numOrNull(nutriments.salt_100g ?? nutriments.salt),
      saturatedFat: numOrNull(nutriments["saturated-fat_100g"] ?? nutriments["saturated-fat"]),
      fat: numOrNull(nutriments.fat_100g ?? nutriments.fat),
      fiber: numOrNull(nutriments.fiber_100g ?? nutriments.fiber),
      proteins: numOrNull(nutriments.proteins_100g ?? nutriments.proteins),
    },
  };
}

export function trimProductForModel(product: ProductSummary): TrimmedProduct {
  return {
    code: product.code,
    name: product.name,
    brand: product.brand,
    quantity: product.quantity,
    nutriscore: product.nutriscore,
    nova: product.nova,
    allergens: product.allergens,
    traces: product.traces,
    ingredientsText: product.ingredientsText.slice(0, 1200),
    additives: product.additives,
    primaryCategory: product.primaryCategory,
    palmOil: product.palmOil,
    vegan: product.vegan,
    nutrimentsPer100g: product.nutriments,
  };
}

const productCache = new Map<string, ProductSummary>();
const similarCache = new Map<string, SimilarProductItem[]>();
const categoryCache = new Map<string, ProductSummary[]>();

export function clearOffCache() {
  productCache.clear();
  similarCache.clear();
  categoryCache.clear();
}

export async function fetchProductByBarcode(
  barcode: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ProductSummary | null> {
  const clean = barcode.replace(/\s+/g, "");
  if (!/^\d{6,14}$/.test(clean)) return null;
  const cached = productCache.get(clean);
  if (cached) return cached;

  const url = `${OFF_BASE}/api/v2/product/${encodeURIComponent(clean)}.json?fields=${encodeURIComponent(OFF_FIELDS)}&app_name=${encodeURIComponent(USER_AGENT)}`;
  const res = await fetchImpl(url, { headers: offHeaders() });
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`Open Food Facts returned ${res.status}`);
  }
  const json = (await res.json()) as { status?: number; product?: unknown };
  if (json.status === 0 || !json.product) return null;
  const parsed = parseOffProduct({ code: clean, ...(json.product as Record<string, unknown>) });
  if (parsed) productCache.set(clean, parsed);
  return parsed;
}

export async function searchProductsByName(
  query: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ProductSummary[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `${OFF_BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=8&fields=${encodeURIComponent(OFF_FIELDS)}&app_name=${encodeURIComponent(USER_AGENT)}`;
  const res = await fetchImpl(url, { headers: offHeaders() });
  if (!res.ok) throw new Error(`Open Food Facts search returned ${res.status}`);
  const json = (await res.json()) as { products?: unknown[] };
  return (json.products ?? [])
    .map(parseOffProduct)
    .filter((p): p is ProductSummary => p !== null)
    .slice(0, 8);
}

export function normalizeFilters(raw: unknown): Set<SimilarFilter> {
  const out = new Set<SimilarFilter>();
  const addOne = (s: string) => {
    const v = s.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (v === "no_palm_oil" || v === "palm_oil_free") out.add("no_palm_oil");
    else if (v === "vegan") out.add("vegan");
    else if (v === "nutriscore_ab" || v === "nutriscore_a_b" || v === "ab") out.add("nutriscore_ab");
    else if (v === "low_sugar" || v === "less_sugar") out.add("low_sugar");
    else {
      // Person-safe filters: "safe:nuts+milk" (allergen ids), "diet:vegan", "avoid:palm".
      const m = s.trim().toLowerCase().match(/^(safe|diet|avoid):([a-z0-9_+ -]{1,60})$/);
      if (m) out.add(`${m[1]}:${m[2].trim()}` as SimilarFilter);
    }
  };
  if (Array.isArray(raw)) {
    for (const item of raw) if (typeof item === "string") addOne(item);
  } else if (typeof raw === "string" && raw.trim()) {
    for (const part of raw.split(",")) addOne(part);
  }
  return out;
}

export function filterAndSortSimilar(
  products: ProductSummary[],
  sortBy: SimilarSort,
  filters: Set<SimilarFilter>,
): SimilarProductItem[] {
  const personFilters = [...filters].filter((f) => /^(safe|diet|avoid):/.test(f));
  const filtered = products.filter((p) => {
    if (personFilters.length > 0) {
      const person = createPerson({ id: "filter", name: "filter" });
      for (const f of personFilters) {
        const [kind, rest] = f.split(":");
        const parts = rest.split("+").map((x) => x.trim()).filter(Boolean);
        if (kind === "safe") person.allergies.push(...(parts as EuAllergenId[]));
        else if (kind === "diet") person.diets.push(...(parts as DietId[]));
        else person.avoidWords.push(...parts);
      }
      if (matchProductAgainstPerson(p, person).status === "red") return false;
    }
    if (filters.has("no_palm_oil") && p.palmOil !== "no") return false;
    if (filters.has("vegan") && p.vegan !== "yes") return false;
    if (filters.has("nutriscore_ab") && p.nutriscore !== "a" && p.nutriscore !== "b") return false;
    if (filters.has("low_sugar") && (p.nutriments.sugars == null || p.nutriments.sugars > 5)) return false;
    return true;
  });

  const nsRank = (ns: ProductSummary["nutriscore"]) => (ns ? ns.charCodeAt(0) : 999);
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "sugars_asc") {
      const sa = a.nutriments.sugars ?? Number.POSITIVE_INFINITY;
      const sb = b.nutriments.sugars ?? Number.POSITIVE_INFINITY;
      if (sa !== sb) return sa - sb;
      return nsRank(a.nutriscore) - nsRank(b.nutriscore);
    }
    const column: Record<string, keyof NutrientValues> = {
      salt_asc: "salt",
      fat_asc: "fat",
      satfat_asc: "saturatedFat",
    };
    if (column[sortBy]) {
      const k = column[sortBy];
      const va = a.nutriments[k] ?? Number.POSITIVE_INFINITY;
      const vb = b.nutriments[k] ?? Number.POSITIVE_INFINITY;
      if (va !== vb) return va - vb;
      return nsRank(a.nutriscore) - nsRank(b.nutriscore);
    }
    if (sortBy === "nutriscore") {
      const diff = nsRank(a.nutriscore) - nsRank(b.nutriscore);
      if (diff !== 0) return diff;
      return (a.nutriments.sugars ?? 999) - (b.nutriments.sugars ?? 999);
    }
    return 0;
  });

  return sorted.slice(0, 8).map((p) => ({
    code: p.code,
    name: p.name,
    brand: p.brand,
    quantity: p.quantity,
    imageUrl: p.imageUrl,
    primaryCategory: p.primaryCategory,
    nutriscore: p.nutriscore,
    nova: p.nova,
    sugars: p.nutriments.sugars,
    salt: p.nutriments.salt,
    fat: p.nutriments.fat,
    saturatedFat: p.nutriments.saturatedFat,
    proteins: p.nutriments.proteins,
    fiber: p.nutriments.fiber,
    palmOil: p.palmOil,
    vegan: p.vegan,
  }));
}

export async function fetchSimilarProducts(
  opts: { category: string; sortBy?: string; filters?: unknown },
  fetchImpl: typeof fetch = fetch,
): Promise<{ products: SimilarProductItem[]; category: string; totalFetched: number }> {
  const category = opts.category.replace(/^en:/, "").trim() || "foods";
  const sortBy: SimilarSort =
    opts.sortBy === "nutriscore" ||
    opts.sortBy === "popularity" ||
    opts.sortBy === "salt_asc" ||
    opts.sortBy === "fat_asc" ||
    opts.sortBy === "satfat_asc"
      ? opts.sortBy
      : "sugars_asc";
  const filters = normalizeFilters(opts.filters);
  const filterKey = [...filters].sort().join(",");
  const cacheKey = `${category}::${sortBy}::${filterKey}`;
  const cached = similarCache.get(cacheKey);
  if (cached) return { products: cached, category, totalFetched: cached.length };

  const apiSort = sortBy === "nutriscore" ? "nutriscore_score" : "unique_scans_n";
  const v2Url = `${OFF_BASE}/api/v2/search?categories_tags_en=${encodeURIComponent(category)}&fields=${encodeURIComponent(OFF_FIELDS)}&sort_by=${apiSort}&page_size=24&app_name=${encodeURIComponent(USER_AGENT)}`;

  let rawProducts: unknown[] = [];
  let res = await fetchImpl(v2Url, { headers: offHeaders() });
  if (!res.ok) {
    // Open Food Facts v2 search occasionally returns 503; fall back to cgi/search.pl.
    const cgiUrl = `${OFF_BASE}/cgi/search.pl?action=process&tagtype_0=categories&tag_contains_0=contains&tag_0=${encodeURIComponent(category)}&sort_by=${apiSort}&page_size=24&json=1&fields=${encodeURIComponent(OFF_FIELDS)}&app_name=${encodeURIComponent(USER_AGENT)}`;
    res = await fetchImpl(cgiUrl, { headers: offHeaders() });
  }
  if (!res.ok) throw new Error(`Open Food Facts search returned ${res.status}`);
  const data = (await res.json()) as { products?: unknown[] };
  rawProducts = data.products ?? [];

  const parsed = rawProducts
    .map(parseOffProduct)
    .filter((p): p is ProductSummary => p !== null);
  const result = filterAndSortSimilar(parsed, sortBy, filters);
  similarCache.set(cacheKey, result);
  return { products: result, category, totalFetched: parsed.length };
}

/** Fetches full ProductSummary candidates in the same category for zero-model-call swap ranking. */
export async function fetchCategoryProducts(
  categoryInput: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ProductSummary[]> {
  const category = categoryInput.replace(/^en:/, "").trim() || "foods";
  const cached = categoryCache.get(category);
  if (cached) return cached;

  const v2Url = `${OFF_BASE}/api/v2/search?categories_tags_en=${encodeURIComponent(category)}&fields=${encodeURIComponent(OFF_FIELDS)}&sort_by=nutriscore_score&page_size=24&app_name=${encodeURIComponent(USER_AGENT)}`;
  let res = await fetchImpl(v2Url, { headers: offHeaders() });
  if (!res.ok) {
    const cgiUrl = `${OFF_BASE}/cgi/search.pl?action=process&tagtype_0=categories&tag_contains_0=contains&tag_0=${encodeURIComponent(category)}&sort_by=nutriscore_score&page_size=24&json=1&fields=${encodeURIComponent(OFF_FIELDS)}&app_name=${encodeURIComponent(USER_AGENT)}`;
    res = await fetchImpl(cgiUrl, { headers: offHeaders() });
  }
  if (!res.ok) throw new Error(`Open Food Facts search returned ${res.status}`);
  const data = (await res.json()) as { products?: unknown[] };
  const parsed = (data.products ?? [])
    .map(parseOffProduct)
    .filter((p): p is ProductSummary => p !== null);
  categoryCache.set(category, parsed);
  return parsed;
}
