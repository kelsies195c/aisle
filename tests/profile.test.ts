import { beforeEach, describe, expect, it } from "vitest";
import {
  EMPTY_PROFILE,
  loadProfile,
  matchProductAgainstProfile,
  normalizeForMatch,
  saveProfile,
  trimProfileForModel,
  type HouseholdProfile,
} from "../src/lib/profile";

function baseProduct(overrides: Partial<Parameters<typeof matchProductAgainstProfile>[0]> = {}) {
  return {
    allergens: [],
    traces: [],
    ingredientsText: "Water, rice, sea salt",
    additives: [],
    palmOil: "no" as const,
    vegan: "yes" as const,
    ...overrides,
  };
}

describe("Household profile matcher", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns unconfigured status when profile has no rules", () => {
    const res = matchProductAgainstProfile(baseProduct(), EMPTY_PROFILE);
    expect(res.configured).toBe(false);
    expect(res.status).toBe("none");
  });

  it("matches EU allergen synonyms in ingredients and allergens (red)", () => {
    const profile: HouseholdProfile = {
      ...EMPTY_PROFILE,
      allergies: ["nuts", "milk"],
    };
    const res = matchProductAgainstProfile(
      baseProduct({
        allergens: ["nuts", "milk"],
        ingredientsText: "Sugar, palm oil, HAZELNUTS (13%), skimmed MILK powder (8.7%), whey",
      }),
      profile,
    );
    expect(res.status).toBe("red");
    expect(res.allergenMatches.length).toBeGreaterThan(0);
    expect(res.ingredientMatches.length).toBeGreaterThan(0);
    expect(res.note.toLowerCase()).toContain("check the pack");
  });

  it("handles case and accents/ligatures (blé, œuf, crème, noisette, sésame)", () => {
    expect(normalizeForMatch("Farine de BLÉ, Œufs, Crème, Noisettes, Sésame")).toBe(
      "farine de ble, oeufs, creme, noisettes, sesame",
    );

    const profile: HouseholdProfile = {
      ...EMPTY_PROFILE,
      allergies: ["gluten", "eggs", "sesame"],
    };
    const res = matchProductAgainstProfile(
      baseProduct({
        ingredientsText: "Farine de BLÉ, ŒUFS frais, graines de SÉSAME",
      }),
      profile,
    );
    expect(res.status).toBe("red");
    expect(res.matchedLabels).toEqual(["Gluten cereals", "Eggs", "Sesame"]);
  });

  it("distinguishes declared allergens/ingredients (red) from traces / may-contain (amber)", () => {
    const profile: HouseholdProfile = {
      ...EMPTY_PROFILE,
      allergies: ["nuts"],
    };

    const viaTracesTag = matchProductAgainstProfile(
      baseProduct({
        traces: ["nuts", "hazelnuts"],
        ingredientsText: "Oats, water, sunflower oil, sea salt",
      }),
      profile,
    );
    expect(viaTracesTag.status).toBe("amber");
    expect(viaTracesTag.traceMatches.length).toBeGreaterThan(0);
    expect(viaTracesTag.allergenMatches).toEqual([]);
    expect(viaTracesTag.ingredientMatches).toEqual([]);

    const viaInlineMayContain = matchProductAgainstProfile(
      baseProduct({
        ingredientsText: "Oats, water, sunflower oil. May contain traces of almonds and hazelnuts.",
      }),
      profile,
    );
    expect(viaInlineMayContain.status).toBe("amber");
    expect(viaInlineMayContain.traceMatches).toContain("hazelnuts");
  });

  it("does not false-positive coconut, nutmeg, or peanut as tree nuts", () => {
    const profile: HouseholdProfile = {
      ...EMPTY_PROFILE,
      allergies: ["nuts"],
    };
    const res = matchProductAgainstProfile(
      baseProduct({
        ingredientsText: "Coconut milk, nutmeg, butternut squash, roasted peanuts",
      }),
      profile,
    );
    expect(res.status).toBe("green");
  });

  it("checks diet rules and avoid-list words (including palm oil & E-numbers)", () => {
    const profile: HouseholdProfile = {
      names: "Maya",
      allergies: [],
      diets: ["vegan", "halal", "gluten_free"],
      avoidWords: ["palm oil", "E150d"],
    };

    const redRes = matchProductAgainstProfile(
      baseProduct({
        vegan: "no",
        palmOil: "yes",
        additives: ["E150d"],
        ingredientsText: "Sugar, wheat flour, pork gelatin, milk powder",
      }),
      profile,
    );
    expect(redRes.status).toBe("red");
    expect(redRes.matchedLabels).toContain("Vegan");
    expect(redRes.matchedLabels).toContain("Halal");
    expect(redRes.matchedLabels).toContain("Gluten-free");
    expect(redRes.matchedLabels).toContain("palm oil");
    expect(redRes.matchedLabels).toContain("E150d");

    const greenRes = matchProductAgainstProfile(
      baseProduct({
        vegan: "yes",
        palmOil: "no",
        ingredientsText: "Water, organic rice (14%), cold-pressed sunflower oil, sea salt",
      }),
      profile,
    );
    expect(greenRes.status).toBe("green");
    expect(greenRes.headline).toContain("Maya");
  });

  it("persists to localStorage and trims compactly for the model", () => {
    const profile: HouseholdProfile = {
      names: "Family",
      allergies: ["peanuts", "nuts"],
      diets: ["no_pork"],
      avoidWords: ["aspartame"],
    };
    saveProfile(profile);
    expect(loadProfile()).toEqual(profile);

    const trimmed = trimProfileForModel(profile);
    expect(trimmed).toEqual({
      names: "Family",
      allergies: ["Peanuts", "Tree nuts"],
      diets: ["No pork"],
      avoidWords: ["aspartame"],
    });
  });
});
