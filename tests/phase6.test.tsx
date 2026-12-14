import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CookModeScreen } from "../src/components/CookModeScreen";
import { IngredientListView, IngredientTextView, MealPlanView } from "../src/components/openui/AisleComponents";
import { VoiceQuestionButton } from "../src/components/VoiceQuestionButton";
import { WeeklyReportScreen } from "../src/components/WeeklyReportScreen";
import { AisleRuntimeProvider } from "../src/lib/aisle-context";
import type { HistoryEntry } from "../src/lib/history";
import {
  expandHighlightTermsForTranslation,
  isForeignIngredientText,
  normalizeLangCode,
  t,
  translateIngredientsOffline,
} from "../src/lib/i18n";
import {
  formatScaledQuantity,
  fuzzyMatchIngredient,
  isIngredientHaveIt,
  scaleIngredientQuantity,
  tickMealAndCheckEaters,
  type ActiveMealPlan,
} from "../src/lib/meal";
import type { ProductSummary } from "../src/lib/off";
import { createPerson } from "../src/lib/profile";
import type { ShoppingListItem } from "../src/lib/shopping-list";
import { computeWeeklyStats } from "../src/lib/weekly-report";

function makeProduct(overrides: Partial<ProductSummary> = {}): ProductSummary {
  return {
    code: "3017620422003",
    name: "Nutella",
    brand: "Ferrero",
    quantity: "400 g",
    imageUrl: null,
    nutriscore: "e",
    nova: 4,
    allergens: ["nuts", "milk", "soybeans"],
    traces: [],
    ingredientsText: "sugar, palm oil, HAZELNUTS (13%), skimmed MILK powder (8.7%)",
    additives: [],
    categories: ["en:spreads", "en:sweet-spreads", "en:chocolate-spreads"],
    primaryCategory: "chocolate-spreads",
    palmOil: "yes",
    vegan: "no",
    nutriments: {
      energyKcal: 539,
      sugars: 56.3,
      salt: 0.11,
      saturatedFat: 10.6,
      fat: 30.9,
      fiber: 0,
      proteins: 6.3,
    },
    ...overrides,
  };
}

