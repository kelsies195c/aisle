import { describe, expect, it } from "vitest";
import { filterAndSortSimilar, normalizeFilters, type ProductSummary, type SimilarProductItem } from "../src/lib/off";
import { allergenAnswer, ingredientAnswer, nutrientAnswer, personAnswer } from "../src/lib/instant";
import { createPerson } from "../src/lib/profile";
import {
  applyGoals,
  buildCompareRows,
  ingredientTokens,
  scaleNutrient,
  swipeDecision,
  teaspoonsOfSugar,
  toggleGoal,
  typicalPortionGrams,
} from "../src/lib/touch";

const item = (over: Partial<SimilarProductItem>): SimilarProductItem => ({
  code: "1",
  name: "P",
  brand: "B",
  quantity: "",
  imageUrl: null,
  nutriscore: "c",
  nova: 4,
  sugars: 10,
  salt: 0.1,
  proteins: 5,
  fiber: 2,
  palmOil: "no",
  vegan: "yes",
  ...over,
});

function product(over: Partial<ProductSummary> = {}): ProductSummary {
  return {
    code: "100",
    name: "Hazel Spread",
    brand: "B",
    quantity: "400 g",
    imageUrl: null,
    nutriscore: "e",
    nova: 4,
    allergens: ["nuts"],
    traces: [],
    ingredientsText: "Sugar, palm oil, hazelnuts 13%, emulsifier (E471), vanillin.",
    additives: ["E471"],
    categories: [],
    primaryCategory: "hazelnut-spreads",
    palmOil: "yes",
    vegan: "no",
    nutriments: { energyKcal: 540, sugars: 56.3, salt: 0.1, saturatedFat: 10, fat: 30, fiber: 3, proteins: 6 },
    ...over,
  };
}

describe("portion and teaspoons", () => {
  it("uses the OFF serving when present, else 15 g for spreads and 30 g otherwise", () => {
    expect(typicalPortionGrams({ primaryCategory: "x", servingGrams: 25 })).toBe(25);
    expect(typicalPortionGrams({ primaryCategory: "hazelnut-spreads", servingGrams: null })).toBe(15);
    expect(typicalPortionGrams({ primaryCategory: "breakfast-cereals" })).toBe(30);
    expect(typicalPortionGrams({ primaryCategory: "hazelnut-spreads", servingGrams: 250 })).toBe(15);
  });
  it("rescales per 100 g values", () => {
    expect(scaleNutrient(56.3, 15)).toBe(8.4);
    expect(scaleNutrient(null, 15)).toBeNull();
  });
  it("converts sugar to teaspoons of 4 g, rounded to halves", () => {
    expect(teaspoonsOfSugar(8)).toEqual({ full: 2, half: false, value: 2 });
    expect(teaspoonsOfSugar(10)).toEqual({ full: 2, half: true, value: 2.5 });
    expect(teaspoonsOfSugar(0)).toEqual({ full: 0, half: false, value: 0 });
  });
});

describe("goals", () => {
  const list = [
    item({ code: "a", sugars: 20, proteins: 3 }),
    item({ code: "b", sugars: 5, proteins: 9, palmOil: "yes" }),
    item({ code: "c", sugars: 8, proteins: 12, vegan: "no" }),
  ];
  it("keeps the order with no goals", () => {
    expect(applyGoals(list, []).map((x) => x.code)).toEqual(["a", "b", "c"]);
  });
  it("sorts by less sugar", () => {
    expect(applyGoals(list, ["less_sugar"]).map((x) => x.code)).toEqual(["b", "c", "a"]);
  });
  it("filters hard goals and sorts soft goals", () => {
    expect(applyGoals(list, ["no_palm_oil", "more_protein"]).map((x) => x.code)).toEqual(["c", "a"]);
    expect(applyGoals(list, ["vegan"]).map((x) => x.code)).toEqual(["a", "b"]);
    expect(applyGoals(list, ["high_fibre"]).length).toBe(0);
  });
  it("toggles in a stable order", () => {
    expect(toggleGoal(["vegan"], "less_sugar")).toEqual(["less_sugar", "vegan"]);
    expect(toggleGoal(["vegan"], "vegan")).toEqual([]);
  });
});

