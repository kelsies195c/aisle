import { Renderer } from "@openuidev/react-lang";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProductThumb } from "../src/components/ProductThumb";
import { NovaBadgeSvg, NutriScoreSvg } from "../src/components/NutriNovaBadges";
import { PersonCheckChips } from "../src/components/PersonCheckChips";
import { OpenUiSourcePanel, tokenizeOpenUiLine } from "../src/components/openui/OpenUiSourcePanel";
import { BasketTableView, PeopleMatrixView, VerdictView } from "../src/components/openui/AisleComponents";
import { AisleRuntimeProvider } from "../src/lib/aisle-context";
import { answerTheme, formatAnswerHeadline } from "../src/lib/answer-theme";
import { library } from "../src/lib/library";
import { createPerson } from "../src/lib/profile";

describe("Phase 3 & 7 UI components", () => {
  it("renders Verdict in sentence case without repeating status tag and keeps check-the-pack note at bottom", () => {
    render(
      <VerdictView
        status="contains"
        title="CONTAINS HAZELNUT"
        reasons={["Ingredients list HAZELNUTS (13%)", "Allergens tag declares nuts"]}
      />,
    );

    const verdict = screen.getByTestId("aisle-verdict");
    expect(verdict.textContent).toContain("Contains hazelnut");
    expect(verdict.textContent).toContain("Ingredients list HAZELNUTS (13%)");
    expect(screen.getByTestId("verdict-note").textContent).toBe("Check the pack; labels change.");
    // Only one occurrence of Contains (in the headline, no redundant pill tag above it)
    expect(verdict.textContent?.match(/contains/gi)?.length).toBe(1);
  });

  it("renders lazy-loaded ProductThumb and falls back to category/initials placeholder when missing or errored", () => {
    const { container } = render(
      <ProductThumb
        src="https://images.openfoodfacts.org/missing.jpg"
        name="Nutella"
        category="cocoa-and-hazelnuts-spreads"
        size="md"
      />,
    );

    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("loading")).toBe("lazy");
    expect(img?.getAttribute("width")).toBe("52");
    expect(img?.getAttribute("height")).toBe("52");

    fireEvent.error(img!);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByTestId("product-thumb").textContent).toContain("🫙");

    const { container: initialsContainer } = render(<ProductThumb src={null} name="Quinoa Flakes" size="sm" />);
    expect(initialsContainer.textContent).toContain("QF");
  });

  it("shows streaming component count, stays closed by default, and toggles syntax-highlighted OpenUI panel", () => {
    const tokens = tokenizeOpenUiLine('verdict = Verdict("contains", "CONTAINS HAZELNUT", [])');
    expect(tokens.some((t) => t.kind === "comp" && t.text === "Verdict")).toBe(true);
    expect(tokens.some((t) => t.kind === "str" && t.text === '"contains"')).toBe(true);

    render(
      <OpenUiSourcePanel
        program={'root = Stack([verdict])\nverdict = Verdict("contains", "CONTAINS HAZELNUT", [])'}
        isStreaming={true}
        statementCount={2}
        answerSource={null}
        sourceNote={null}
        open={false}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByTestId("building-screen-label").textContent).toContain("Building live with OpenUI, 2 components so far");
    expect(screen.getByTestId("openui-component-count").textContent).toContain("2");
    expect(screen.getByTestId("view-openui-toggle").getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByTestId("openui-source-panel").getAttribute("aria-hidden")).toBe("true");
  });

  it("renders ProductList rows with image, prominent sugar metric, Nutri-Score badge, + List, and animated 0-call pill", async () => {
    const onAddToList = vi.fn();
    render(
      <AisleRuntimeProvider
        value={{
          filterRefetchCount: 2,
          filterUsed: true,
          markFilterUsed: vi.fn(),
          onAddToList,
          isInShoppingList: () => false,
        }}
      >
        <Renderer
          library={library}
          response={'root = Stack([list])\n$selected = ""\nq = Query("similar", {category: "spreads", sortBy: "sugars_asc", filters: $selected}, {products: [], category: "spreads", totalFetched: 0})\nlist = ProductList(q)'}
          toolProvider={{
            similar: async () => ({
              category: "cocoa-and-hazelnuts-spreads",
              totalFetched: 1,
              products: [
                {
                  code: "3760020507350",
                  name: "Pure peanut butter",
                  brand: "Jardin Bio étic",
                  quantity: "350 g",
                  imageUrl: null,
                  primaryCategory: "nut-butters",
                  nutriscore: "b",
                  nova: 1,
                  sugars: 5.1,
                  salt: 0.01,
                  palmOil: "no",
                  vegan: "yes",
                },
              ],
            }),
          }}
        />
      </AisleRuntimeProvider>,
    );

    await waitFor(() => expect(screen.getByText("Pure peanut butter")).toBeTruthy());
    const zeroPill = screen.getByTestId("zero-model-calls");
    expect(zeroPill.className).toContain("is-pulsing");
    expect(screen.getByText("5.1 g")).toBeTruthy();
    expect(screen.getByText("sugar")).toBeTruthy();
    expect(screen.getByText("B")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Add Pure peanut butter to shopping list/i }));
    expect(onAddToList).toHaveBeenCalledTimes(1);
  });

  it("renders Nutri-Score SVG band, NOVA SVG badge, per-person chips with tap reason, BasketTable, and PeopleMatrix", () => {
    render(
      <div>
        <NutriScoreSvg grade="e" />
        <NovaBadgeSvg group={4} />
        <PersonCheckChips
          people={[
            createPerson({ id: "me", name: "Me", allergies: ["nuts"] }),
            createPerson({ id: "leo", name: "Leo", allergies: ["peanuts"] }),
          ]}
          product={{
            allergens: ["nuts"],
            traces: [],
            ingredientsText: "Sugar, HAZELNUTS (13%)",
            additives: [],
            palmOil: "yes",
            vegan: "no",
          }}
        />
        <BasketTableView
          concerns={["Tree nuts", "Palm oil"]}
          rows={[{ product: "Nutella", cells: ["Contains: HAZELNUTS", "Contains: palm oil"] }]}
        />
        <PeopleMatrixView
          people={["Me", "Leo"]}
          products={["Nutella"]}
          cells={["contains: hazelnuts", "ok"]}
        />
      </div>,
    );

    expect(screen.getByRole("img", { name: "Nutri-Score E" })).toBeTruthy();
    expect(screen.getByRole("img", { name: /NOVA group 4/i })).toBeTruthy();

    fireEvent.click(screen.getByTestId("person-chip-me"));
    expect(screen.getByTestId("person-chip-reason").textContent).toContain("You:");
    expect(screen.getByTestId("person-chip-reason").textContent).toContain("Tree nuts");

    expect(screen.getByTestId("aisle-basket-table").textContent).toContain("Contains: HAZELNUTS");
    expect(screen.getByTestId("aisle-people-matrix").textContent).toContain("✗ Contains");
    expect(screen.getByTestId("aisle-people-matrix").textContent).toContain("✓ OK");
  });

  it("maps OpenUI programs to Direction D colour themes and splits long headlines into clause + subtitle", () => {
    expect(answerTheme('root = Stack([v])\nv = Verdict("contains", "CONTAINS HAZELNUT", [])').tone).toBe("red");
    expect(answerTheme('root = Stack([v])\nv = Verdict("clear", "No nuts listed", [])').tone).toBe("green");
    expect(answerTheme('root = Stack([v, t])\nv = Verdict("info", "Compare", [])\nt = NutrientCompare(["A", "B"], [])').tone).toBe("blue");
    expect(answerTheme('root = Stack([p])\np = MealPlan("Dinner", [], "Note")').tone).toBe("orange");
    expect(answerTheme('root = Stack([a])\na = AdditiveCard("E471", "Mono", "Emulsifier", "Notes")').tone).toBe("violet");
    expect(answerTheme('root = Stack([b])\nb = BasketTable(["Nuts"], [r1])\nr1 = BasketRow("Oat Drink", ["Clear"])').tone).toBe("green");
    expect(answerTheme('root = Stack([b])\nb = BasketTable(["Nuts"], [r1])\nr1 = BasketRow("Nutella", ["Contains: nuts"])').tone).toBe("red");

    const split = formatAnswerHeadline("Contains hazelnut and milk — check the full label carefully");
    expect(split.headline).toBe("Contains hazelnut and milk");
    expect(split.subtitle).toBe("Check the full label carefully");

    const short = formatAnswerHeadline("56.3 g SUGAR PER 100 g");
    expect(short.headline).toBe("56.3 g sugar per 100 g");
    expect(short.subtitle).toBeNull();
  });
});
