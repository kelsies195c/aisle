import { act, fireEvent, render, screen } from "@testing-library/react";
import { createParser } from "@openuidev/react-lang";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CookModeScreen } from "../src/components/CookModeScreen";
import {
  COOK_SCENE_IDS,
  COOK_SCENE_REGISTRY,
  CookScene,
  SCENE_KEYWORDS,
  matchSceneByKeywords,
  pickSceneForStep,
} from "../src/components/cook/scenes";
import { library } from "../src/lib/library";
import { parseCookStepsFromProgram } from "../src/lib/meal";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Cook scene library (18 scenes)", () => {
  it("has a complete registry and keyword table for all 18 scenes", () => {
    expect(COOK_SCENE_IDS).toHaveLength(18);
    expect(Object.keys(COOK_SCENE_REGISTRY).sort()).toEqual([...COOK_SCENE_IDS].sort());
    expect(Object.keys(SCENE_KEYWORDS).sort()).toEqual([...COOK_SCENE_IDS].sort());

    for (const id of COOK_SCENE_IDS) {
      const entry = COOK_SCENE_REGISTRY[id];
      expect(entry.id).toBe(id);
      expect(entry.label.length).toBeGreaterThan(0);
      expect(SCENE_KEYWORDS[id].length).toBeGreaterThan(0);

      const { container, unmount } = render(<CookScene scene={id} isFinal={id === "serve"} />);
      const svg = container.querySelector("svg");
      expect(svg, `Scene ${id} should render an inline <svg>`).not.toBeNull();
      expect(svg?.getAttribute("viewBox")).toBe("0 0 260 210");
      unmount();
    }
  });

  it("matches every one of the 18 scenes via keyword fallback and defaults to stir", () => {
    const cases: Array<[string, (typeof COOK_SCENE_IDS)[number]]> = [
      ["Boil 400 g penne in salted water for 10 min.", "boil"],
      ["Cook pasta until al dente.", "boil"],
      ["Chop 1 onion finely.", "chop"],
      ["Dice 2 carrots, slice the celery, and mince 2 garlic cloves.", "chop"],
      ["Fry the onions in olive oil for 5 min.", "fry"],
      ["Stir in the sauce to combine.", "stir"],
      ["Bake at 200 °C for 20 min.", "bake"],
      ["Serve warm with fresh basil.", "serve"],
      ["Simmer 400 g chopped tomatoes gently for 8 min.", "simmer"],
      ["Grill the zucchini slices until charred.", "grill"],
      ["Whisk 2 eggs until frothy.", "whisk"],
      ["Knead the dough for 8 min until smooth.", "knead"],
      ["Blend the roasted tomatoes until silky.", "blend"],
      ["Drain the pasta in a colander.", "drain"],
      ["Season with sea salt and black pepper.", "season"],
      ["Pour 200 ml oat milk into the pot.", "pour"],
      ["Peel 3 carrots and 2 potatoes.", "peel"],
      ["Grate 60 g cheddar cheese.", "grate"],
      ["Crack 2 eggs into a mixing bowl.", "crack-egg"],
      ["Let the dough rest under a clean cloth for 15 min.", "rest"],
      ["Do something completely uncategorized.", "stir"],
    ];

    for (const [text, expected] of cases) {
      expect(matchSceneByKeywords(text), `Failed for "${text}"`).toBe(expected);
    }

    // Verify model vs fallback caption source resolution
    expect(pickSceneForStep("Stir it", "boil")).toEqual({ scene: "boil", source: "model" });
    expect(pickSceneForStep("Boil water", "unknown-scene")).toEqual({ scene: "boil", source: "fallback" });
    expect(pickSceneForStep("Unrecognized instruction", null)).toEqual({ scene: "stir", source: "fallback" });
  });

  it("parses CookStep scene arguments via OpenUI parser and program parser", () => {
    const program = [
      `root = Stack([cook])`,
      `s1 = CookStep("Boil 400 g pasta for 10 min.", 600, "10 min", "boil")`,
      `s2 = CookStep("Simmer 400 g chopped tomatoes for 8 min.", 480, "8 min", "simmer")`,
      `s3 = CookStep("Crack 2 eggs into a bowl.", null, null, "crack-egg")`,
      `s4 = CookStep("Plate and serve warm.")`,
      `cook = CookSteps("Pasta", 4, [s1, s2, s3, s4])`,
    ].join("\n");

    const parser = createParser(library.toJSONSchema(), "Stack");
    const parsed = parser.parse(program);
    expect(parsed.meta.errors).toEqual([]);
    expect(parsed.meta.unresolved).toEqual([]);

    const parsedSteps = parseCookStepsFromProgram(program);
    expect(parsedSteps).toHaveLength(4);
    expect(parsedSteps[0]).toMatchObject({ scene: "boil", sceneSource: "model", durationSeconds: 600 });
    expect(parsedSteps[1]).toMatchObject({ scene: "simmer", sceneSource: "model", durationSeconds: 480 });
    expect(parsedSteps[2]).toMatchObject({ scene: "crack-egg", sceneSource: "model" });
    expect(parsedSteps[3]).toMatchObject({ scene: "serve", sceneSource: "fallback" });
  });

  it("renders mise en place checklist, scene captions, ring timer end bounce+vibrate, and confetti final step", () => {
    vi.useFakeTimers();
    const vibrateMock = vi.fn();
    Object.defineProperty(navigator, "vibrate", {
      value: vibrateMock,
      configurable: true,
    });

    render(
      <CookModeScreen
        dishName="Test Pasta"
        servings={2}
        ingredients={[
          { id: "i1", name: "Penne pasta", quantity: 200, unit: "g", aisle: "Pantry" },
          { id: "i2", name: "Fresh basil", quantity: 10, unit: "g", aisle: "Produce" },
        ]}
        steps={[
          { instruction: "Boil 200 g pasta for 2 sec.", durationSeconds: 2, durationLabel: "2 sec", scene: "boil", sceneSource: "model" },
          { instruction: "Chop the herbs.", scene: "unknown" as unknown as "chop", sceneSource: undefined },
          { instruction: "Serve warm.", scene: "serve", sceneSource: "model" },
        ]}
        lang="en"
        onClose={vi.fn()}
      />,
    );

    // Mise en place first screen
    expect(screen.getByTestId("cook-mise-en-place")).toBeTruthy();
    expect(screen.getAllByTestId("cook-mise-item")).toHaveLength(2);
    fireEvent.click(screen.getAllByTestId("cook-mise-item")[0]);
    fireEvent.click(screen.getByTestId("cook-mise-start-btn"));

    // Step 1: OpenUI-picked boil scene + ring timer
    expect(screen.getByTestId("cook-scene-caption").textContent).toBe("Scene picked by OpenUI: boil");
    expect(screen.getByTestId("cook-ring-time").textContent).toBe("00:02");

    fireEvent.click(screen.getByTestId("cook-start-timer-btn"));
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId("cook-ring-time").textContent).toBe("00:00");
    expect(vibrateMock).toHaveBeenCalled();

    // Step 2: unknown scene falls back to chop with "Scene: chop"
    fireEvent.click(screen.getByTestId("cook-next-btn"));
    expect(screen.getByTestId("cook-scene-caption").textContent).toBe("Scene: chop");

    // Step 3: final step with serve scene, confetti, and Enjoy your meal
    fireEvent.click(screen.getByTestId("cook-next-btn"));
    expect(screen.getByTestId("cook-scene-stage").getAttribute("data-scene")).toBe("serve");
    expect(screen.getByTestId("cook-confetti")).toBeTruthy();
    expect(screen.getByTestId("cook-enjoy-banner").textContent).toContain("Enjoy your meal!");
  });
});
