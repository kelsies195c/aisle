import { act, fireEvent, render, screen } from "@testing-library/react";
import { Renderer, createParser } from "@openuidev/react-lang";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CookModeScreen } from "../src/components/CookModeScreen";
import { AisleRuntimeProvider, type AisleRuntimeValue } from "../src/lib/aisle-context";
import type { HistoryEntry } from "../src/lib/history";
import { library } from "../src/lib/library";
import { getDishEaters, serializeCookStepsProgram, type CookStepItem, type MealIngredient } from "../src/lib/meal";
import type { ProductSummary } from "../src/lib/off";
import type { HouseholdProfile } from "../src/lib/profile";
import type { ShoppingListItem } from "../src/lib/shopping-list";
import {
  SUBSTITUTES_TABLE,
  applyDeterministicStepSwap,
  applyEditModePatch,
  checkSubstituteHousehold,
  checkSubstituteInKitchen,
  formatSwapBannerText,
  lookupSubstitutes,
  prepareSubstituteOptions,
  splitStepIngredients,
} from "../src/lib/substitutes";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const ADA_AND_CAN: HouseholdProfile = {
  people: [
    { id: "ada", name: "Ada", allergies: ["nuts"], diets: [], avoidWords: [] },
    { id: "can", name: "Can", allergies: [], diets: ["vegan"], avoidWords: [] },
  ],
};

const ALPRO_OAT: ProductSummary = {
  code: "5411188124689",
  name: "Alpro Oat Drink",
  brand: "Alpro",
  quantity: "1 L",
  imageUrl: null,
  nutriscore: "a",
  nova: 3,
  allergens: [],
  traces: [],
  ingredientsText: "Water, oats (10%), sunflower oil, sea salt.",
  additives: [],
  categories: ["en:plant-based-milks"],
  primaryCategory: "plant-based-milks",
  palmOil: "no",
  vegan: "yes",
  nutriments: {
    energyKcal: 42,
    sugars: 3.3,
    salt: 0.1,
    saturatedFat: 0.2,
    fat: 1.5,
    fiber: 0.8,
    proteins: 0.3,
  },
};

