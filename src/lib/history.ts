import type { ProductSummary } from "./off";

export interface HistoryEntry {
  code: string;
  name: string;
  brand: string;
  quantity: string;
  nutriscore: ProductSummary["nutriscore"];
  imageUrl: string | null;
  source: "off" | "ocr";
  scannedAt: number;
  product: ProductSummary;
}

export const MAX_HISTORY = 20;
const STORAGE_KEY = "aisle:history:v1";

export function recordScanHistory(
  entries: HistoryEntry[],
  product: ProductSummary,
  now: () => number = Date.now,
): HistoryEntry[] {
  const nextEntry: HistoryEntry = {
    code: product.code,
    name: product.name,
    brand: product.brand,
    quantity: product.quantity,
    nutriscore: product.nutriscore,
    imageUrl: product.imageUrl,
    source: product.source ?? "off",
    scannedAt: now(),
    product,
  };
  const filtered = entries.filter((e) => e.code !== product.code);
  return [nextEntry, ...filtered].slice(0, MAX_HISTORY);
}

export function loadHistory(): HistoryEntry[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (e): e is HistoryEntry =>
          Boolean(e && typeof e === "object" && typeof e.code === "string" && e.product && typeof e.product.name === "string"),
      )
      .slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY)));
  } catch {
    // Ignore storage quota errors
  }
}
