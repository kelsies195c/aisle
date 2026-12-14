import { describe, expect, it } from "vitest";
import { novaLine, trafficLevel, trafficLights } from "../src/lib/glance";
import { countStatements, splitAnswerParts } from "../src/lib/program-parts";

describe("traffic-light thresholds (UK FSA, per 100 g)", () => {
  it.each([
    ["fat", 3, "low"],
    ["fat", 3.1, "medium"],
    ["fat", 17.5, "medium"],
    ["fat", 17.6, "high"],
    ["saturatedFat", 1.5, "low"],
    ["saturatedFat", 5, "medium"],
    ["saturatedFat", 5.1, "high"],
    ["sugars", 5, "low"],
    ["sugars", 22.5, "medium"],
    ["sugars", 22.6, "high"],
    ["salt", 0.3, "low"],
    ["salt", 1.5, "medium"],
    ["salt", 1.6, "high"],
  ] as const)("%s at %s g is %s", (key, value, level) => {
    expect(trafficLevel(key, value)).toBe(level);
  });

  it("maps nutrients and leaves missing values unrated", () => {
    const lights = trafficLights({
      energyKcal: 540,
      sugars: 56.3,
      salt: 0.1,
      saturatedFat: 10.6,
      fat: null,
      fiber: null,
      proteins: null,
    });
    expect(lights.map((l) => l.level)).toEqual([null, "high", "high", "low"]);
  });

  it("explains NOVA 4", () => {
    expect(novaLine(4)).toBe("Group 4 means ultra-processed.");
  });
});

const VERDICT_WITH_ALTS = [
  `root = Stack([verdict, ingredients, altCard])`,
  `verdict = Verdict("contains", "CONTAINS HAZELNUT", ["a, b", "c"], "note")`,
  `ingredients = IngredientText("sugar, hazelnuts", ["hazelnuts"])`,
  `$selected = ""`,
  `q = Query("similar", {category: "x", filters: $selected}, {products: []})`,
  `altHeading = Text("Browse", "lead")`,
  `filters = FilterChips(["low_sugar"], $selected)`,
  `list = ProductList(q)`,
  `altCard = Card([altHeading, filters, list])`,
].join("\n");

describe("splitAnswerParts (no nested colour blocks)", () => {
  it("lifts a Card out of the verdict into its own sibling part", () => {
    const parts = splitAnswerParts(VERDICT_WITH_ALTS);
    expect(parts).toHaveLength(2);
    expect(parts[0]).toContain("root = Stack([verdict, ingredients])");
    expect(parts[0]).not.toContain("Card(");
    expect(parts[0]).not.toContain("Query(");
    expect(parts[1]).toContain("root = Stack([altCard])");
    expect(parts[1]).toContain("$selected");
    expect(parts[1]).toContain("Query(");
    expect(parts[1]).not.toContain("Verdict(");
  });

  it("leaves answers without a Card as one part", () => {
    const prog = `root = Stack([verdict, table])\nverdict = Verdict("info", "X", ["y"])\ntable = NutrientCompare(["A"], [])`;
    expect(splitAnswerParts(prog)).toEqual([prog]);
  });

  it("is safe on partial streams", () => {
    expect(splitAnswerParts("root = Stack")).toEqual(["root = Stack"]);
    expect(splitAnswerParts("")).toEqual([""]);
    const partial = VERDICT_WITH_ALTS.split("\n").slice(0, 4).join("\n");
    expect(splitAnswerParts(partial)).toHaveLength(1);
  });

  it("counts statements", () => {
    expect(countStatements(VERDICT_WITH_ALTS)).toBe(9);
  });
});