describe("Phase 12: Ingredient substitutes table & helpers", () => {
  it("contains ~40 common ingredients with 2-3 substitutes, ratios, diet tags, and notes", () => {
    expect(SUBSTITUTES_TABLE.length).toBeGreaterThanOrEqual(40);
    for (const entry of SUBSTITUTES_TABLE) {
      expect(entry.substitutes.length).toBeGreaterThanOrEqual(2);
      expect(entry.substitutes.length).toBeLessThanOrEqual(3);
      for (const sub of entry.substitutes) {
        expect(sub.name.length).toBeGreaterThan(0);
        expect(sub.ratio.length).toBeGreaterThan(0);
        expect(sub.note.length).toBeGreaterThan(0);
        expect(Array.isArray(sub.tags)).toBe(true);
      }
    }

    const cream = lookupSubstitutes("heavy cream");
    expect(cream).not.toBeNull();
    expect(cream!.entry.key).toBe("cream");
    expect(cream!.substitutes.some((s) => s.ratio.includes("oat drink + ¼ cup olive oil"))).toBe(true);

    const herbs = lookupSubstitutes("Fresh herbs");
    expect(herbs).not.toBeNull();
    expect(herbs!.substitutes[0].ratio).toContain("dried herbs");

    const bakingEggs = lookupSubstitutes("eggs for baking");
    expect(bakingEggs).not.toBeNull();
    expect(bakingEggs!.entry.key).toBe("eggs for baking");

    expect(lookupSubstitutes("tamarind paste")).toBeNull();
  });

  it("flags substitutes that conflict with dish eaters using the household profile matcher", () => {
    const cream = lookupSubstitutes("cream")!;
    const cashew = cream.substitutes.find((s) => /cashew/i.test(s.name))!;
    const milkButter = cream.substitutes.find((s) => /milk/i.test(s.name))!;
    const oatOlive = cream.substitutes.find((s) => /oat drink/i.test(s.name))!;

    const cashewCheck = checkSubstituteHousehold(cashew, ADA_AND_CAN.people);
    expect(cashewCheck.isSafe).toBe(false);
    expect(cashewCheck.conflicts).toContain("Not for Ada · contains nuts");

    const milkCheck = checkSubstituteHousehold(milkButter, ADA_AND_CAN.people);
    expect(milkCheck.isSafe).toBe(false);
    expect(milkCheck.conflicts.some((c) => c.startsWith("Not for Can"))).toBe(true);

    const oatCheck = checkSubstituteHousehold(oatOlive, ADA_AND_CAN.people);
    expect(oatCheck.isSafe).toBe(true);
    expect(oatCheck.conflicts).toEqual([]);

    // Only checks eaters of the dish when dish.eaters specifies ok/not-ok
    const canOnlyEaters = getDishEaters(
      {
        eaters: [
          { name: "Ada", ok: false },
          { name: "Can", ok: true },
        ],
      },
      ADA_AND_CAN,
    );
    expect(canOnlyEaters.map((p) => p.name)).toEqual(["Can"]);
    expect(checkSubstituteHousehold(cashew, canOnlyEaters).isSafe).toBe(true);
  });

  it("puts 'you have this' matches from recent scans or shopping list at the top", () => {
    const cream = lookupSubstitutes("cream")!;
    const history: HistoryEntry[] = [
      {
        code: ALPRO_OAT.code,
        name: ALPRO_OAT.name,
        brand: ALPRO_OAT.brand,
        quantity: ALPRO_OAT.quantity,
        nutriscore: ALPRO_OAT.nutriscore,
        imageUrl: null,
        source: "off",
        scannedAt: Date.now(),
        product: ALPRO_OAT,
      },
    ];
    const shoppingList: ShoppingListItem[] = [
      {
        id: "sl-1",
        code: "sl-1",
        name: "Olive oil",
        brand: "",
        quantity: "500 ml",
        category: "oils",
        aisle: "Pantry & Bakery",
        checked: false,
        addedAt: Date.now(),
      },
    ];

    const oatSub = cream.substitutes.find((s) => /oat drink/i.test(s.name))!;
    expect(checkSubstituteInKitchen(oatSub, history, [])).toBe(true);
    expect(checkSubstituteInKitchen(oatSub, [], shoppingList)).toBe(true);

    const ordered = prepareSubstituteOptions(cream.substitutes, {
      eaters: ADA_AND_CAN.people,
      history,
      shoppingList: [],
    });
    expect(ordered[0].name).toBe("oat drink + olive oil");
    expect(ordered[0].haveIt).toBe(true);
    // Unsafe options sorted after safe ones
    expect(ordered[ordered.length - 1].isSafe).toBe(false);
  });

  it("performs deterministic ingredient + quantity replace in remaining steps only", () => {
    const cream = lookupSubstitutes("cream")!;
    const oatSub = cream.substitutes.find((s) => /oat drink/i.test(s.name))!;
    const steps: CookStepItem[] = [
      { instruction: "Boil 400 g penne pasta in salted water for 10 min.", scene: "boil", sceneSource: "model" },
      { instruction: "Warm 50 ml cream in a small bowl for testing.", scene: "stir", sceneSource: "model" },
      { instruction: "Pour in 200 ml cream and simmer gently for 4 min.", scene: "simmer", sceneSource: "model" },
      { instruction: "Toss pasta with the cream sauce and 20 g fresh basil.", scene: "serve", sceneSource: "model" },
    ];

    const res = applyDeterministicStepSwap(steps, {
      fromStepIndex: 2,
      ingredientName: "cream",
      substituteName: oatSub.name,
      ratioParts: oatSub.ratioParts,
      aliases: cream.entry.aliases,
    });

    // Step 2 (index 1) is earlier and untouched
    expect(res.steps[1].instruction).toContain("50 ml cream");
    // Steps 3 and 4 (indices 2 and 3) updated
    expect(res.changedIndices).toEqual([2, 3]);
    expect(res.updatedStepNumbers).toEqual([3, 4]);
    expect(res.steps[2].instruction).toContain("150 ml oat drink + 50 ml olive oil");
    expect(res.steps[3].instruction).toContain("oat drink + olive oil");

    expect(formatSwapBannerText("cream", "oat drink + olive oil", res.updatedStepNumbers, true)).toBe(
      "Swapped cream → oat drink + olive oil. Steps 3 and 4 updated. Updated without the model",
    );
  });

  it("applies OpenUI edit-mode step patches with mergeStatements", () => {
    const steps: CookStepItem[] = [
      { instruction: "Boil 400 g penne pasta for 10 min.", durationSeconds: 600, durationLabel: "10 min", scene: "boil", sceneSource: "model" },
      { instruction: "Sauté 2 cloves garlic for 2 min.", durationSeconds: 120, durationLabel: "2 min", scene: "fry", sceneSource: "model" },
      { instruction: "Pour in 200 ml cream and simmer for 4 min.", durationSeconds: 240, durationLabel: "4 min", scene: "simmer", sceneSource: "model" },
      { instruction: "Toss with cream sauce and serve.", scene: "serve", sceneSource: "model" },
    ];
    const currentProgram = serializeCookStepsProgram("Creamy Pasta", 4, steps);
    const patch = [
      `s3 = CookStep("Pour in 150 ml oat drink + 50 ml olive oil and simmer on lower heat for 5 min.", 300, "5 min", "simmer")`,
      `s4 = CookStep("Toss with oat drink + olive oil sauce and serve.", null, null, "serve")`,
    ].join("\n");

    const applied = applyEditModePatch(currentProgram, steps, patch);
    expect(applied.changedIndices).toEqual([2, 3]);
    expect(applied.updatedStepNumbers).toEqual([3, 4]);
    expect(applied.steps[0].instruction).toBe(steps[0].instruction);
    expect(applied.steps[2].instruction).toContain("lower heat");
    expect(applied.steps[2].durationSeconds).toBe(300);
  });

  it("splits step text into tappable ingredient pills and duration highlights", () => {
    const ingredients: MealIngredient[] = [
      { id: "i1", name: "Penne pasta", quantity: 400, unit: "g", aisle: "Pantry" },
      { id: "i2", name: "Cream", quantity: 200, unit: "ml", aisle: "Dairy" },
    ];
    const segs = splitStepIngredients("Pour 200 ml cream and simmer for 4 min.", ingredients);
    const ingPill = segs.find((s) => s.kind === "ingredient");
    const qtyPill = segs.find((s) => s.kind === "qty");
    expect(ingPill).toMatchObject({ text: "200 ml cream", ingredientName: "Cream", quantityText: "200 ml" });
    expect(qtyPill).toMatchObject({ text: "4 min" });
  });
});