describe("ingredient tokens", () => {
  const text = "Sugar, palm oil, hazelnuts 13%, emulsifier (E471), vanillin.";
  const tokens = ingredientTokens(text);
  it("maps each item to a tappable token", () => {
    expect(tokens.map((t) => t.label)).toEqual(["sugar", "palm oil", "hazelnuts", "emulsifier", "e471", "vanillin"]);
    expect(text.slice(tokens[1].start, tokens[1].end)).toBe("palm oil");
  });
  it("marks additives with their code", () => {
    expect(tokens.find((t) => t.label === "e471")?.additiveCode).toBe("E471");
    expect(tokens[0].additiveCode).toBeNull();
  });
});

describe("swipe", () => {
  it("decides only past the threshold", () => {
    expect(swipeDecision(79)).toBeNull();
    expect(swipeDecision(80)).toBe("got");
    expect(swipeDecision(-80)).toBe("swap");
    expect(swipeDecision(-20)).toBeNull();
  });
});

describe("local compare", () => {
  it("builds winners per row without a model", () => {
    const a = { name: "A", nutriscore: "e", nutriments: { sugars: 50, salt: 0.1, saturatedFat: 9, fiber: 1, proteins: 6 } };
    const b = { name: "B", nutriscore: "b", nutriments: { sugars: 20, salt: 0.1, saturatedFat: 4, fiber: 5, proteins: 5 } };
    const { names, rows } = buildCompareRows(a, b);
    expect(names).toEqual(["A", "B"]);
    const by = Object.fromEntries(rows.map((r) => [r.nutrient, r.winner]));
    expect(by.Sugar).toBe(1);
    expect(by.Salt).toBeUndefined();
    expect(by.Fibre).toBe(1);
    expect(by.Protein).toBe(0);
    expect(by["Nutri-Score"]).toBe(1);
  });
});

describe("instant answers", () => {
  const profile = { people: [createPerson({ id: "ada", name: "Ada", allergies: ["nuts"] }), createPerson({ id: "ben", name: "Ben" })] };
  it("pill answer queries the same category sorted by that nutrient", () => {
    const a = nutrientAnswer("sugars", product());
    expect(a.program).toContain('sortBy: "sugars_asc"');
    expect(a.program).toContain("hazelnut-spreads");
    expect(nutrientAnswer("salt", product()).program).toContain("salt_asc");
  });
  it("person view says why not and asks for safe alternatives", () => {
    const a = personAnswer(profile.people[0], product());
    expect(a.program).toContain('Verdict("contains"');
    expect(a.program).toContain("safe:nuts");
  });
  it("allergen answer lists who is affected", () => {
    const a = allergenAnswer("hazelnuts", product(), profile);
    expect(a.program).toContain("Ada avoids hazelnuts");
  });
  it("ingredient answer opens an AdditiveCard for E-numbers", () => {
    const tk = ingredientTokens(product().ingredientsText).find((t) => t.additiveCode)!;
    expect(ingredientAnswer(tk, product(), profile).program).toContain("AdditiveCard(");
  });
});

describe("person-safe similar filters", () => {
  it("drops products that fail the person", () => {
    const safe = product({ code: "s", allergens: [], ingredientsText: "oats, water" });
    const unsafe = product({ code: "u" });
    const filters = normalizeFilters("safe:nuts");
    expect([...filters]).toEqual(["safe:nuts"]);
    const out = filterAndSortSimilar([unsafe, safe], "nutriscore", filters);
    expect(out.map((p) => p.code)).toEqual(["s"]);
  });
});
