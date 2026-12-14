import { cleanQuantity, type ProductSummary } from "./off";

export interface ShoppingListItem {
  id: string;
  code: string;
  name: string;
  brand: string;
  quantity: string;
  category: string;
  aisle: string;
  checked: boolean;
  addedAt: number;
  dishName?: string;
  product?: ProductSummary;
}

export interface AddToListInput {
  code?: string;
  name: string;
  brand?: string;
  quantity?: string;
  category?: string;
  aisle?: string;
  dishName?: string;
  product?: ProductSummary;
}

const STORAGE_KEY = "aisle:shopping-list:v1";

const AISLE_RULES: Array<{ test: RegExp; aisle: string }> = [
  { test: /(spread|chocolate|hazelnut|jam|honey|peanut-butter)/i, aisle: "Spreads & Jams" },
  { test: /(cereal|breakfast|oat|muesli|granola)/i, aisle: "Breakfast & Cereals" },
  { test: /(soda|cola|beverage|drink|juice|water|tea|coffee)/i, aisle: "Drinks" },
  { test: /(plant-based-milk|milk|dairy|yogurt|cheese|butter)/i, aisle: "Dairy & Plant Milks" },
  { test: /(chip|crisp|snack|biscuit|cookie|cracker|candy|sweet)/i, aisle: "Snacks & Crisps" },
  { test: /(bread|bakery|pasta|rice|flour|sauce|oil|condiment)/i, aisle: "Pantry & Bakery" },
  { test: /(fruit|vegetable|produce|salad)/i, aisle: "Produce" },
  { test: /(frozen|ice-cream)/i, aisle: "Frozen" },
];

export function categoryToAisle(category: string): string {
  const clean = category.replace(/^en:/i, "").trim();
  if (!clean || clean === "foods") return "General Groceries";
  for (const rule of AISLE_RULES) {
    if (rule.test.test(clean)) return rule.aisle;
  }
  const readable = clean.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return readable || "General Groceries";
}

