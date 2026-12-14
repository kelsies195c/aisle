import type { NutrientValues, ProductSummary } from "./off";
import { scaleNutrient } from "./touch";

export type TrafficLevel = "low" | "medium" | "high";
export type TrafficKey = "fat" | "saturatedFat" | "sugars" | "salt";

/** UK FSA front-of-pack thresholds, grams per 100 g: low is <= low, high is > high. */
export const TRAFFIC_THRESHOLDS: Record<TrafficKey, { low: number; high: number; label: string }> = {
  fat: { low: 3, high: 17.5, label: "Fat" },
  saturatedFat: { low: 1.5, high: 5, label: "Saturated fat" },
  sugars: { low: 5, high: 22.5, label: "Sugars" },
  salt: { low: 0.3, high: 1.5, label: "Salt" },
};

export function trafficLevel(key: TrafficKey, value: number): TrafficLevel {
  const t = TRAFFIC_THRESHOLDS[key];
  if (value <= t.low) return "low";
  if (value > t.high) return "high";
  return "medium";
}

export interface TrafficLight {
  key: TrafficKey;
  label: string;
  value: number | null;
  level: TrafficLevel | null;
}

export function trafficLights(n: NutrientValues): TrafficLight[] {
  return (Object.keys(TRAFFIC_THRESHOLDS) as TrafficKey[]).map((key) => {
    const value = n[key];
    const ok = typeof value === "number" && Number.isFinite(value);
    return {
      key,
      label: TRAFFIC_THRESHOLDS[key].label,
      value: ok ? value : null,
      level: ok ? trafficLevel(key, value as number) : null,
    };
  });
}

export interface CompareGlanceCell {
  raw: number | null;
  value: number | null;
  level: TrafficLevel | null;
}

export interface CompareGlanceRow {
  key: TrafficKey;
  label: string;
  cells: [CompareGlanceCell, CompareGlanceCell];
  /** Column index (0 or 1) of the lower/better value, or null on tie or missing data. */
  better: 0 | 1 | null;
}

/** Builds side-by-side At-a-glance rows with per-100 g traffic levels, portion scaling, and better-value winner. */
export function compareGlanceRows(
  a: NutrientValues,
  b: NutrientValues,
  grams = 100,
): CompareGlanceRow[] {
  return (Object.keys(TRAFFIC_THRESHOLDS) as TrafficKey[]).map((key) => {
    const rawA = a[key];
    const rawB = b[key];
    const okA = typeof rawA === "number" && Number.isFinite(rawA);
    const okB = typeof rawB === "number" && Number.isFinite(rawB);
    const cellA: CompareGlanceCell = {
      raw: okA ? (rawA as number) : null,
      value: okA ? scaleNutrient(rawA as number, grams) : null,
      level: okA ? trafficLevel(key, rawA as number) : null,
    };
    const cellB: CompareGlanceCell = {
      raw: okB ? (rawB as number) : null,
      value: okB ? scaleNutrient(rawB as number, grams) : null,
      level: okB ? trafficLevel(key, rawB as number) : null,
    };
    let better: 0 | 1 | null = null;
    if (cellA.value != null && cellB.value != null && cellA.value !== cellB.value) {
      better = cellA.value < cellB.value ? 0 : 1;
    }
    return {
      key,
      label: TRAFFIC_THRESHOLDS[key].label,
      cells: [cellA, cellB],
      better,
    };
  });
}

export function nutriScoreLine(grade: ProductSummary["nutriscore"]): string | null {
  switch (grade) {
    case "a":
      return "A means the most favourable nutrition profile on a 5-step scale.";
    case "b":
      return "B means a fairly favourable nutrition profile on a 5-step scale.";
    case "c":
      return "C means a middling nutrition profile on a 5-step scale.";
    case "d":
      return "D means a less favourable nutrition profile on a 5-step scale.";
    case "e":
      return "E means the least favourable nutrition profile on a 5-step scale.";
    default:
      return null;
  }
}

export function novaLine(nova: ProductSummary["nova"]): string | null {
  switch (nova) {
    case 1:
      return "Group 1 means unprocessed or minimally processed.";
    case 2:
      return "Group 2 means a processed culinary ingredient, such as oil or sugar.";
    case 3:
      return "Group 3 means processed food, made by adding salt, sugar or oil to whole foods.";
    case 4:
      return "Group 4 means ultra-processed.";
    default:
      return null;
  }
}
