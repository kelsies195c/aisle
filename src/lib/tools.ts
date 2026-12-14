import { lookupAdditive } from "./additives";
import { fetchProductByBarcode, fetchSimilarProducts } from "./off";

export interface ToolStats {
  similarCalls: number;
  productCalls: number;
  additiveCalls: number;
}

/**
 * Creates the OpenUI Query toolProvider that runs directly in the browser
 * against Open Food Facts and the bundled additive reference table (0 model calls).
 */
export function makeAisleToolProvider(
  fetchImpl: typeof fetch = fetch,
  onToolCall?: (toolName: string) => void,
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
  };
}
