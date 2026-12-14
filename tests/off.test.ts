import { beforeEach, describe, expect, it, vi } from "vitest";
import { lookupAdditive, normalizeAdditiveCode } from "../src/lib/additives";
import {
  cleanQuantity,
  clearOffCache,
  DEMO_PRODUCTS,
  fetchProductByBarcode,
  fetchSimilarProducts,
  filterAndSortSimilar,
  parseOffProduct,
  trimProductForModel,
} from "../src/lib/off";
import { makeAisleToolProvider } from "../src/lib/tools";
import productsFixture from "./fixtures/off-products.json";
import searchFixture from "./fixtures/off-search-spreads.json";

describe("Open Food Facts client & demo fixtures (no network)", () => {
  beforeEach(() => {
    clearOffCache();
  });

  it("parses all 6 demo product fixtures completely", () => {
    expect(DEMO_PRODUCTS).toHaveLength(6);
    for (const demo of DEMO_PRODUCTS) {
      const rawEnvelope = (productsFixture as Record<string, { code: string; product: Record<string, unknown> }>)[
        demo.barcode
      ];
      expect(rawEnvelope).toBeDefined();
      const parsed = parseOffProduct({ code: demo.barcode, ...rawEnvelope.product });
      expect(parsed).not.toBeNull();
      expect(parsed!.code).toBe(demo.barcode);
      expect(parsed!.name.length).toBeGreaterThan(1);
      expect(parsed!.brand.length).toBeGreaterThan(0);
      expect(parsed!.nutriscore).toMatch(/^[a-e]$/);
      expect(parsed!.nova).toBeGreaterThanOrEqual(1);
      expect(parsed!.ingredientsText.length).toBeGreaterThan(5);
      expect(parsed!.imageUrl).toBeTruthy();

      const trimmed = trimProductForModel(parsed!);
      expect(JSON.stringify(trimmed).length).toBeLessThan(4000);
    }
  });

  it("fetches product by barcode via mocked fetch with descriptive app_name param", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      expect(url).toContain("3017620422003.json");
      expect(url).toContain("Aisle%2F0.1");
      return new Response(JSON.stringify((productsFixture as Record<string, unknown>)["3017620422003"]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const p = await fetchProductByBarcode("3017620422003", mockFetch as unknown as typeof fetch);
    expect(p).not.toBeNull();
    expect(p!.name).toBe("Nutella");
    expect(p!.quantity).toBe("400 g");
    expect(p!.allergens).toContain("nuts");
    expect(p!.nutriments.sugars).toBe(56.3);

    // Second call uses in-memory cache
    const p2 = await fetchProductByBarcode("3017620422003", mockFetch as unknown as typeof fetch);
    expect(p2?.code).toBe("3017620422003");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("filters and sorts similar products to at most 8 items", () => {
    const parsed = (searchFixture.products as unknown[])
      .map(parseOffProduct)
      .filter((x): x is NonNullable<typeof x> => x !== null);
    expect(parsed.length).toBeGreaterThan(0);

    const sorted = filterAndSortSimilar(parsed, "sugars_asc", new Set());
    expect(sorted.length).toBeLessThanOrEqual(8);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1].sugars ?? Infinity;
      const curr = sorted[i].sugars ?? Infinity;
      expect(prev).toBeLessThanOrEqual(curr);
    }

    const noPalm = filterAndSortSimilar(parsed, "sugars_asc", new Set(["no_palm_oil"]));
    for (const item of noPalm) {
      expect(item.palmOil).toBe("no");
    }
  });

  it("falls back to cgi/search.pl when OFF v2 search returns 503", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/v2/search")) {
        return new Response("Unavailable", { status: 503 });
      }
      expect(url).toContain("/cgi/search.pl");
      return new Response(JSON.stringify(searchFixture), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const result = await fetchSimilarProducts(
      { category: "sweet-spreads", sortBy: "sugars_asc", filters: "no_palm_oil" },
      mockFetch as unknown as typeof fetch,
    );
    expect(result.products.length).toBeLessThanOrEqual(8);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("resolves common additives and normalizes E-numbers via toolProvider", async () => {
    expect(normalizeAdditiveCode("en:e471")).toBe("E471");
    expect(lookupAdditive("471").name).toContain("Mono- and diglycerides");

    const tools = makeAisleToolProvider(vi.fn() as unknown as typeof fetch);
    const e471 = await tools.additive({ code: "en:e471" });
    expect(e471.code).toBe("E471");
    expect(e471.function.toLowerCase()).toContain("emulsifier");
  });

  it("strips Open Food Facts trailing 'e' / '℮' estimate marks without mangling words", () => {
    expect(cleanQuantity("400 g e")).toBe("400 g");
    expect(cleanQuantity("400g e")).toBe("400g");
    expect(cleanQuantity("500 ml ℮")).toBe("500 ml");
    expect(cleanQuantity("1 l e")).toBe("1 l");
    expect(cleanQuantity("1 litre")).toBe("1 litre");
    expect(cleanQuantity("Vitamin E")).toBe("Vitamin E");
  });
});
