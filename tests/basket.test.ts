import { describe, expect, it } from "vitest";
import { DUPLICATE_SCAN_MS, playScanFeedback, processBasketScan } from "../src/lib/basket";
import { parseOffProduct } from "../src/lib/off";
import { createPerson, type HouseholdProfile } from "../src/lib/profile";
import { addToShoppingList, replaceShoppingItem } from "../src/lib/shopping-list";
import productsFixture from "./fixtures/off-products.json";

const nutella = parseOffProduct({
  code: "3017620422003",
  ...(productsFixture["3017620422003" as keyof typeof productsFixture] as { product: Record<string, unknown> }).product,
})!;

const oatDrink = parseOffProduct({
  code: "5411188124689",
  ...(productsFixture["5411188124689" as keyof typeof productsFixture] as { product: Record<string, unknown> }).product,
})!;

describe("Store mode basket & shopping list tick-off", () => {
  const profile: HouseholdProfile = {
    people: [createPerson({ id: "me", name: "Me", allergies: ["nuts"] })],
  };

  it("drops scanned items into the basket with household check status and ticks off matching shopping list items", () => {
    const initialList = addToShoppingList([], {
      code: nutella.code,
      name: nutella.name,
      brand: nutella.brand,
      quantity: nutella.quantity,
      category: nutella.primaryCategory,
      product: nutella,
    });
    expect(initialList[0].checked).toBe(false);

    const first = processBasketScan(
      { basket: [], lastScanAtByCode: {}, shoppingList: initialList },
      nutella,
      profile,
      () => 10_000,
    );

    expect(first.ignored).toBe(false);
    expect(first.tickedOffList).toBe(true);
    expect(first.shoppingList[0].checked).toBe(true);
    expect(first.basket).toHaveLength(1);
    expect(first.basket[0].status).toBe("red");
    expect(first.basket[0].tickedOffList).toBe(true);

    // Scanning a different product within 3 s is NOT ignored and gets green/amber status
    const second = processBasketScan(
      {
        basket: first.basket,
        lastScanAtByCode: first.lastScanAtByCode,
        shoppingList: first.shoppingList,
      },
      oatDrink,
      profile,
      () => 10_500,
    );
    expect(second.ignored).toBe(false);
    expect(second.tickedOffList).toBe(false);
    expect(second.basket).toHaveLength(2);
    expect(second.basket[0].status).toBe("green");
  });

  it("ignores duplicate scans of the same barcode within 3 seconds and accepts after 3 seconds", () => {
    const first = processBasketScan(
      { basket: [], lastScanAtByCode: {}, shoppingList: [] },
      nutella,
      profile,
      () => 1_000,
    );
    expect(first.ignored).toBe(false);

    const dup = processBasketScan(
      {
        basket: first.basket,
        lastScanAtByCode: first.lastScanAtByCode,
        shoppingList: first.shoppingList,
      },
      nutella,
      profile,
      () => 1_000 + DUPLICATE_SCAN_MS - 1,
    );
    expect(dup.ignored).toBe(true);

    const afterWindow = processBasketScan(
      {
        basket: first.basket,
        lastScanAtByCode: first.lastScanAtByCode,
        shoppingList: first.shoppingList,
      },
      nutella,
      profile,
      () => 1_000 + DUPLICATE_SCAN_MS,
    );
    expect(afterWindow.ignored).toBe(false);
  });

  it("replaces an item in the shopping list cleanly and mutes feedback in tests", () => {
    const list = addToShoppingList([], {
      code: nutella.code,
      name: nutella.name,
      brand: nutella.brand,
      quantity: nutella.quantity,
      category: nutella.primaryCategory,
      product: nutella,
    });
    const replaced = replaceShoppingItem(list, nutella.code, oatDrink, () => 20_000);
    expect(replaced).toHaveLength(1);
    expect(replaced[0].code).toBe(oatDrink.code);
    expect(replaced[0].name).toBe(oatDrink.name);

    expect(playScanFeedback({ muted: true })).toBe(false);
  });
});
