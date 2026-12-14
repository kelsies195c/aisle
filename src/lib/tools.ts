import { lookupAdditive } from "./additives";
import { fetchProductByBarcode, fetchSimilarProducts } from "./off";
import { buildCompareRows } from "./touch";
import { categoryToAisle, type AddToListInput } from "./shopping-list";

export interface ToolStats {
  similarCalls: number;
  productCalls: number;
  additiveCalls: number;
  addToListCalls: number;
  addMissingToListCalls: number;
}

/**
 * Creates the OpenUI Query/Mutation toolProvider that runs directly in the browser
 * against Open Food Facts, the bundled additive reference table, and localStorage shopping list (0 model calls).
 */
export function makeAisleToolProvider(
  fetchImpl: typeof fetch = fetch,
  onToolCall?: (toolName: string) => void,
  onAddToList?: (input: AddToListInput) => void,
  onAddMissingToList?: (dishName: string, items: AddToListInput[]) => number,
) {
  return {
    product: async (args: Record<string, unknown>) => {
      onToolCall?.("product");
      const barcode = String(args.barcode ?? "").trim();
      const product = await fetchProductByBarcode(barcode, fetchImpl);
      return { product };
    },
    similar: async (args: Record<string, unknown>) => {
      onToolCall?.("similar");
      const category = String(args.category ?? "foods").trim();
      const sortBy = typeof args.sortBy === "string" ? args.sortBy : "sugars_asc";
      const filters = args.filters ?? "";
      return fetchSimilarProducts({ category, sortBy, filters }, fetchImpl);
    },
    /** Local side-by-side of two barcodes (0 model calls): returns names and CompareRow-shaped rows. */
    compare: async (args: Record<string, unknown>) => {
      onToolCall?.("compare");
      const raw = Array.isArray(args.codes) ? args.codes.map(String) : String(args.codes ?? "").split(",");
      const codes = raw.map((c) => c.trim()).filter(Boolean).slice(0, 2);
      if (codes.length < 2) return { names: [], rows: [] };
      const [a, b] = await Promise.all(codes.map((c) => fetchProductByBarcode(c, fetchImpl)));
      if (!a || !b) return { names: [], rows: [] };
      return buildCompareRows(a, b);
    },
    additive: async (args: Record<string, unknown>) => {
      onToolCall?.("additive");
      const code = String(args.code ?? "").trim();
      return lookupAdditive(code);
    },
    addToList: async (args: Record<string, unknown>) => {
      onToolCall?.("addToList");
      const name = String(args.name ?? "").trim();
      if (!name) return { ok: false, error: "name is required" };
      const input: AddToListInput = {
        code: typeof args.code === "string" ? args.code : undefined,
        name,
        brand: typeof args.brand === "string" ? args.brand : undefined,
        quantity: typeof args.quantity === "string" ? args.quantity : undefined,
        category: typeof args.category === "string" ? args.category : undefined,
        aisle: typeof args.aisle === "string" ? args.aisle : undefined,
        dishName: typeof args.dish === "string" ? args.dish : undefined,
      };
      onAddToList?.(input);
      return {
        ok: true,
        name,
        aisle: input.aisle || categoryToAisle(input.category || "foods"),
      };
    },
    addMissingToList: async (args: Record<string, unknown>) => {
      onToolCall?.("addMissingToList");
      const dish = String(args.dish ?? "Meal").trim() || "Meal";
      const rawItems = Array.isArray(args.items) ? args.items : [];
      const inputs: AddToListInput[] = rawItems
        .map((it): AddToListInput | null => {
          if (typeof it === "string") {
            const clean = it.trim();
            return clean ? { name: clean, dishName: dish } : null;
          }
          if (it && typeof it === "object") {
            const obj = it as Record<string, unknown>;
            const name = String(obj.name ?? "").trim();
            if (!name) return null;
            const qty = obj.quantity != null ? String(obj.quantity) : "";
            const unit = typeof obj.unit === "string" ? obj.unit : "";
            const combinedQty = [qty, unit].filter(Boolean).join(" ").trim();
            return {
              name,
              quantity: combinedQty || undefined,
              aisle: typeof obj.aisle === "string" ? obj.aisle : undefined,
              category: typeof obj.category === "string" ? obj.category : undefined,
              dishName: dish,
            };
          }
          return null;
        })
        .filter((x): x is AddToListInput => Boolean(x));

      if (onAddMissingToList) {
        const addedCount = onAddMissingToList(dish, inputs);
        return { ok: true, dish, addedCount };
      }
      for (const item of inputs) {
        onAddToList?.(item);
      }
      return { ok: true, dish, addedCount: inputs.length };
    },
  };
}
