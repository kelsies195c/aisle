import type { ProductSummary } from "./off";

export interface OcrScanResult {
  text: string;
  confidence: number;
}

/**
 * Runs Tesseract OCR completely in the browser using assets served from `/tesseract/`
 * (worker, WASM LSTM core, and eng traineddata). Lazy-loads `tesseract.js` only when called.
 */
export async function recognizeIngredientsLabel(
  image: File | Blob | HTMLCanvasElement | string,
  onProgress?: (progress: number, status: string) => void,
): Promise<OcrScanResult> {
  const T = await import("tesseract.js");
  onProgress?.(0.1, "Starting OCR engine…");

  const worker = await T.createWorker("eng", 1, {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract/core",
    langPath: "/tesseract/lang",
    cacheMethod: "write",
    logger: (m: { status?: string; progress?: number }) => {
      if (typeof m.progress === "number") {
        onProgress?.(Math.min(0.98, Math.max(0.1, m.progress)), m.status || "Reading label…");
      }
    },
  });

  try {
    const { data } = await worker.recognize(image);
    const cleaned = (data.text || "")
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    onProgress?.(1, "Done");
    return {
      text: cleaned,
      confidence: typeof data.confidence === "number" ? Math.round(data.confidence) : 0,
    };
  } finally {
    await worker.terminate().catch(() => undefined);
  }
}

/** Extracts any E-numbers mentioned in OCR label text (e.g. E471, E 150d, E-322). */
export function extractAdditivesFromText(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of text.matchAll(/\bE\s*-?\s*(\d{3,4}[a-z]*)\b/gi)) {
    const norm = `E${m[1].toLowerCase()}`;
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
  }
  return out;
}

/** Builds a ProductSummary from photographed/edited label text so the rest of Aisle works identically. */
export function buildOcrProduct(opts: {
  name: string;
  brand?: string;
  barcode?: string;
  ingredientsText: string;
}): ProductSummary {
  const cleanName = opts.name.trim() || "Photographed product";
  const cleanCode =
    opts.barcode?.replace(/\s+/g, "").trim() ||
    `ocr-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24) || "label"}`;
  const cleanIngredients = opts.ingredientsText.trim();

  return {
    code: cleanCode,
    name: cleanName,
    brand: opts.brand?.trim() || "Label photo (OCR)",
    quantity: "",
    imageUrl: null,
    nutriscore: null,
    nova: null,
    allergens: [],
    traces: [],
    ingredientsText: cleanIngredients,
    additives: extractAdditivesFromText(cleanIngredients),
    categories: [],
    primaryCategory: "foods",
    palmOil: "unknown",
    vegan: "unknown",
    nutriments: {
      energyKcal: null,
      sugars: null,
      salt: null,
      saturatedFat: null,
      fat: null,
      fiber: null,
      proteins: null,
    },
    source: "ocr",
  };
}