function makeItemId(input: AddToListInput): string {
  const code = (input.code ?? "").trim();
  if (code) return code;
  return `name:${input.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

export function addToShoppingList(
  items: ShoppingListItem[],
  input: AddToListInput,
  now: () => number = Date.now,
): ShoppingListItem[] {
  const name = input.name.trim();
  if (!name) return items;

  const id = makeItemId(input);
  const category = (input.category || input.product?.primaryCategory || "foods").trim();
  const aisle = input.aisle?.trim() || categoryToAisle(category);
  const existingIdx = items.findIndex((item) => item.id === id);

  const nextItem: ShoppingListItem = {
    id,
    code: (input.code ?? "").trim() || id,
    name,
    brand: (input.brand ?? input.product?.brand ?? "").trim(),
    quantity: cleanQuantity(input.quantity ?? input.product?.quantity ?? ""),
    category,
    aisle,
    checked: false,
    addedAt: now(),
    ...(input.dishName?.trim() ? { dishName: input.dishName.trim() } : {}),
    product: input.product,
  };

  if (existingIdx >= 0) {
    const existing = items[existingIdx];
    const updated: ShoppingListItem = {
      ...existing,
      ...nextItem,
      product: nextItem.product ?? existing.product,
      checked: false,
    };
    return [updated, ...items.filter((_, idx) => idx !== existingIdx)];
  }

  return [nextItem, ...items];
}

export function toggleShoppingItem(items: ShoppingListItem[], id: string): ShoppingListItem[] {
  return items.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item));
}

export function removeShoppingItem(items: ShoppingListItem[], id: string): ShoppingListItem[] {
  return items.filter((item) => item.id !== id);
}

export function clearCheckedItems(items: ShoppingListItem[]): ShoppingListItem[] {
  return items.filter((item) => !item.checked);
}

/** Ticks off a matching unchecked shopping list item when scanned in Store mode (exact code/name or fuzzy ingredient match). */
export function tickOffShoppingItemByCode(
  items: ShoppingListItem[],
  product: Pick<ProductSummary, "code" | "name"> & Partial<Pick<ProductSummary, "brand" | "primaryCategory" | "categories">>,
  fuzzyMatch?: (itemName: string, itemCategory: string | undefined, product: Pick<ProductSummary, "name" | "brand" | "primaryCategory" | "categories">) => boolean,
): { items: ShoppingListItem[]; tickedOff: boolean; itemId?: string; dishName?: string } {
  const code = product.code.trim();
  const normName = product.name.trim().toLowerCase();
  let target = items.find(
    (item) =>
      !item.checked &&
      ((code && (item.code === code || item.id === code)) ||
        (normName && item.name.trim().toLowerCase() === normName)),
  );
  if (!target && fuzzyMatch) {
    const matchableProd = {
      name: product.name,
      brand: product.brand ?? "",
      primaryCategory: product.primaryCategory ?? "",
      categories: product.categories ?? [],
    };
    target = items.find(
      (item) => !item.checked && fuzzyMatch(item.name, item.category, matchableProd),
    );
  }
  if (!target) {
    return { items, tickedOff: false };
  }
  return {
    items: items.map((item) => (item.id === target.id ? { ...item, checked: true } : item)),
    tickedOff: true,
    itemId: target.id,
    dishName: target.dishName,
  };
}

/** Replaces an existing shopping list item with a better swap candidate in place. */
export function replaceShoppingItem(
  items: ShoppingListItem[],
  targetCodeOrId: string,
  replacement: ProductSummary,
  now: () => number = Date.now,
): ShoppingListItem[] {
  const idx = items.findIndex((item) => item.id === targetCodeOrId || item.code === targetCodeOrId);
  if (idx === -1) return items;
  const nextId = replacement.code.trim() || makeItemId({ name: replacement.name });
  const category = (replacement.primaryCategory || "foods").trim();
  const nextItem: ShoppingListItem = {
    id: nextId,
    code: replacement.code,
    name: replacement.name,
    brand: replacement.brand,
    quantity: cleanQuantity(replacement.quantity),
    category,
    aisle: categoryToAisle(category),
    checked: false,
    addedAt: now(),
    product: replacement,
  };
  const out: ShoppingListItem[] = [];
  for (let i = 0; i < items.length; i++) {
    if (i === idx) {
      out.push(nextItem);
    } else if (items[i].id !== nextId && items[i].code !== replacement.code) {
      out.push(items[i]);
    }
  }
  return out;
}

export function groupShoppingListByAisle(
  items: ShoppingListItem[],
): Array<{ aisle: string; items: ShoppingListItem[] }> {
  const groups = new Map<string, ShoppingListItem[]>();
  for (const item of items) {
    const aisle = item.aisle || categoryToAisle(item.category);
    const bucket = groups.get(aisle);
    if (bucket) bucket.push(item);
    else groups.set(aisle, [item]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([aisle, groupItems]) => ({
      aisle,
      items: [...groupItems].sort((a, b) => Number(a.checked) - Number(b.checked)),
    }));
}

export function exportShoppingListText(items: ShoppingListItem[]): string {
  if (items.length === 0) return "Aisle Shopping List (empty)";
  const groups = groupShoppingListByAisle(items);
  const lines: string[] = ["Aisle Shopping List", ""];
  for (const group of groups) {
    lines.push(`${group.aisle}:`);
    for (const item of group.items) {
      const box = item.checked ? "[x]" : "[ ]";
      const meta = [item.brand, item.quantity].filter(Boolean).join(", ");
      lines.push(`${box} ${item.name}${meta ? ` (${meta})` : ""}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

export function loadShoppingList(): ShoppingListItem[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ShoppingListItem =>
        Boolean(item && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string"),
    );
  } catch {
    return [];
  }
}

export function saveShoppingList(items: ShoppingListItem[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}
