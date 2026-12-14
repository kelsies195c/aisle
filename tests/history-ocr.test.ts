import { beforeEach, describe, expect, it } from "vitest";
import { loadHistory, MAX_HISTORY, recordScanHistory, saveHistory } from "../src/lib/history";
import { buildOcrProduct, extractAdditivesFromText } from "../src/lib/ocr";
import type { ProductSummary } from "../src/lib/off";

function makeProduct(i: number): ProductSummary {
  return {
    code: `00000000000${i}`,
    name: `Product ${i}`,
    brand: "Brand",
    quantity: "100 g",
    imageUrl: null,
    nutriscore: "b",
    nova: 2,
    allergens: [],
    traces: [],
    ingredientsText: "Oats, water",
    additives: [],
    categories: [],
    primaryCategory: "foods",
    palmOil: "no",
    vegan: "yes",
    nutriments: {
      energyKcal: 100,
      sugars: 2,
      salt: 0.1,
      saturatedFat: 0.5,
      fat: 1,
      fiber: 3,
      proteins: 4,
    },
  };
}

describe("Scan history & OCR product builder", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("caps history at 20 items and deduplicates re-scans to the top", () => {
    let entries = loadHistory();
    for (let i = 1; i <= 25; i++) {
      entries = recordScanHistory(entries, makeProduct(i), () => 1000 + i);
    }
    expect(entries).toHaveLength(MAX_HISTORY);
    expect(entries[0].code).toBe("0000000000025");

    // Re-scan item 10 -> moves to front, still 20 items
    entries = recordScanHistory(entries, makeProduct(10), () => 2000);
    expect(entries).toHaveLength(MAX_HISTORY);
    expect(entries[0].code).toBe("0000000000010");

    saveHistory(entries);
    expect(loadHistory()).toHaveLength(MAX_HISTORY);
  });

  it("builds OCR ProductSummary and extracts E-numbers from label text", () => {
    expect(extractAdditivesFromText("Contains emulsifier (E471), E 150d, and E-322")).toEqual([
      "E471",
      "E150d",
      "E322",
    ]);

    const p = buildOcrProduct({
      name: "Artisan Spread",
      barcode: "9999999999999",
      ingredientsText: "Sugar, hazelnuts (15%), skimmed milk powder, emulsifier (E322)",
    });
    expect(p.source).toBe("ocr");
    expect(p.code).toBe("9999999999999");
    expect(p.name).toBe("Artisan Spread");
    expect(p.additives).toEqual(["E322"]);
  });
});
