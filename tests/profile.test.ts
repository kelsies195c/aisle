import { beforeEach, describe, expect, it } from "vitest";
import {
  clearGuests,
  createGuestPerson,
  createPerson,
  EMPTY_PROFILE,
  loadProfile,
  matchProductAgainstPeople,
  matchProductAgainstProfile,
  migrateProfile,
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

function singleProfile(
  overrides: Partial<ReturnType<typeof createPerson>> = {},
): HouseholdProfile {
  return {
    people: [createPerson({ id: "me", name: "Me", ...overrides })],
  };
}

describe("Household profile matcher (multi-person + migration)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns unconfigured status when profile has no rules", () => {
    const res = matchProductAgainstProfile(baseProduct(), EMPTY_PROFILE);
    expect(res.configured).toBe(false);
    expect(res.status).toBe("none");
    expect(res.personResults).toEqual([]);
  });

  it("migrates legacy single profile to 'Me' in localStorage", () => {
    window.localStorage.setItem(
      "aisle:profile:v1",
      JSON.stringify({
        names: "",
        allergies: ["nuts"],
        diets: ["vegan"],
        avoidWords: ["palm oil"],
      }),
    );

    const migrated = loadProfile();
    expect(migrated.people).toHaveLength(1);
    expect(migrated.people[0].name).toBe("Me");
    expect(migrated.people[0].allergies).toEqual(["nuts"]);
    expect(migrated.people[0].diets).toEqual(["vegan"]);
    expect(migrated.people[0].avoidWords).toEqual(["palm oil"]);

    const namedMigrated = migrateProfile({ names: "Maya", allergies: ["milk"], diets: [], avoidWords: [] });
    expect(namedMigrated.people[0].name).toBe("Maya");
  });

  it("matches EU allergen synonyms in ingredients and allergens (red)", () => {
    const profile = singleProfile({ allergies: ["nuts", "milk"] });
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

    const profile = singleProfile({ allergies: ["gluten", "eggs", "sesame"] });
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
    const profile = singleProfile({ allergies: ["nuts"] });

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
    const profile = singleProfile({ allergies: ["nuts"] });
    const res = matchProductAgainstProfile(
      baseProduct({
        ingredientsText: "Coconut milk, nutmeg, butternut squash, roasted peanuts",
      }),
      profile,
    );
    expect(res.status).toBe("green");
  });

  it("checks diet rules and avoid-list words (including palm oil & E-numbers)", () => {
    const profile = singleProfile({
      name: "Maya",
      diets: ["vegan", "halal", "gluten_free"],
      avoidWords: ["palm oil", "E150d"],
    });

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

  it("matches across several people independently and supports temporary guests", () => {
    const me = createPerson({ id: "me", name: "Me", allergies: ["nuts"], diets: [] });
    const maya = createPerson({ id: "maya", name: "Maya", allergies: ["gluten"], diets: ["vegan"] });
    const guest = createGuestPerson("peanuts", "Sam");

    const oatDrink = baseProduct({
      allergens: ["gluten"],
      traces: ["nuts"],
      ingredientsText: "Water, OATS (10%), sunflower oil. May contain traces of nuts.",
      vegan: "yes",
    });

    const res = matchProductAgainstPeople(oatDrink, [me, maya, guest]);
    expect(res.status).toBe("red");
    expect(res.headline).toContain("Not OK for Maya");
    expect(res.personResults).toHaveLength(3);
    expect(res.personResults[0].match.status).toBe("amber"); // Me: traces of nuts
    expect(res.personResults[1].match.status).toBe("red"); // Maya: gluten/oats
    expect(res.personResults[2].match.status).toBe("green"); // Sam: peanuts ok

    const cleared = clearGuests({ people: [me, maya, guest] });
    expect(cleared.people.map((p) => p.name)).toEqual(["Me", "Maya"]);
  });

  it("persists to localStorage and trims people compactly for the model", () => {
    const profile: HouseholdProfile = {
      people: [
        createPerson({
          id: "me",
          name: "Me",
          allergies: ["peanuts", "nuts"],
          diets: ["no_pork"],
          avoidWords: ["aspartame"],
        }),
        createGuestPerson("milk", "Saturday guest"),
      ],
    };
    saveProfile(profile);
    expect(loadProfile()).toEqual(profile);

    const trimmed = trimProfileForModel(profile);
    expect(trimmed).toEqual({
      people: [
        {
          name: "You",
          allergies: ["Peanuts", "Tree nuts"],
          diets: ["No pork"],
          avoidWords: ["aspartame"],
        },
        {
          name: "Saturday guest",
          allergies: ["Milk"],
          diets: [],
          avoidWords: [],
          isGuest: true,
        },
      ],
    });
  });
});
