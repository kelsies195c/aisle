import { beforeEach, describe, expect, it } from "vitest";
import {
  addToShoppingList,
  categoryToAisle,
  clearCheckedItems,
  exportShoppingListText,
  groupShoppingListByAisle,
  loadShoppingList,
  removeShoppingItem,
  saveShoppingList,
  toggleShoppingItem,
} from "../src/lib/shopping-list";

describe("Shopping list", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("maps Open Food Facts categories to grocery aisles", () => {
    expect(categoryToAisle("sweet-spreads")).toBe("Spreads & Jams");
    expect(categoryToAisle("en:breakfast-cereals")).toBe("Breakfast & Cereals");
    expect(categoryToAisle("sodas")).toBe("Drinks");
    expect(categoryToAisle("plant-based-milk-substitutes")).toBe("Dairy & Plant Milks");
    expect(categoryToAisle("foods")).toBe("General Groceries");
  });

  it("adds, deduplicates, toggles, groups by aisle, exports plain text, and persists", () => {
    let list = addToShoppingList([], {
      code: "3017620422003",
      name: "Nutella",
      brand: "Ferrero",
      quantity: "400 g",
      category: "sweet-spreads",
    });
    list = addToShoppingList(list, {
      code: "5449000000996",
      name: "Coca-Cola",
      brand: "Coca-Cola",
      quantity: "330 ml",
      category: "sodas",
    });
    // Duplicate barcode updates/moves to top instead of duplicating
    list = addToShoppingList(list, {
      code: "3017620422003",
      name: "Nutella",
      brand: "Ferrero",
      quantity: "400 g",
      category: "sweet-spreads",
    });
    expect(list).toHaveLength(2);

    list = toggleShoppingItem(list, "5449000000996");
    const groups = groupShoppingListByAisle(list);
    expect(groups.map((g) => g.aisle)).toEqual(["Drinks", "Spreads & Jams"]);
    expect(groups[0].items[0].checked).toBe(true);

    const exported = exportShoppingListText(list);
    expect(exported).toContain("Aisle Shopping List");
    expect(exported).toContain("Drinks:");
    expect(exported).toContain("[x] Coca-Cola (Coca-Cola, 330 ml)");
    expect(exported).toContain("Spreads & Jams:");
    expect(exported).toContain("[ ] Nutella (Ferrero, 400 g)");

    saveShoppingList(list);
    expect(loadShoppingList()).toHaveLength(2);

    const afterClear = clearCheckedItems(list);
    expect(afterClear).toHaveLength(1);
    expect(afterClear[0].code).toBe("3017620422003");

    const afterRemove = removeShoppingItem(afterClear, "3017620422003");
    expect(afterRemove).toHaveLength(0);
  });
});
