import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import type { ParseResult } from "@openuidev/lang-core";
import { ThemeProvider } from "@openuidev/react-ui";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Barcode,
  Camera,
  Check,
  History,
  ListChecks,
  Loader2,
  Moon,
  Plus,
  Search,
  Send,
  Sparkles,
  Sun,
  UserCheck,
  WifiOff,
} from "lucide-react";
import type { QuotaSnapshot } from "../functions/lib/quota";
import { BarcodeScannerModal } from "./components/BarcodeScanner";
import { OcrFallbackPanel } from "./components/OcrFallbackPanel";
import { OpenUiSourcePanel } from "./components/openui/OpenUiSourcePanel";
import { ProductCard } from "./components/ProductCard";
import { ProductThumb } from "./components/ProductThumb";
import { ProfileSheet } from "./components/ProfileSheet";
import { ShoppingListScreen } from "./components/ShoppingListScreen";
import { AisleRuntimeProvider } from "./lib/aisle-context";
import { askAisle, fetchQuota, type AskFallbackKind } from "./lib/ask-client";
import { loadHistory, recordScanHistory, saveHistory, type HistoryEntry } from "./lib/history";
import { library } from "./lib/library";
import { DEMO_PRODUCTS, fetchProductByBarcode, searchProductsByName, type ProductSummary } from "./lib/off";
import {
  DIET_OPTIONS,
  EU_ALLERGENS,
  isProfileConfigured,
  loadProfile,
  matchProductAgainstProfile,
  saveProfile,
  trimProfileForModel,
  type HouseholdProfile,
} from "./lib/profile";
import { suggestedQuestionsFor } from "./lib/recordings";
import {
  addToShoppingList,
  clearCheckedItems,
  loadShoppingList,
  removeShoppingItem,
  saveShoppingList,
  toggleShoppingItem,
  type AddToListInput,
  type ShoppingListItem,
} from "./lib/shopping-list";
import { makeAisleToolProvider } from "./lib/tools";

const THEME_KEY = "aisle:theme:v1";

function loadInitialTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage errors
  }
  return "light";
}

function formatModelLabel(model: string): string {
  return model.trim().replace(/-instruct$/i, "");
}

interface LookupErrorState {
  kind: "offline" | "off_down" | "generic";
  message: string;
}

