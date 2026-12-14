import type { AskFallbackKind } from "./ask-client";
import type { ProductSummary } from "./off";

export interface PrintedLabel {
  id: string;
  productKey: string;
  question: string;
  program: string;
  answerSource: "live" | "recorded" | null;
  sourceNote: string | null;
  fallbackKind: AskFallbackKind | null;
  elapsedSec: number | null;
  modelName?: string | null;
  createdAt: number;
  /** Tag flashed on answers built on this device (0 model calls). */
  instant?: string | null;
}

export const MAX_VISIBLE_STACK = 4;
export const MAX_SAVED_LABELS = 40;
const STORAGE_KEY = "aisle:labels:v1";

export function productKeyFor(products: Pick<ProductSummary, "code">[]): string {
  return products
    .map((p) => p.code.trim())
    .filter(Boolean)
    .join("+");
}

export function pushPrintedLabel(labels: PrintedLabel[], entry: PrintedLabel): PrintedLabel[] {
  const normQ = entry.question.trim().toLowerCase();
  const filtered = labels.filter(
    (l) => !(l.productKey === entry.productKey && l.question.trim().toLowerCase() === normQ),
  );
  return [entry, ...filtered].slice(0, MAX_SAVED_LABELS);
}

export function labelsForProductKey(labels: PrintedLabel[], productKey: string): PrintedLabel[] {
  if (!productKey) return [];
  return labels.filter((l) => l.productKey === productKey);
}

export function loadLabelHistory(): PrintedLabel[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (l): l is PrintedLabel =>
          Boolean(
            l &&
              typeof l === "object" &&
              typeof l.id === "string" &&
              typeof l.productKey === "string" &&
              typeof l.question === "string" &&
              typeof l.program === "string",
          ),
      )
      .slice(0, MAX_SAVED_LABELS);
  } catch {
    return [];
  }
}

export function saveLabelHistory(labels: PrintedLabel[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(labels.slice(0, MAX_SAVED_LABELS)));
  } catch {
    // Ignore storage quota errors
  }
}