describe("Phase 12: OpenUI Substitutes component & CookMode swap/undo", () => {
  it("parses and renders OpenUI Substitutes with household conflict and Use this callback", () => {
    const program = [
      `root = Stack([subs])`,
      `o1 = SubstituteOption("Oat drink + olive oil", "1 cup cream → ¾ cup oat drink + ¼ cup olive oil", ["vegan", "dairy-free", "nut-free"], "Silky dairy-free sauce; simmer gently.")`,
      `o2 = SubstituteOption("Cashew cream", "1 cup cream → ¾ cup soaked cashews + ½ cup water", ["vegan", "dairy-free"], "Rich and velvety.")`,
      `subs = Substitutes("cream", "200 ml", [o1, o2])`,
    ].join("\n");

    const parser = createParser(library.toJSONSchema(), "Stack");
    const parsed = parser.parse(program);
    expect(parsed.meta.errors).toEqual([]);
    expect(parsed.meta.unresolved).toEqual([]);

    const onSelect = vi.fn();
    const runtime: AisleRuntimeValue = {
      lang: "en",
      profile: ADA_AND_CAN,
      substituteEaters: ADA_AND_CAN.people,
      history: [],
      shoppingList: [],
      filterRefetchCount: 0,
      filterUsed: false,
      markFilterUsed: () => {},
      onSelectSubstitute: onSelect,
    };

    render(
      <AisleRuntimeProvider value={runtime}>
        <Renderer response={program} library={library} isStreaming={false} />
      </AisleRuntimeProvider>,
    );

    expect(screen.getByTestId("aisle-substitutes")).toBeTruthy();
    expect(screen.getByTestId("substitute-conflict-note").textContent).toContain("Not for Ada · contains nuts");

    fireEvent.click(screen.getAllByTestId("substitute-use-btn")[0]);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][1].name).toBe("Oat drink + olive oil");
  });

  it("supports CookMode ingredient tap -> I don't have this -> Use this -> highlight -> banner -> 10s Undo", async () => {
    vi.useFakeTimers();
    const onAddToList = vi.fn();
    const onSyncCookSwap = vi.fn();

    render(
      <CookModeScreen
        dishName="Creamy Mushroom Pasta"
        servings={4}
        profile={ADA_AND_CAN}
        eaters={ADA_AND_CAN.people}
        ingredients={[
          { id: "i1", name: "Penne pasta", quantity: 400, unit: "g", aisle: "Pantry" },
          { id: "i2", name: "Cream", quantity: 200, unit: "ml", aisle: "Dairy" },
        ]}
        steps={[
          { instruction: "Boil 400 g penne pasta for 10 min.", durationSeconds: 600, durationLabel: "10 min", scene: "boil", sceneSource: "model" },
          { instruction: "Pour in 200 ml cream and simmer for 4 min.", durationSeconds: 240, durationLabel: "4 min", scene: "simmer", sceneSource: "model" },
          { instruction: "Toss with cream sauce and serve.", scene: "serve", sceneSource: "model" },
        ]}
        lang="en"
        liveEnabled={false}
        onAddToList={onAddToList}
        isInShoppingList={() => false}
        onSyncCookSwap={onSyncCookSwap}
        onClose={vi.fn()}
      />,
    );

    // Start cooking from mise en place
    fireEvent.click(screen.getByTestId("cook-mise-start-btn"));
    fireEvent.click(screen.getByTestId("cook-next-btn")); // Step 2: has 200 ml cream

    const creamPill = screen.getByRole("button", { name: /200 ml cream/i });
    fireEvent.click(creamPill);

    expect(screen.getByTestId("ingredient-swap-sheet")).toBeTruthy();
    expect(screen.getByTestId("swap-sheet-qty").textContent).toBe("200 ml");

    fireEvent.click(screen.getByTestId("swap-sheet-missing-btn"));

    // Ada conflict note appears on cashew cream
    const notes = screen.getAllByTestId("substitute-conflict-note").map((el) => el.textContent ?? "");
    expect(notes.some((n) => n.includes("Not for Ada · contains nuts"))).toBe(true);

    // Pick "oat drink + olive oil"
    await act(async () => {
      fireEvent.click(screen.getAllByTestId("substitute-use-btn")[0]);
    });

    // Step 2 (current) & Step 3 updated; Step 2 highlighted; banner shows
    expect(screen.getByTestId("cook-step-text").textContent).toContain("150 ml oat drink + 50 ml olive oil");
    expect(screen.getByTestId("cook-step-copy").getAttribute("data-highlighted")).toBe("true");
    const banner = screen.getByTestId("cook-swap-banner");
    expect(banner.textContent).toContain("Swapped Cream → oat drink + olive oil");
    expect(banner.textContent).toContain("Steps 2 and 3 updated.");
    expect(banner.textContent).toContain("Updated without the model");

    // Step 3 also updated
    fireEvent.click(screen.getByTestId("cook-next-btn"));
    expect(screen.getByTestId("cook-step-text").textContent).toContain("oat drink + olive oil");

    // Undo works within 10s
    fireEvent.click(screen.getByTestId("cook-swap-undo-btn"));
    expect(screen.getByTestId("cook-step-text").textContent).toContain("cream sauce");
    fireEvent.click(screen.getByTestId("cook-prev-btn"));
    expect(screen.getByTestId("cook-step-text").textContent).toContain("200 ml cream");
    expect(screen.queryByTestId("cook-swap-banner")).toBeNull();
  });

  it("expires Undo after 10 seconds", async () => {
    vi.useFakeTimers();

    render(
      <CookModeScreen
        dishName="Creamy Pasta"
        servings={4}
        steps={[
          { instruction: "Pour in 200 ml cream and simmer for 4 min.", scene: "simmer", sceneSource: "model" },
        ]}
        lang="en"
        liveEnabled={false}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /200 ml cream/i }));
    fireEvent.click(screen.getByTestId("swap-sheet-missing-btn"));
    await act(async () => {
      fireEvent.click(screen.getAllByTestId("substitute-use-btn")[0]);
    });

    expect(screen.getByTestId("cook-swap-undo-btn")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.queryByTestId("cook-swap-undo-btn")).toBeNull();
  });
});
