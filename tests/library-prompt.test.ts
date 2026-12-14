import { createParser } from "@openuidev/react-lang";
import { describe, expect, it } from "vitest";
import specJson from "../src/generated/spec.json";
import { library } from "../src/lib/library";
import { buildAisleSystemPrompt } from "../src/lib/prompt";
import { RECORDINGS } from "../src/lib/recordings";

describe("Aisle OpenUI library, prompt, and recordings", () => {
  it("keeps src/generated/spec.json in sync with library.toSpec()", () => {
    expect(Object.keys(specJson.components).sort()).toEqual(Object.keys(library.components).sort());
    expect(specJson.root).toBe("Stack");
  });

  it("includes all required custom and standard components", () => {
    const names = Object.keys(library.components);
    for (const req of [
      "Verdict",
      "IngredientText",
      "NutrientCompare",
      "CompareRow",
      "BasketTable",
      "BasketRow",
      "PeopleMatrix",
      "ProductList",
      "FilterChips",
      "AdditiveCard",
      "PricePer100g",
      "MealPlan",
      "MealDish",
      "IngredientList",
      "IngredientItem",
      "CookSteps",
      "CookStep",
      "SwapIdea",
      "Stack",
      "Card",
      "Text",
      "Tag",
      "Button",
    ]) {
      expect(names).toContain(req);
    }
  });

  it("generates the system prompt from the library with the reliability tail", () => {
    const prompt = buildAisleSystemPrompt();
    expect(prompt).toContain("Verdict(");
    expect(prompt).toContain("IngredientText(");
    expect(prompt).toContain("NutrientCompare(");
    expect(prompt).toContain("BasketTable(");
    expect(prompt).toContain("PeopleMatrix(");
    expect(prompt).toContain("FilterChips(");
    expect(prompt).toContain("ProductList(");
    expect(prompt).toContain("AdditiveCard(");
    expect(prompt).toContain("PricePer100g(");
    expect(prompt).toContain("MealPlan(");
    expect(prompt).toContain("IngredientList(");
    expect(prompt).toContain("CookSteps(");
    expect(prompt).toContain("SwapIdea(");
    expect(prompt).toContain("Check the pack; labels change.");
    expect(prompt).toContain("no for/in loops or list comprehensions; repeat with @Each");
    expect(prompt).toContain("Never give medical, clinical, or personal health advice");
  });

  it("has at least 16 valid OpenUI Lang recordings that parse cleanly", () => {
    expect(RECORDINGS.length).toBeGreaterThanOrEqual(16);
    const parser = createParser(library.toJSONSchema(), "Stack");
    for (const rec of RECORDINGS) {
      expect(rec.chunks.length).toBeGreaterThan(0);
      const program = rec.chunks.map((c) => c.chunk).join("");
      const parsed = parser.parse(program);
      expect(parsed.root, `${rec.id} failed to parse root`).not.toBeNull();
      expect(parsed.meta.unresolved, `${rec.id} has unresolved refs`).toEqual([]);
      expect(parsed.meta.errors, `${rec.id} has parser errors`).toEqual([]);
    }
  });
});
