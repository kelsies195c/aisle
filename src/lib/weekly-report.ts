import type { HistoryEntry } from "./history";
import type { ProductSummary } from "./off";
import type { ShoppingListItem } from "./shopping-list";

export interface WeeklyStats {
  itemsScanned: number;
  listItemsCount: number;
  analyzedCount: number;
  avgSugarPer100g: number | null;
  nova4Count: number;
  novaTotalCount: number;
  nova4SharePct: number | null;
  nutriScoreCounts: {
    a: number;
    b: number;
    c: number;
    d: number;
    e: number;
    unknown: number;
  };
  topItemsForSwaps: ProductSummary[];
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Computes weekly basket statistics locally from scan history (last 7 days) and shopping list items.
 * Zero model calls required.
 */
export function computeWeeklyStats(
  history: HistoryEntry[],
  shoppingList: ShoppingListItem[],
  now: () => number = Date.now,
): WeeklyStats {
  const cutoff = now() - SEVEN_DAYS_MS;
  const recentScans = history.filter((h) => !h.scannedAt || h.scannedAt >= cutoff);

  const byCode = new Map<string, ProductSummary>();
  for (const entry of recentScans) {
    if (entry.product) byCode.set(entry.product.code, entry.product);
  }
  for (const item of shoppingList) {
    if (item.product && !byCode.has(item.product.code)) {
      byCode.set(item.product.code, item.product);
    }
  }

  const allProducts = Array.from(byCode.values());

  const sugarValues = allProducts
    .map((p) => p.nutriments.sugars)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const avgSugarPer100g =
    sugarValues.length > 0
      ? Math.round((sugarValues.reduce((sum, v) => sum + v, 0) / sugarValues.length) * 10) / 10
      : null;

  const novaProducts = allProducts.filter((p) => p.nova != null);
  const nova4Count = novaProducts.filter((p) => p.nova === 4).length;
  const novaTotalCount = novaProducts.length;
  const nova4SharePct =
    novaTotalCount > 0 ? Math.round((nova4Count / novaTotalCount) * 100) : null;

  const nutriScoreCounts = { a: 0, b: 0, c: 0, d: 0, e: 0, unknown: 0 };
  for (const p of allProducts) {
    if (p.nutriscore === "a") nutriScoreCounts.a += 1;
    else if (p.nutriscore === "b") nutriScoreCounts.b += 1;
    else if (p.nutriscore === "c") nutriScoreCounts.c += 1;
    else if (p.nutriscore === "d") nutriScoreCounts.d += 1;
    else if (p.nutriscore === "e") nutriScoreCounts.e += 1;
    else nutriScoreCounts.unknown += 1;
  }

  // Prioritize items with higher sugar / NOVA 4 / Nutri-Score D-E for swap ideas
  const topItemsForSwaps = [...allProducts]
    .sort((a, b) => {
      const score = (p: ProductSummary) =>
        (p.nova === 4 ? 40 : 0) +
        (p.nutriscore === "e" ? 30 : p.nutriscore === "d" ? 20 : 0) +
        (p.nutriments.sugars ?? 0);
      return score(b) - score(a);
    })
    .slice(0, 6);

  return {
    itemsScanned: recentScans.length,
    listItemsCount: shoppingList.length,
    analyzedCount: allProducts.length,
    avgSugarPer100g,
    nova4Count,
    novaTotalCount,
    nova4SharePct,
    nutriScoreCounts,
    topItemsForSwaps,
  };
}
