import React, { useRef, useState } from "react";
import { Camera, ExternalLink, Loader2, Sparkles, Upload } from "lucide-react";
import { buildOcrProduct, recognizeIngredientsLabel } from "../lib/ocr";
import type { ProductSummary } from "../lib/off";

export function OcrFallbackPanel({
  mode,
  missingQuery,
  onUseProduct,
  onCancel,
}: {
  mode: "not-found" | "ocr";
  missingQuery?: string;
  onUseProduct: (product: ProductSummary) => void;
  onCancel: () => void;
}) {
  const isBarcode = Boolean(missingQuery && /^\d{6,14}$/.test(missingQuery.replace(/\s+/g, "")));
  const cleanBarcode = isBarcode ? missingQuery!.replace(/\s+/g, "") : "";

  const [productName, setProductName] = useState(
    !isBarcode && missingQuery ? missingQuery.trim() : "",
  );
  const [ingredientsText, setIngredientsText] = useState("");
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [runningOcr, setRunningOcr] = useState(false);
  const [hasOcrResult, setHasOcrResult] = useState(mode === "ocr");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRunningOcr(true);
    setOcrError(null);
    setOcrConfidence(null);
    setOcrProgress(0.1);
    setOcrStatus("Loading local OCR engine...");
    try {
      const result = await recognizeIngredientsLabel(file, (pct, status) => {
        setOcrProgress(pct);
        setOcrStatus(status);
      });
      setHasOcrResult(true);
      setOcrConfidence(result.confidence);
      setIngredientsText(result.text);
      if (!result.text) {
        setOcrError("No readable text was detected in that image. Type or edit the ingredients below.");
      }
    } catch (err) {
      setHasOcrResult(true);
      setOcrError(
        err instanceof Error
          ? `Could not read that image (${err.message}). Type or paste the ingredients below.`
          : "Could not read that image. Type or paste the ingredients below.",
      );
    } finally {
      setRunningOcr(false);
      setOcrStatus(null);
      e.target.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingredientsText.trim()) return;
    const product = buildOcrProduct({
      name: productName.trim() || (cleanBarcode ? `Product ${cleanBarcode}` : "Photographed product"),
      barcode: cleanBarcode || undefined,
      ingredientsText,
    });
    onUseProduct(product);
  };

  const offAddUrl = cleanBarcode
    ? `https://world.openfoodfacts.org/cgi/product.pl?code=${encodeURIComponent(cleanBarcode)}`
    : "https://world.openfoodfacts.org/cgi/product.pl";

  return (
    <section
      className="aisle-not-found-card"
      aria-label={mode === "not-found" ? "Product not in database" : "Photograph ingredients label"}
      data-testid={mode === "not-found" ? "not-found-screen" : "ocr-screen"}
    >
      <div className="aisle-not-found-card__head">
        <div>
          <div className="aisle-section-head" style={{ marginBottom: 8 }}>
            <span>{mode === "not-found" ? "Not in the database yet" : "Offline label reader"}</span>
          </div>
          <h2 className="aisle-not-found-card__title">
            {mode === "not-found"
              ? cleanBarcode
                ? `Barcode ${cleanBarcode} isn't on Open Food Facts yet`
                : `No Open Food Facts match for "${missingQuery}"`
              : "Photograph the ingredients label"}
          </h2>
          <p className="aisle-muted" style={{ margin: "6px 0 0" }}>
            Read the ingredients right on your device with offline OCR. The photo never leaves your browser.
          </p>
        </div>
        <button type="button" className="aisle-btn-ghost" onClick={onCancel}>
          Dismiss
        </button>
      </div>

      <div className="aisle-not-found-card__actions">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="aisle-sr-only"
          id="aisle-ocr-file-input"
          data-testid="ocr-file-input"
          onChange={handleFileChange}
        />
        <label
          htmlFor="aisle-ocr-file-input"
          className="aisle-scan-btn"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          {runningOcr ? <Loader2 size={18} className="aisle-spin" /> : <Camera size={18} />}
          <span>{runningOcr ? "Reading label..." : "Photograph the ingredients label"}</span>
        </label>

        {mode === "not-found" && (
          <a
            href={offAddUrl}
            target="_blank"
            rel="noreferrer"
            className="aisle-btn-ghost"
            data-testid="add-on-off-link"
          >
            <ExternalLink size={16} aria-hidden />
            <span>Add it on Open Food Facts</span>
          </a>
        )}

        {!hasOcrResult && !runningOcr && (
          <button
            type="button"
            className="aisle-btn-ghost"
            onClick={() => setHasOcrResult(true)}
          >
            <Upload size={16} aria-hidden />
            <span>Type ingredients instead</span>
          </button>
        )}
      </div>

      {runningOcr && (
        <div className="aisle-ocr-progress" role="status" aria-live="polite">
          <div className="aisle-ocr-progress__bar">
            <div className="aisle-ocr-progress__fill" style={{ width: `${Math.round(ocrProgress * 100)}%` }} />
          </div>
          <span className="aisle-muted">
            {ocrStatus} ({Math.round(ocrProgress * 100)}%)
          </span>
        </div>
      )}

      {ocrError && (
        <div className="aisle-error-banner" role="alert">
          {ocrError}
        </div>
      )}

      {(hasOcrResult || ingredientsText) && (
        <form className="aisle-ocr-form" onSubmit={handleSubmit} data-testid="ocr-review-form">
          <div>
            <label htmlFor="ocr-product-name" className="aisle-field-label">
              Product name (optional)
            </label>
            <input
              id="ocr-product-name"
              type="text"
              className="aisle-input"
              placeholder="e.g. Local bakery hazelnut spread"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
            />
          </div>

          <div>
            <div className="aisle-ocr-label-row">
              <label htmlFor="ocr-ingredients-text" className="aisle-field-label">
                Extracted ingredients (edit before asking)
              </label>
              {ocrConfidence != null && (
                <span className="aisle-pill-subtle">OCR confidence {ocrConfidence}%</span>
              )}
            </div>
            <textarea
              id="ocr-ingredients-text"
              className="aisle-textarea"
              rows={5}
              placeholder="Ingredients: Sugar, hazelnuts, milk powder..."
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              data-testid="ocr-textarea"
            />
          </div>

          <div className="aisle-ocr-form__foot">
            <button
              type="submit"
              className="aisle-btn-primary"
              disabled={!ingredientsText.trim() || runningOcr}
              data-testid="ocr-use-btn"
            >
              <Sparkles size={16} aria-hidden />
              <span>Check this label</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