describe("Phase 6: Meal mode, weekly stats, i18n, and voice", () => {
  it("scales ingredient quantities accurately across servings", () => {
    expect(scaleIngredientQuantity(400, 4, 2)).toBe(200);
    expect(scaleIngredientQuantity(400, 4, 6)).toBe(600);
    expect(scaleIngredientQuantity(1.5, 4, 2)).toBe(0.75);
    expect(scaleIngredientQuantity(2, 4, 3)).toBe(1.5);
    expect(formatScaledQuantity(1.5, "tbsp")).toBe("1.5 tbsp");
    expect(formatScaledQuantity(200, "g")).toBe("200 g");
  });

  it("matches recipe ingredients to products by name/category and emits dish+person warning on failure", () => {
    const oatDrink = makeProduct({
      code: "5411188124689",
      name: "Alpro Oat Drink",
      brand: "Alpro",
      nutriscore: "a",
      nova: 2,
      allergens: ["gluten"],
      ingredientsText: "water, OATS (10%), sunflower oil, sea salt",
      categories: ["en:plant-based-milks"],
      primaryCategory: "plant-based-milks",
      palmOil: "no",
      vegan: "yes",
      nutriments: { energyKcal: 46, sugars: 3.3, salt: 0.09, saturatedFat: 0.2, fat: 1.5, fiber: 0.8, proteins: 0.3 },
    });

    const nutella = makeProduct();

    expect(fuzzyMatchIngredient("Oat milk", "Dairy & Plant Milks", oatDrink)).toBe(true);
    expect(fuzzyMatchIngredient("Chocolate spread", "Spreads", nutella)).toBe(true);
    expect(fuzzyMatchIngredient("Fresh basil", "Produce", oatDrink)).toBe(false);

    const history: HistoryEntry[] = [
      {
        code: oatDrink.code,
        name: oatDrink.name,
        brand: oatDrink.brand,
        quantity: oatDrink.quantity,
        nutriscore: oatDrink.nutriscore,
        imageUrl: null,
        source: "off",
        scannedAt: Date.now(),
        product: oatDrink,
      },
    ];
    const list: ShoppingListItem[] = [
      {
        id: "penne",
        code: "penne",
        name: "Penne pasta",
        brand: "",
        quantity: "400 g",
        category: "pasta",
        aisle: "Pantry & Bakery",
        checked: false,
        addedAt: Date.now(),
      },
    ];

    expect(isIngredientHaveIt("Oat milk", "Dairy & Plant Milks", history, list)).toBe(true);
    expect(isIngredientHaveIt("Penne pasta", "Pantry & Bakery", history, list)).toBe(true);
    expect(isIngredientHaveIt("Chopped tomatoes", "Pantry & Bakery", history, list)).toBe(false);

    const meal: ActiveMealPlan = {
      title: "Saturday Dinner",
      updatedAt: Date.now(),
      dishes: [
        {
          name: "Hazelnut Dessert Crepes",
          time: "20 min",
          servings: 4,
          eaters: [
            { name: "Ada", ok: true },
            { name: "Can", ok: true },
          ],
          ingredients: [
            {
              id: "ing-1",
              name: "Chocolate spread",
              quantity: 120,
              unit: "g",
              aisle: "Spreads & Jams",
              category: "spreads",
              ticked: false,
            },
          ],
        },
      ],
    };

    const profile = {
      people: [
        createPerson({ id: "ada", name: "Ada", allergies: ["nuts"] }),
        createPerson({ id: "can", name: "Can", diets: ["vegan"] }),
      ],
    };

    const outcome = tickMealAndCheckEaters(meal, nutella, profile);
    expect(outcome.tickedIngredients).toEqual([
      { dishName: "Hazelnut Dessert Crepes", ingredientName: "Chocolate spread" },
    ]);
    expect(outcome.updatedMeal?.dishes[0].ingredients[0].ticked).toBe(true);
    expect(outcome.warnings.some((w) => w.dishName === "Hazelnut Dessert Crepes" && w.personName === "Ada")).toBe(true);
    expect(outcome.warnings.some((w) => w.dishName === "Hazelnut Dessert Crepes" && w.personName === "Can")).toBe(true);
  });

  it("computes weekly basket stats locally without any model call", () => {
    const now = 1_750_000_000_000;
    const p1 = makeProduct({ code: "1", nutriscore: "e", nova: 4, nutriments: { energyKcal: 539, sugars: 56.3, salt: 0.1, saturatedFat: 10, fat: 30, fiber: 0, proteins: 6 } });
    const p2 = makeProduct({ code: "2", nutriscore: "a", nova: 1, nutriments: { energyKcal: 40, sugars: 3.7, salt: 0.1, saturatedFat: 0.2, fat: 1, fiber: 1, proteins: 1 } });
    const oldProd = makeProduct({ code: "old", nutriscore: "d", nova: 4, nutriments: { energyKcal: 200, sugars: 20, salt: 1, saturatedFat: 5, fat: 10, fiber: 0, proteins: 2 } });

    const history: HistoryEntry[] = [
      { code: "1", name: "Nutella", brand: "Ferrero", quantity: "400 g", nutriscore: "e", imageUrl: null, source: "off", scannedAt: now - 3600_000, product: p1 },
      { code: "2", name: "Oat Drink", brand: "Alpro", quantity: "1 l", nutriscore: "a", imageUrl: null, source: "off", scannedAt: now - 7200_000, product: p2 },
      { code: "old", name: "Old Snack", brand: "X", quantity: "100 g", nutriscore: "d", imageUrl: null, source: "off", scannedAt: now - 10 * 86400_000, product: oldProd },
    ];

    const stats = computeWeeklyStats(history, [], () => now);
    expect(stats.itemsScanned).toBe(2);
    expect(stats.avgSugarPer100g).toBe(30); // (56.3 + 3.7) / 2
    expect(stats.nova4Count).toBe(1);
    expect(stats.novaTotalCount).toBe(2);
    expect(stats.nova4SharePct).toBe(50);
    expect(stats.nutriScoreCounts.a).toBe(1);
    expect(stats.nutriScoreCounts.e).toBe(1);
    expect(stats.nutriScoreCounts.d).toBe(0);
  });

  it("handles i18n fallback to English and preserves allergen highlights across translations", () => {
    expect(normalizeLangCode("tr-TR")).toBe("tr");
    expect(normalizeLangCode("zz-ZZ")).toBe("en");
    expect(t("tr", "navMeal")).toBe("Öğün");
    expect(t("unknown" as "en", "navMeal")).toBe("Meal");

    const frenchText = "Pommes de terre déshydratées, amidon de BLÉ, émulsifiant (E471), sel.";
    expect(isForeignIngredientText(frenchText, "en")).toBe(true);
    expect(isForeignIngredientText("sugar, palm oil, salt", "en")).toBe(false);

    const translated = translateIngredientsOffline(frenchText, "en");
    expect(translated.toLowerCase()).toContain("wheat starch");

    const terms = expandHighlightTermsForTranslation(frenchText, ["BLÉ", "wheat"], "en");
    expect(terms).toContain("BLÉ");
    expect(terms).toContain("wheat starch");
  });

  it("renders MealPlan, IngredientList scaling + have-it + add-missing, CookModeScreen timers, WeeklyReport, and hides Voice when unsupported", async () => {
    const onAddMissingToList = vi.fn(() => 1);
    const onStartCookMode = vi.fn();

    render(
      <AisleRuntimeProvider
        value={{
          lang: "en",
          history: [],
          shoppingList: [
            {
              id: "have-pasta",
              code: "have-pasta",
              name: "Penne pasta",
              brand: "",
              quantity: "400 g",
              category: "pasta",
              aisle: "Pantry & Bakery",
              checked: false,
              addedAt: Date.now(),
            },
          ],
          filterRefetchCount: 0,
          filterUsed: false,
          markFilterUsed: vi.fn(),
          onAddMissingToList,
          onStartCookMode,
        }}
      >
        <MealPlanView
          title="Saturday Dinner"
          dishes={[
            {
              name: "Chickpea Pasta",
              time: "25 min",
              servings: 4,
              eaters: ["Ada: ✓", "Can: ✓"],
            },
          ]}
        />
        <IngredientListView
          dish="Chickpea Pasta"
          servings={4}
          items={[
            { name: "Penne pasta", quantity: 400, unit: "g", aisle: "Pantry & Bakery" },
            { name: "Chopped tomatoes", quantity: 400, unit: "g", aisle: "Pantry & Bakery" },
          ]}
        />
        <VoiceQuestionButton lang="en" onTranscript={vi.fn()} onSend={vi.fn()} />
        <WeeklyReportScreen
          lang="en"
          history={[]}
          shoppingList={[]}
          profile={{ people: [] }}
          liveEnabled={false}
          runtimeValue={{ filterRefetchCount: 0, filterUsed: false, markFilterUsed: vi.fn() }}
          toolProvider={{}}
          onQuotaLeft={vi.fn()}
          onBack={vi.fn()}
        />
        <IngredientTextView text="Pommes de terre déshydratées, amidon de BLÉ, sel." highlight={["BLÉ"]} />
      </AisleRuntimeProvider>,
    );

    expect(screen.getByTestId("meal-dish-disclaimer").textContent).toContain(
      "Suggested recipe, check ingredients against your packs",
    );
    expect(screen.getByTestId("ingredient-have-it").textContent).toBe("have it");

    // Scale servings from 4 -> 5
    fireEvent.click(screen.getByTestId("servings-inc"));
    expect(screen.getByTestId("servings-value").textContent).toBe("5 srv");
    expect(screen.getAllByTestId("ingredient-qty")[0].textContent).toBe("500 g");

    fireEvent.click(screen.getByTestId("add-missing-btn"));
    expect(onAddMissingToList).toHaveBeenCalledTimes(1);

    // Voice mic button is hidden when SpeechRecognition is unsupported in jsdom
    expect(screen.queryByTestId("voice-ask-btn")).toBeNull();

    // Translate toggle highlights in both
    fireEvent.click(screen.getByTestId("translate-ingredients-btn"));
    await waitFor(() => {
      expect(screen.getByTestId("ingredients-translated").textContent?.toLowerCase()).toContain("wheat starch");
    });
    expect(screen.getByTestId("ingredients-original").textContent).toContain("BLÉ");

    // CookModeScreen steps & timer
    render(
      <CookModeScreen
        dishName="Chickpea Pasta"
        servings={4}
        steps={[
          { instruction: "Boil 400 g pasta for 10 min.", durationSeconds: 600, durationLabel: "10 min" },
          { instruction: "Simmer 400 g tomatoes for 5 min.", durationSeconds: 300, durationLabel: "5 min" },
        ]}
        lang="en"
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTestId("cook-start-timer-btn"));
    expect(screen.getByTestId("cook-timer-tag").textContent).toContain("10:00");
    fireEvent.click(screen.getByTestId("cook-next-btn"));
    expect(screen.getByTestId("cook-step-counter").textContent).toBe("Step 2 of 2");
  });
});