export function App() {
  const [theme, setTheme] = useState<"light" | "dark">(loadInitialTheme);
  const [view, setView] = useState<"scanner" | "list">("scanner");
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine !== false,
  );

  const [profile, setProfile] = useState<HouseholdProfile>(loadProfile);
  const [profileOpen, setProfileOpen] = useState(false);

  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>(loadShoppingList);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [toast, setToast] = useState<string | null>(null);

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [comparePickerOpen, setComparePickerOpen] = useState(false);
  const [queryText, setQueryText] = useState("");
  const [searchResults, setSearchResults] = useState<ProductSummary[]>([]);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [productError, setProductError] = useState<LookupErrorState | null>(null);
  const [notFoundQuery, setNotFoundQuery] = useState<string | null>(null);
  const [ocrPanelOpen, setOcrPanelOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [questionInput, setQuestionInput] = useState("");
  const [activeQuestion, setActiveQuestion] = useState<string | null>(null);
  const [program, setProgram] = useState<string>("");
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [openUiOpen, setOpenUiOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [answerSource, setAnswerSource] = useState<"live" | "recorded" | null>(null);
  const [sourceNote, setSourceNote] = useState<string | null>(null);
  const [fallbackKind, setFallbackKind] = useState<AskFallbackKind | null>(null);

  const [quota, setQuota] = useState<QuotaSnapshot | null>(null);
  const [filterRefetchCount, setFilterRefetchCount] = useState(0);
  const [filterUsed, setFilterUsed] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoStripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    void fetchQuota().then((q) => {
      if (q) setQuota(q);
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const updateProfile = useCallback((next: HouseholdProfile) => {
    setProfile(next);
    saveProfile(next);
  }, []);

  const handleAddToList = useCallback(
    (input: AddToListInput) => {
      setShoppingList((prev) => {
        const next = addToShoppingList(prev, input);
        saveShoppingList(next);
        return next;
      });
      showToast(`Added ${input.name} to shopping list`);
    },
    [showToast],
  );

  const isInShoppingList = useCallback(
    (codeOrName: string) => {
      const needle = codeOrName.trim().toLowerCase();
      if (!needle) return false;
      return shoppingList.some(
        (item) =>
          item.code.toLowerCase() === needle ||
          item.id.toLowerCase() === needle ||
          item.name.toLowerCase() === needle,
      );
    },
    [shoppingList],
  );

  const clearAnswer = useCallback(() => {
    abortRef.current?.abort();
    setActiveQuestion(null);
    setProgram("");
    setParseResult(null);
    setOpenUiOpen(false);
    setIsStreaming(false);
    setAnswerSource(null);
    setSourceNote(null);
    setFallbackKind(null);
    setFilterRefetchCount(0);
    setFilterUsed(false);
  }, []);

  const attachProduct = useCallback(
    (loaded: ProductSummary, asCompare: boolean) => {
      clearAnswer();
      setView("scanner");
      setSearchResults([]);
      setProductError(null);
      setNotFoundQuery(null);
      setOcrPanelOpen(false);
      setHistory((prev) => {
        const next = recordScanHistory(prev, loaded);
        saveHistory(next);
        return next;
      });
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

  const classifyLookupError = useCallback((err: unknown): LookupErrorState => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return {
        kind: "offline",
        message: "You are offline. Use recent scans, recorded demo products, or photograph the ingredients label instead.",
      };
    }
    const msg = err instanceof Error ? err.message : "Could not load product from Open Food Facts.";
    if (/5\d\d|returned 5|network|failed to fetch|load failed/i.test(msg)) {
      return {
        kind: "off_down",
        message: `Open Food Facts is unreachable right now (${msg}). You can photograph the ingredients label or try a recorded demo product.`,
      };
    }
    return { kind: "generic", message: msg };
  }, []);

  const loadBarcode = useCallback(
    async (barcode: string, asCompare = comparePickerOpen) => {
      const clean = barcode.replace(/\s+/g, "");
      setView("scanner");
      setLoadingProduct(true);
      setProductError(null);
      setNotFoundQuery(null);
      setOcrPanelOpen(false);
      try {
        const found = await fetchProductByBarcode(clean);
        if (!found) {
          setNotFoundQuery(clean);
          return;
        }
        attachProduct(found, asCompare);
      } catch (err) {
        setProductError(classifyLookupError(err));
      } finally {
        setLoadingProduct(false);
      }
    },
    [attachProduct, classifyLookupError, comparePickerOpen],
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
    setNotFoundQuery(null);
    setOcrPanelOpen(false);
    setSearchResults([]);
    try {
      const hits = await searchProductsByName(q);
      if (!hits.length) {
        setNotFoundQuery(q);
      } else if (hits.length === 1) {
        attachProduct(hits[0], comparePickerOpen);
      } else {
        setSearchResults(hits);
      }
    } catch (err) {
      setProductError(classifyLookupError(err));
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
      setParseResult(null);
      setIsStreaming(true);
      setAnswerSource(null);
      setSourceNote(null);
      setFallbackKind(null);
      setFilterRefetchCount(0);
      setFilterUsed(false);

      const liveEnabled = quota ? quota.live : true;
      const res = await askAisle({
        question: trimmed,
        products,
        profile: trimProfileForModel(profile),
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
      setFallbackKind(res.fallbackKind ?? null);
    },
    [products, profile, quota],
  );

  const handleQuestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askQuestion(questionInput);
  };

  const toolProvider = useMemo(
    () =>
      makeAisleToolProvider(
        fetch,
        (toolName) => {
          if (toolName === "similar") {
            setFilterRefetchCount((n) => n + 1);
          }
        },
        handleAddToList,
      ),
    [handleAddToList],
  );

  const runtimeValue = useMemo(
    () => ({
      filterRefetchCount,
      filterUsed,
      markFilterUsed: () => setFilterUsed(true),
      onOpenBarcode: (code: string) => void loadBarcode(code, false),
      onAddToList: handleAddToList,
      isInShoppingList,
    }),
    [filterRefetchCount, filterUsed, handleAddToList, isInShoppingList, loadBarcode],
  );

  const suggestions = useMemo(() => suggestedQuestionsFor(products), [products]);

  const profileCount =
    profile.allergies.length + profile.diets.length + profile.avoidWords.length;

  const statusLine = !isOnline
    ? "Offline · demo answers"
    : quota
      ? quota.live
        ? `Live · ${formatModelLabel(quota.model)} · ${quota.hourLeft} left this hour`
        : "Demo answers (live model resting)"
      : "Checking status…";

  const statementCount = parseResult?.meta.statementCount ?? 0;
  const householdConfigured = isProfileConfigured(profile);

  const goHome = () => {
    clearAnswer();
    setView("scanner");
    setProducts([]);
    setComparePickerOpen(false);
    setSearchResults([]);
    setProductError(null);
    setNotFoundQuery(null);
    setOcrPanelOpen(false);
  };

  return (
    <ThemeProvider mode={theme}>
      <div className="aisle-shell">
        <header className="aisle-header">
          <div className="aisle-header__brand">
            {(products.length > 0 || view === "list") && (
              <button
                type="button"
                className="aisle-icon-btn"
                onClick={goHome}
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

          <nav className="aisle-header__nav" aria-label="App navigation">
            <button
              type="button"
              className={view === "list" ? "aisle-nav-btn is-active" : "aisle-nav-btn"}
              onClick={() => setView((v) => (v === "list" ? "scanner" : "list"))}
              data-testid="nav-list-btn"
            >
              <ListChecks size={16} aria-hidden />
              <span>List ({shoppingList.length})</span>
            </button>

            <button
              type="button"
              className={isProfileConfigured(profile) ? "aisle-nav-btn is-configured" : "aisle-nav-btn"}
              onClick={() => setProfileOpen(true)}
              data-testid="nav-profile-btn"
            >
              <UserCheck size={16} aria-hidden />
              <span>
                Profile{profileCount > 0 ? ` (${profileCount})` : ""}
              </span>
            </button>

            <button
              type="button"
              className="aisle-icon-btn"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              title={theme === "light" ? "Dark theme" : "Light theme"}
              data-testid="theme-toggle-btn"
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>

            <div className="aisle-status-pill" data-testid="quota-status" title="Live OpenUI model quota">
              <span
                className={`aisle-dot ${!isOnline || quota?.live === false ? "is-off" : "is-live"}`}
              />
              <span>{statusLine}</span>
            </div>
          </nav>
        </header>

        {!isOnline && (
          <div className="aisle-notice-banner is-warning" role="status" data-testid="offline-banner">
            <WifiOff size={18} aria-hidden />
            <span>
              You&apos;re offline. Cached scans, recorded answers, and label-photo OCR still work without internet.
            </span>
          </div>
        )}

        <main className="aisle-main">
          {view === "list" ? (
            <ShoppingListScreen
              items={shoppingList}
              profile={profile}
              onToggle={(id) => {
                setShoppingList((prev) => {
                  const next = toggleShoppingItem(prev, id);
                  saveShoppingList(next);
                  return next;
                });
              }}
              onRemove={(id) => {
                setShoppingList((prev) => {
                  const next = removeShoppingItem(prev, id);
                  saveShoppingList(next);
                  return next;
                });
              }}
              onClearChecked={() => {
                setShoppingList((prev) => {
                  const next = clearCheckedItems(prev);
                  saveShoppingList(next);
                  return next;
                });
              }}
              onOpenItem={(item) => {
                if (item.product) {
                  attachProduct(item.product, false);
                } else if (/^\d{6,14}$/.test(item.code)) {
                  void loadBarcode(item.code, false);
                }
              }}
              onBack={() => setView("scanner")}
            />
          ) : (
            <>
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
                      data-testid="open-scanner-btn"
                    >
                      <Barcode size={22} aria-hidden />
                      <span>{comparePickerOpen ? "Scan product to compare" : "Scan a barcode"}</span>
                    </button>

                    <button
                      type="button"
                      className="aisle-btn-ghost aisle-photo-btn"
                      onClick={() => {
                        setNotFoundQuery(null);
                        setProductError(null);
                        setOcrPanelOpen((v) => !v);
                      }}
                      data-testid="open-ocr-btn"
                    >
                      <Camera size={18} aria-hidden />
                      <span>Photo label</span>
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

                  {loadingProduct && (
                    <div className="aisle-skeleton" aria-label="Looking up product">
                      <div className="aisle-skeleton__bar is-lg" />
                      <div className="aisle-skeleton__bar is-md" />
                    </div>
                  )}

                  {productError && (
                    <div className="aisle-error-banner" role="alert" data-testid={`lookup-error-${productError.kind}`}>
                      <p style={{ margin: "0 0 10px" }}>{productError.message}</p>
                      <div className="aisle-error-actions">
                        <button
                          type="button"
                          className="aisle-btn-ghost"
                          onClick={() => {
                            setProductError(null);
                            setOcrPanelOpen(true);
                          }}
                        >
                          <Camera size={16} aria-hidden />
                          <span>Photograph ingredients label</span>
                        </button>
                        <button
                          type="button"
                          className="aisle-btn-ghost"
                          onClick={() => {
                            setProductError(null);
                            demoStripRef.current?.scrollIntoView({ behavior: "smooth" });
                          }}
                        >
                          <span>Use recorded demo products below</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {notFoundQuery && (
                    <OcrFallbackPanel
                      mode="not-found"
                      missingQuery={notFoundQuery}
                      onUseProduct={(p) => attachProduct(p, comparePickerOpen)}
                      onCancel={() => setNotFoundQuery(null)}
                    />
                  )}

                  {ocrPanelOpen && !notFoundQuery && (
                    <OcrFallbackPanel
                      mode="ocr"
                      missingQuery={queryText.trim() || undefined}
                      onUseProduct={(p) => attachProduct(p, comparePickerOpen)}
                      onCancel={() => setOcrPanelOpen(false)}
                    />
                  )}

                  {searchResults.length > 0 && (
                    <div className="aisle-search-results" data-testid="search-results">
                      <div className="aisle-section-kicker">Pick a product</div>
                      <div className="aisle-search-results__grid">
                        {searchResults.map((hit) => {
                          const match = matchProductAgainstProfile(hit, profile);
                          const inList = isInShoppingList(hit.code);
                          return (
                            <div key={hit.code} className="aisle-product-row-wrap">
                              <button
                                type="button"
                                className="aisle-product-row"
                                onClick={() => attachProduct(hit, comparePickerOpen)}
                              >
                                <ProductThumb
                                  src={hit.imageUrl}
                                  name={hit.name}
                                  category={hit.primaryCategory}
                                  source={hit.source}
                                  size="sm"
                                />
                                <div className="aisle-product-row__info">
                                  <div className="aisle-product-row__name">{hit.name}</div>
                                  <div className="aisle-product-row__meta">
                                    {hit.brand} {hit.quantity ? `· ${hit.quantity}` : ""}
                                  </div>
                                </div>
                                {match.configured && (
                                  <span className={`aisle-profile-dot is-${match.status}`} title={match.headline}>
                                    {match.status === "red" ? "Alert" : match.status === "amber" ? "Check" : "Clear"}
                                  </span>
                                )}
                                {hit.nutriscore && (
                                  <span className={`aisle-ns aisle-ns--${hit.nutriscore}`}>
                                    {hit.nutriscore.toUpperCase()}
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                className={inList ? "aisle-row-add-btn is-added" : "aisle-row-add-btn"}
                                onClick={() =>
                                  handleAddToList({
                                    code: hit.code,
                                    name: hit.name,
                                    brand: hit.brand,
                                    quantity: hit.quantity,
                                    category: hit.primaryCategory,
                                    product: hit,
                                  })
                                }
                              >
                                {inList ? <Check size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
                                <span>{inList ? "In list" : "List"}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="aisle-demo-strip" ref={demoStripRef}>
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

                  {householdConfigured && (
                    <div className="aisle-household-row" data-testid="home-household-row">
                      <div className="aisle-household-row__head">
                        <span className="aisle-section-kicker">
                          <UserCheck size={13} aria-hidden style={{ verticalAlign: "-2px", marginRight: 5 }} />
                          Your household{profile.names.trim() ? ` · ${profile.names.trim()}` : ""}
                        </span>
                        <button
                          type="button"
                          className="aisle-link-btn aisle-household-row__edit"
                          onClick={() => setProfileOpen(true)}
                        >
                          Edit
                        </button>
                      </div>
                      <div className="aisle-household-row__chips">
                        {profile.allergies.map((id) => {
                          const label = EU_ALLERGENS.find((a) => a.id === id)?.label ?? id;
                          return (
                            <span key={`a-${id}`} className="aisle-tag aisle-tag--allergen">
                              No {label.toLowerCase()}
                            </span>
                          );
                        })}
                        {profile.diets.map((id) => {
                          const label = DIET_OPTIONS.find((d) => d.id === id)?.label ?? id;
                          return (
                            <span key={`d-${id}`} className="aisle-tag aisle-tag--diet">
                              {label}
                            </span>
                          );
                        })}
                        {profile.avoidWords.map((word) => (
                          <span key={`w-${word}`} className="aisle-tag aisle-tag--trace">
                            Avoid: {word}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {history.length > 0 && (
                    <div className="aisle-history-strip" data-testid="history-strip">
                      <div className="aisle-section-kicker">
                        <History size={13} aria-hidden style={{ verticalAlign: "-2px", marginRight: 5 }} />
                        Recent scans ({history.length})
                      </div>
                      <div className="aisle-history-strip__grid">
                        {history.map((entry) => {
                          const match = matchProductAgainstProfile(entry.product, profile);
                          return (
                            <button
                              key={entry.code}
                              type="button"
                              className="aisle-history-chip"
                              data-testid={`history-${entry.code}`}
                              onClick={() => attachProduct(entry.product, comparePickerOpen)}
                            >
                              <ProductThumb
                                src={entry.imageUrl}
                                name={entry.name}
                                category={entry.product.primaryCategory}
                                source={entry.source}
                                size="xs"
                              />
                              <div className="aisle-history-chip__body">
                                <span className="aisle-history-chip__name">{entry.name}</span>
                                <span className="aisle-history-chip__meta">
                                  {entry.brand}
                                  {entry.nutriscore ? ` · ${entry.nutriscore.toUpperCase()}` : ""}
                                  {entry.source === "ocr" ? " · OCR" : ""}
                                </span>
                                {match.configured && (
                                  <span className={`aisle-profile-dot is-${match.status}`}>
                                    {match.status === "red" ? "Alert" : match.status === "amber" ? "Traces" : "OK"}
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {history.length === 0 && !comparePickerOpen && (
                    <p className="aisle-how-it-works" data-testid="how-it-works-line">
                      How it works: scan → tap a question → the screen is built for that question
                    </p>
                  )}
                </section>
              )}

              {/* Product view + Question chips + Screen Answer (2-column on desktop) */}
              {products.length > 0 && (
                <div className="aisle-workspace">
                  <div className="aisle-workspace__left">
                    <div className={products.length > 1 ? "aisle-cards-pair" : "aisle-cards-single"}>
                      <ProductCard
                        product={products[0]}
                        role={products.length > 1 ? "A" : undefined}
                        profile={profile}
                        inList={isInShoppingList(products[0].code)}
                        comparingActive={products.length > 1}
                        onCompare={() => setComparePickerOpen((v) => !v)}
                        onOpenProfile={() => setProfileOpen(true)}
                        onAddToList={() =>
                          handleAddToList({
                            code: products[0].code,
                            name: products[0].name,
                            brand: products[0].brand,
                            quantity: products[0].quantity,
                            category: products[0].primaryCategory,
                            product: products[0],
                          })
                        }
                      />
                      {products[1] && (
                        <ProductCard
                          product={products[1]}
                          role="B"
                          profile={profile}
                          inList={isInShoppingList(products[1].code)}
                          comparingActive
                          onOpenProfile={() => setProfileOpen(true)}
                          onAddToList={() =>
                            handleAddToList({
                              code: products[1].code,
                              name: products[1].name,
                              brand: products[1].brand,
                              quantity: products[1].quantity,
                              category: products[1].primaryCategory,
                              product: products[1],
                            })
                          }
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
                      <div className="aisle-section-kicker">Ask about this product</div>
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
                  </div>

                  <div className="aisle-workspace__right">
                    {activeQuestion || program ? (
                      <section className="aisle-answer-screen" aria-live="polite" data-testid="answer-screen">
                        <div className="aisle-answer-screen__meta">
                          <span className="aisle-answer-screen__q">{activeQuestion}</span>
                        </div>

                        <OpenUiSourcePanel
                          program={program}
                          isStreaming={isStreaming}
                          statementCount={statementCount}
                          answerSource={answerSource}
                          sourceNote={sourceNote}
                          open={openUiOpen}
                          onToggle={() => setOpenUiOpen((v) => !v)}
                        />

                        {answerSource === "recorded" && fallbackKind && fallbackKind !== "live_off" && sourceNote && (
                          <div className="aisle-notice-banner is-warning" data-testid={`ask-fallback-${fallbackKind}`}>
                            <AlertTriangle size={16} aria-hidden />
                            <span style={{ flex: 1 }}>{sourceNote}</span>
                            <button
                              type="button"
                              className="aisle-link-btn"
                              onClick={() => {
                                goHome();
                                setOcrPanelOpen(true);
                              }}
                            >
                              Photo label
                            </button>
                          </div>
                        )}

                        <div className="aisle-answer-screen__body">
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
                                onParseResult={setParseResult}
                                toolProvider={toolProvider}
                              />
                            </AisleRuntimeProvider>
                          )}
                        </div>
                      </section>
                    ) : (
                      <div className="aisle-answer-placeholder" aria-hidden>
                        <Sparkles size={22} className="aisle-answer-placeholder__icon" />
                        <p className="aisle-answer-placeholder__title">Tap a question to build a screen</p>
                        <p className="aisle-answer-placeholder__sub">
                          Allergen verdicts, unit-price calculators, additive cards, and zero-call Open Food Facts filters stream straight into OpenUI.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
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

      {toast && (
        <div className="aisle-toast" role="status" data-testid="aisle-toast">
          <Check size={16} aria-hidden />
          <span>{toast}</span>
        </div>
      )}

      <ProfileSheet
        open={profileOpen}
        profile={profile}
        onChange={updateProfile}
        onClose={() => setProfileOpen(false)}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setScannerOpen(false);
          void loadBarcode(code, comparePickerOpen);
        }}
        onPhotoFallback={() => {
          setOcrPanelOpen(true);
        }}
      />
    </ThemeProvider>
  );
}
export default App;
