import { describe, expect, it } from "vitest";
import { parseOffProduct, type ProductSummary } from "../src/lib/off";
import { createPerson, EMPTY_PROFILE, type HouseholdProfile } from "../src/lib/profile";
import { pickBestSwapCandidate, rankSwapCandidates } from "../src/lib/swap";
import productsFixture from "./fixtures/off-products.json";
import searchFixture from "./fixtures/off-search-spreads.json";

const nutella = parseOffProduct({
  code: "3017620422003",
  ...(productsFixture["3017620422003" as keyof typeof productsFixture] as { product: Record<string, unknown> }).product,
})!;

function makeCandidate(overrides: Partial<ProductSummary> & { code: string; name: string }): ProductSummary {
  return {
    brand: "Test",
    quantity: "400 g",
    imageUrl: null,
    nutriscore: "c",
    nova: 3,
    allergens: [],
    traces: [],
    ingredientsText: "Oats, water, sunflower oil",
    additives: [],
    categories: ["en:spreads"],
    primaryCategory: "spreads",
    palmOil: "no",
    vegan: "yes",
    nutriments: {
      energyKcal: 200,
      sugars: 10,
      salt: 0.1,
      saturatedFat: 1,
      fat: 5,
      fiber: 3,
      proteins: 5,
    },
    ...overrides,
  };
}

describe("One-tap swap ranking", () => {
  it("ranks by Nutri-Score, then sugar, then NOVA, and excludes household failures", () => {
    const candidates = [
      makeCandidate({
        code: "1",
        name: "B higher sugar",
        nutriscore: "b",
        nova: 1,
        nutriments: { energyKcal: 200, sugars: 12, salt: 0.1, saturatedFat: 1, fat: 5, fiber: 3, proteins: 5 },
      }),
      makeCandidate({
        code: "2",
        name: "B lower sugar NOVA 4",
        nutriscore: "b",
        nova: 4,
        nutriments: { energyKcal: 200, sugars: 4, salt: 0.1, saturatedFat: 1, fat: 5, fiber: 3, proteins: 5 },
      }),
      makeCandidate({
        code: "3",
        name: "B lower sugar NOVA 1",
        nutriscore: "b",
        nova: 1,
        nutriments: { energyKcal: 200, sugars: 4, salt: 0.1, saturatedFat: 1, fat: 5, fiber: 3, proteins: 5 },
      }),
      makeCandidate({
        code: "4",
        name: "A with hazelnut allergen",
        nutriscore: "a",
        nova: 1,
        allergens: ["nuts"],
        ingredientsText: "Hazelnuts, cocoa",
        nutriments: { energyKcal: 200, sugars: 1, salt: 0.1, saturatedFat: 1, fat: 5, fiber: 3, proteins: 5 },
      }),
    ];

    const nutAllergyProfile: HouseholdProfile = {
      people: [createPerson({ id: "me", name: "Me", allergies: ["nuts"] })],
    };

    const ranked = rankSwapCandidates(nutella, candidates, nutAllergyProfile);
    // "4" (Nutri-Score A) fails nuts check -> excluded; "3" wins tie over "2" on NOVA 1 < NOVA 4
    expect(ranked.map((c) => c.code)).toEqual(["3", "2", "1"]);
    expect(pickBestSwapCandidate(nutella, candidates, nutAllergyProfile)?.code).toBe("3");
  });

  it("picks Pure peanut butter for Nutella in spreads search fixture when tree-nut allergic, and skips it when peanut allergic", () => {
    const parsed = (searchFixture.products as unknown[])
      .map(parseOffProduct)
      .filter((p): p is ProductSummary => p !== null);

    const treeNutProfile: HouseholdProfile = {
      people: [createPerson({ id: "me", name: "Me", allergies: ["nuts"] })],
    };
    const bestForTreeNut = pickBestSwapCandidate(nutella, parsed, treeNutProfile);
    expect(bestForTreeNut?.code).toBe("3760020507350"); // Pure peanut butter (Nutri-Score B, sugar 5.1, NOVA 1)

    const peanutProfile: HouseholdProfile = {
      people: [createPerson({ id: "me", name: "Me", allergies: ["peanuts"] })],
    };
    const rankedForPeanut = rankSwapCandidates(nutella, parsed, peanutProfile);
    expect(rankedForPeanut.some((p) => p.code === "3760020507350")).toBe(false);

    // Without profile, Pure peanut butter still ranks first
    expect(pickBestSwapCandidate(nutella, parsed, EMPTY_PROFILE)?.code).toBe("3760020507350");
  });
});
