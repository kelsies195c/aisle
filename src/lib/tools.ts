import { lookupAdditive } from "./additives";
import { fetchProductByBarcode, fetchSimilarProducts } from "./off";
import { categoryToAisle, type AddToListInput } from "./shopping-list";

export interface ToolStats {
  similarCalls: number;
  productCalls: number;
  additiveCalls: number;
  addToListCalls: number;
}

/**
 * Creates the OpenUI Query/Mutation toolProvider that runs directly in the browser
 * against Open Food Facts, the bundled additive reference table, and localStorage shopping list (0 model calls).
 */
export function makeAisleToolProvider(
  fetchImpl: typeof fetch = fetch,
  onToolCall?: (toolName: string) => void,
  onAddToList?: (input: AddToListInput) => void,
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
      };
      onAddToList?.(input);
      return {
        ok: true,
        name,
        aisle: categoryToAisle(input.category || "foods"),
      };
    },
  };
}
