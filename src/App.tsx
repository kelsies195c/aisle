import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { ThemeProvider } from "@openuidev/react-ui";
import { ArrowLeft, ArrowLeftRight, Barcode, Loader2, Search, Send, Sparkles } from "lucide-react";
import type { QuotaSnapshot } from "../functions/lib/quota";
import { BarcodeScannerModal } from "./components/BarcodeScanner";
import { ProductCard } from "./components/ProductCard";
import { AisleRuntimeProvider } from "./lib/aisle-context";
import { askAisle, fetchQuota } from "./lib/ask-client";
import { library } from "./lib/library";
import { DEMO_PRODUCTS, fetchProductByBarcode, searchProductsByName, type ProductSummary } from "./lib/off";
import { suggestedQuestionsFor } from "./lib/recordings";
import { makeAisleToolProvider } from "./lib/tools";

export function App() {
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [comparePickerOpen, setComparePickerOpen] = useState(false);
  const [queryText, setQueryText] = useState("");
  const [searchResults, setSearchResults] = useState<ProductSummary[]>([]);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [productError, setProductError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [questionInput, setQuestionInput] = useState("");
  const [activeQuestion, setActiveQuestion] = useState<string | null>(null);
  const [program, setProgram] = useState<string>("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [answerSource, setAnswerSource] = useState<"live" | "recorded" | null>(null);
  const [sourceNote, setSourceNote] = useState<string | null>(null);

  const [quota, setQuota] = useState<QuotaSnapshot | null>(null);
  const [filterRefetchCount, setFilterRefetchCount] = useState(0);
  const [filterUsed, setFilterUsed] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void fetchQuota().then((q) => {
      if (q) setQuota(q);
    });
  }, []);

  const clearAnswer = useCallback(() => {
    abortRef.current?.abort();
    setActiveQuestion(null);
    setProgram("");
    setIsStreaming(false);
    setAnswerSource(null);
    setSourceNote(null);
    setFilterRefetchCount(0);
    setFilterUsed(false);
  }, []);

  const attachProduct = useCallback(
    (loaded: ProductSummary, asCompare: boolean) => {
      clearAnswer();
      setSearchResults([]);
      setProductError(null);
      if (asCompare && products.length >= 1) {
        setProducts([products[0], loaded]);
        setComparePickerOpen(false);
      } else {
        setProducts([loaded]);
        setComparePickerOpen(false);
      }
    },
    [clearAnswer, products],
  );

  const loadBarcode = useCallback(
    async (barcode: string, asCompare = comparePickerOpen) => {
      const clean = barcode.replace(/\s+/g, "");
      setLoadingProduct(true);
      setProductError(null);
      try {
        const found = await fetchProductByBarcode(clean);
        if (!found) {
          setProductError(`No product found for barcode ${clean} on Open Food Facts.`);
          return;
        }
        attachProduct(found, asCompare);
      } catch (err) {
        setProductError(err instanceof Error ? err.message : "Could not load product from Open Food Facts.");
      } finally {
        setLoadingProduct(false);
      }
    },
    [attachProduct, comparePickerOpen],
  );

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryText.trim();
    if (!q) return;
    if (/^\d{6,14}$/.test(q.replace(/\s+/g, ""))) {
      await loadBarcode(q, comparePickerOpen);
      return;
    }
    setLoadingProduct(true);
    setProductError(null);
    setSearchResults([]);
    try {
      const hits = await searchProductsByName(q);
      if (!hits.length) {
        setProductError(`No Open Food Facts matches for "${q}". Try a barcode or brand name.`);
      } else if (hits.length === 1) {
        attachProduct(hits[0], comparePickerOpen);
      } else {
        setSearchResults(hits);
      }
    } catch (err) {
      setProductError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setLoadingProduct(false);
    }
  };

  const askQuestion = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed || products.length === 0) return;

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setActiveQuestion(trimmed);
      setQuestionInput(trimmed);
      setProgram("");
      setIsStreaming(true);
      setAnswerSource(null);
      setSourceNote(null);
      setFilterRefetchCount(0);
      setFilterUsed(false);

      const liveEnabled = quota ? quota.live : true;
      const res = await askAisle({
        question: trimmed,
        products,
        liveEnabled,
        signal: ctrl.signal,
        onPartial: (partial) => setProgram(partial),
        onQuotaLeft: (left) => {
          setQuota((prev) => (prev ? { ...prev, hourLeft: left } : prev));
        },
      });

      if (ctrl.signal.aborted) return;
      setIsStreaming(false);
      setAnswerSource(res.source);
      setSourceNote(res.reason ?? null);
    },
    [products, quota],
  );

  const handleQuestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askQuestion(questionInput);
  };

  const toolProvider = useMemo(
    () =>
      makeAisleToolProvider(fetch, (toolName) => {
        if (toolName === "similar") {
          setFilterRefetchCount((n) => n + 1);
        }
      }),
    [],
  );

  const runtimeValue = useMemo(
    () => ({
      filterRefetchCount,
      filterUsed,
      markFilterUsed: () => setFilterUsed(true),
      onOpenBarcode: (code: string) => void loadBarcode(code, false),
    }),
    [filterRefetchCount, filterUsed, loadBarcode],
  );

  const suggestions = useMemo(() => suggestedQuestionsFor(products), [products]);

  const statusLine = quota
    ? quota.live
      ? `live · ${quota.model} · ${quota.hourLeft} left this hour`
      : `recorded mode · AISLE_LIVE=0`
    : "connecting…";

  return (
    <ThemeProvider mode="light">
      <div className="aisle-shell">
        <header className="aisle-header">
          <div className="aisle-header__brand">
            {products.length > 0 && (
              <button
                type="button"
                className="aisle-icon-btn"
                onClick={() => {
                  clearAnswer();
                  setProducts([]);
                  setComparePickerOpen(false);
                  setSearchResults([]);
                  setProductError(null);
                }}
                aria-label="Back to home"
              >
                <ArrowLeft size={20} />
              </button>
            )}
            <span className="aisle-logo" aria-hidden>
              🛒
            </span>
            <div>
              <h1 className="aisle-title">Aisle</h1>
              <p className="aisle-subtitle">Scan a product. Tap a question. Get the right screen.</p>
            </div>
          </div>

          <div className="aisle-status-pill" data-testid="quota-status" title="Live OpenUI model quota">
            <span className={`aisle-dot ${quota?.live === false ? "is-off" : "is-live"}`} />
            <span>{statusLine}</span>
          </div>
        </header>

        <main className="aisle-main">
          {/* Scanner + search bar (shown on Home or while picking a second product to compare) */}
          {(products.length === 0 || comparePickerOpen) && (
            <section className="aisle-finder" aria-label="Find a product">
              {comparePickerOpen && products[0] && (
                <div className="aisle-compare-banner">
                  <span>
                    Compare <strong>{products[0].name}</strong> with another product:
                  </span>
                  <button
                    type="button"
                    className="aisle-btn-ghost"
                    onClick={() => setComparePickerOpen(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}

              <div className="aisle-finder__controls">
                <button
                  type="button"
                  className="aisle-scan-btn"
                  onClick={() => setScannerOpen(true)}
                >
                  <Barcode size={22} aria-hidden />
                  <span>{comparePickerOpen ? "Scan product to compare" : "Scan a barcode"}</span>
                </button>

                <form className="aisle-search-form" onSubmit={handleLookupSubmit}>
                  <input
                    type="search"
                    className="aisle-input"
                    placeholder="Barcode (e.g. 3017620422003) or product name"
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    aria-label="Barcode or product name"
                  />
                  <button
                    type="submit"
                    className="aisle-search-btn"
                    disabled={loadingProduct || !queryText.trim()}
                    aria-label="Look up product"
                  >
                    {loadingProduct ? <Loader2 size={18} className="aisle-spin" /> : <Search size={18} />}
                    <span>Look up</span>
                  </button>
                </form>
              </div>

              {productError && (
                <div className="aisle-error-banner" role="alert">
                  {productError}
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="aisle-search-results">
                  <div className="aisle-section-kicker">Pick a product</div>
                  <div className="aisle-search-results__grid">
                    {searchResults.map((hit) => (
                      <button
                        key={hit.code}
                        type="button"
                        className="aisle-product-row"
                        onClick={() => attachProduct(hit, comparePickerOpen)}
                      >
                        {hit.imageUrl ? (
                          <img src={hit.imageUrl} alt="" className="aisle-product-row__img" />
                        ) : (
                          <div className="aisle-product-row__img aisle-product-row__img--empty">🛒</div>
                        )}
                        <div className="aisle-product-row__info">
                          <div className="aisle-product-row__name">{hit.name}</div>
                          <div className="aisle-product-row__meta">
                            {hit.brand} {hit.quantity ? `· ${hit.quantity}` : ""}
                          </div>
                        </div>
                        {hit.nutriscore && (
                          <span className={`aisle-ns aisle-ns--${hit.nutriscore}`}>
                            {hit.nutriscore.toUpperCase()}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="aisle-demo-strip">
                <div className="aisle-section-kicker">
                  {comparePickerOpen ? "Or pick a demo product to compare" : "Try a demo grocery product"}
                </div>
                <div className="aisle-demo-strip__grid">
                  {DEMO_PRODUCTS.map((demo) => (
                    <button
                      key={demo.barcode}
                      type="button"
                      className="aisle-demo-chip"
                      data-testid={`demo-${demo.barcode}`}
                      disabled={loadingProduct}
                      onClick={() => void loadBarcode(demo.barcode, comparePickerOpen)}
                    >
                      <span className="aisle-demo-chip__cat">{demo.categoryLabel}</span>
                      <span className="aisle-demo-chip__name">{demo.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Product view + Question chips + Screen Answer */}
          {products.length > 0 && (
            <div className="aisle-workspace">
              <div className={products.length > 1 ? "aisle-cards-pair" : "aisle-cards-single"}>
                <ProductCard
                  product={products[0]}
                  role={products.length > 1 ? "A" : undefined}
                  comparingActive={products.length > 1}
                  onCompare={() => setComparePickerOpen((v) => !v)}
                />
                {products[1] && (
                  <ProductCard
                    product={products[1]}
                    role="B"
                    comparingActive
                    onRemove={() => {
                      clearAnswer();
                      setProducts([products[0]]);
                    }}
                  />
                )}
              </div>

              {products.length === 1 && !comparePickerOpen && (
                <div className="aisle-compare-inline">
                  <button
                    type="button"
                    className="aisle-compare-inline__btn"
                    onClick={() => setComparePickerOpen(true)}
                  >
                    <ArrowLeftRight size={16} aria-hidden />
                    <span>Add a second product to compare side-by-side</span>
                  </button>
                </div>
              )}

              <section className="aisle-ask-section" aria-label="Ask about this product">
                <div className="aisle-question-chips" data-testid="question-chips">
                  {suggestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className={activeQuestion === q ? "aisle-q-chip is-selected" : "aisle-q-chip"}
                      onClick={() => void askQuestion(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>

                <form className="aisle-ask-form" onSubmit={handleQuestionSubmit}>
                  <input
                    type="text"
                    maxLength={400}
                    className="aisle-input"
                    placeholder="Ask anything about ingredients, sugar, additives, price…"
                    value={questionInput}
                    onChange={(e) => setQuestionInput(e.target.value)}
                    aria-label="Ask a question about this product"
                  />
                  <button
                    type="submit"
                    className="aisle-ask-btn"
                    disabled={!questionInput.trim() || isStreaming}
                  >
                    {isStreaming ? <Loader2 size={18} className="aisle-spin" /> : <Send size={18} />}
                    <span>Ask</span>
                  </button>
                </form>
              </section>

              {(activeQuestion || program) && (
                <section className="aisle-answer-screen" aria-live="polite" data-testid="answer-screen">
                  <div className="aisle-answer-screen__meta">
                    <span className="aisle-answer-screen__q">{activeQuestion}</span>
                    {answerSource === "recorded" && (
                      <span className="aisle-source-badge is-recorded" data-testid="recorded-badge" title={sourceNote ?? undefined}>
                        recorded answer
                      </span>
                    )}
                    {answerSource === "live" && (
                      <span className="aisle-source-badge is-live">
                        <Sparkles size={12} aria-hidden /> live OpenUI screen
                      </span>
                    )}
                    {isStreaming && (
                      <span className="aisle-source-badge is-streaming">
                        <Loader2 size={12} className="aisle-spin" /> streaming…
                      </span>
                    )}
                  </div>

                  {isStreaming && !program.trim() ? (
                    <div className="aisle-skeleton" aria-label="Building answer screen">
                      <div className="aisle-skeleton__bar is-lg" />
                      <div className="aisle-skeleton__bar is-md" />
                      <div className="aisle-skeleton__bar is-sm" />
                    </div>
                  ) : (
                    <AisleRuntimeProvider value={runtimeValue}>
                      <Renderer
                        response={program || null}
                        library={library}
                        isStreaming={isStreaming}
                        toolProvider={toolProvider}
                      />
                    </AisleRuntimeProvider>
                  )}
                </section>
              )}
            </div>
          )}
        </main>

        <footer className="aisle-footer">
          Data from{" "}
          <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">
            Open Food Facts
          </a>{" "}
          (ODbL) · Label facts only — not medical or dietary advice.
        </footer>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setScannerOpen(false);
          void loadBarcode(code, comparePickerOpen);
        }}
      />
    </ThemeProvider>
  );
}
export default App;
