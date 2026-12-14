import type { NutrientValues, ProductSummary } from "./off";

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
