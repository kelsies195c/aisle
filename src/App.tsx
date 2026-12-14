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
  ListChecks,
  Loader2,
  Moon,
  Plus,
  Search,
  Send,
  Sun,
  UserCheck,
  WifiOff,
} from "lucide-react";
import type { QuotaSnapshot } from "../functions/lib/quota";
import { BarcodeScannerModal } from "./components/BarcodeScanner";
import { OcrFallbackPanel } from "./components/OcrFallbackPanel";
import { OpenUiCodeBox, OpenUiStatusBar } from "./components/openui/OpenUiSourcePanel";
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

interface LookupErrorState {
  kind: "offline" | "off_down" | "generic";
  message: string;
}

function ShelfThumb({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="aisle-thumb__initials" aria-hidden>
        {alt
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0] ?? "")
          .join("")
          .toUpperCase()}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className="aisle-shelf-item__img"
      loading="eager"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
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
  const [elapsedSec, setElapsedSec] = useState<number | null>(null);

  const [quota, setQuota] = useState<QuotaSnapshot | null>(null);
  const [filterRefetchCount, setFilterRefetchCount] = useState(0);
  const [filterUsed, setFilterUsed] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const askStartedRef = useRef<number>(0);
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
    setElapsedSec(null);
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
        message: "You are offline. Try a recent scan, a demo shelf product, or photograph the ingredients label.",
      };
    }
    const msg = err instanceof Error ? err.message : "Could not load product from Open Food Facts.";
    if (/5\d\d|returned 5|network|failed to fetch|load failed/i.test(msg)) {
      return {
        kind: "off_down",
        message: `Open Food Facts is unreachable right now (${msg}). Photograph the ingredients label or pick a demo product below.`,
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

      askStartedRef.current = performance.now();
      setActiveQuestion(trimmed);
      setQuestionInput(trimmed);
      setProgram("");
      setParseResult(null);
      setIsStreaming(true);
      setAnswerSource(null);
      setSourceNote(null);
      setFallbackKind(null);
      setElapsedSec(null);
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
      setElapsedSec(Math.max(0.1, (performance.now() - askStartedRef.current) / 1000));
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
      products,
      filterRefetchCount,
      filterUsed,
      markFilterUsed: () => setFilterUsed(true),
      onOpenBarcode: (code: string) => void loadBarcode(code, false),
      onAddToList: handleAddToList,
      isInShoppingList,
    }),
    [products, filterRefetchCount, filterUsed, handleAddToList, isInShoppingList, loadBarcode],
  );

  const suggestions = useMemo(() => suggestedQuestionsFor(products), [products]);

  const profileCount =
    profile.allergies.length + profile.diets.length + profile.avoidWords.length;

  const statusLine = !isOnline
    ? "Offline, demo answers"
    : quota
      ? quota.live
        ? `Live model, ${quota.hourLeft} questions left this hour`
        : "Demo answers, live model resting"
      : "Checking status...";

  const statementCount = parseResult?.meta.statementCount ?? 0;
  const householdConfigured = isProfileConfigured(profile);
  const showSourceDock = Boolean(products.length > 0 && (activeQuestion || program) && openUiOpen);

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
      <div className={showSourceDock ? "aisle-shell has-source-dock" : "aisle-shell"}>
        <header className="aisle-header">
          <div className="aisle-header__brand">
            {(products.length > 0 || view === "list") && (
              <button
                type="button"
                className="aisle-icon-btn"
                onClick={goHome}
                aria-label="Back to home"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <h1 className="aisle-title">Aisle</h1>
          </div>

          <nav className="aisle-header__nav" aria-label="App navigation">
            <button
              type="button"
              className={view === "list" ? "aisle-nav-btn is-active" : "aisle-nav-btn"}
              onClick={() => setView((v) => (v === "list" ? "scanner" : "list"))}
              data-testid="nav-list-btn"
            >
              <ListChecks size={15} aria-hidden />
              <span>List {shoppingList.length}</span>
            </button>

            <button
              type="button"
              className={isProfileConfigured(profile) ? "aisle-nav-btn is-configured" : "aisle-nav-btn"}
              onClick={() => setProfileOpen(true)}
              data-testid="nav-profile-btn"
            >
              <UserCheck size={15} aria-hidden />
              <span>
                Household{profileCount > 0 ? ` (${profileCount})` : ""}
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
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            <span className="aisle-header__status" data-testid="quota-status">
              {statusLine}
            </span>
          </nav>
        </header>

        {!isOnline && (
          <div className="aisle-notice-banner is-warning" role="status" data-testid="offline-banner">
            <WifiOff size={18} aria-hidden />
            <span>
              You are offline. Cached scans, demo answers, and label-photo OCR still work without internet.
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

                  <div className="aisle-finder__top">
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

                      <form className="aisle-search-form" onSubmit={handleLookupSubmit}>
                        <input
                          type="search"
                          className="aisle-input"
                          placeholder="Type a barcode or name"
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
                    </div>

                    {!comparePickerOpen && (
                      <p className="aisle-how-it-works" data-testid="how-it-works-line">
                        Scan a product, tap a question, and Aisle builds the screen for that question.
                      </p>
                    )}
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
                          <span>Use demo shelf below</span>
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
                      <div className="aisle-section-head">Pick a product</div>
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
                                    {hit.brand}
                                    {hit.quantity ? `, ${hit.quantity}` : ""}
                                  </div>
                                </div>
                                {match.configured && (
                                  <span
                                    className={`aisle-tag ${
                                      match.status === "red"
                                        ? "aisle-tag--allergen"
                                        : match.status === "amber"
                                          ? "aisle-tag--trace"
                                          : ""
                                    }`}
                                    title={match.headline}
                                  >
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
                                {inList ? <Check size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
                                <span>{inList ? "In list" : "+ List"}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="aisle-shelf-block" ref={demoStripRef}>
                    <div className="aisle-section-head">
                      <span>{comparePickerOpen ? "Pick a shelf product to compare" : "Demo shelf"}</span>
                    </div>
                    <div className="aisle-shelf-grid">
                      {DEMO_PRODUCTS.map((demo) => (
                        <button
                          key={demo.barcode}
                          type="button"
                          className="aisle-shelf-item"
                          data-testid={`demo-${demo.barcode}`}
                          disabled={loadingProduct}
                          onClick={() => void loadBarcode(demo.barcode, comparePickerOpen)}
                        >
                          <div className="aisle-shelf-item__stage">
                            <div className="aisle-shelf-item__photo-box">
                              <ShelfThumb src={demo.imageUrl} alt={demo.label} />
                            </div>
                          </div>
                          <div className="aisle-shelf-item__tag">
                            <span className="aisle-shelf-item__name">{demo.label}</span>
                            <span className="aisle-shelf-item__meta">{demo.quantity}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {householdConfigured && (
                    <div className="aisle-household-row" data-testid="home-household-row">
                      <div className="aisle-section-head">
                        <span>
                          Your household{profile.names.trim() ? `, ${profile.names.trim()}` : ""}
                        </span>
                        <button
                          type="button"
                          className="aisle-link-btn"
                          style={{ fontSize: 13 }}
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
                    <div data-testid="history-strip">
                      <div className="aisle-section-head">Recent scans ({history.length})</div>
                      <div className="aisle-history-shelf">
                        {history.map((entry) => {
                          const match = matchProductAgainstProfile(entry.product, profile);
                          return (
                            <button
                              key={entry.code}
                              type="button"
                              className="aisle-history-item"
                              data-testid={`history-${entry.code}`}
                              onClick={() => attachProduct(entry.product, comparePickerOpen)}
                            >
                              <div className="aisle-history-item__stage">
                                <div className="aisle-history-item__photo-box">
                                  <ShelfThumb src={entry.imageUrl} alt={entry.name} />
                                </div>
                              </div>
                              <div className="aisle-history-item__tag">
                                <span className="aisle-history-item__name">{entry.name}</span>
                                <span className="aisle-history-item__foot">
                                  <span>{entry.source === "ocr" ? "OCR" : entry.brand}</span>
                                  {match.configured ? (
                                    <span
                                      style={{
                                        fontWeight: 800,
                                        color:
                                          match.status === "red"
                                            ? "var(--alert)"
                                            : match.status === "green"
                                              ? "var(--clear)"
                                              : "var(--ink)",
                                      }}
                                    >
                                      {match.status === "red" ? "Alert" : match.status === "amber" ? "Check" : "Clear"}
                                    </span>
                                  ) : entry.nutriscore ? (
                                    <strong>{entry.nutriscore.toUpperCase()}</strong>
                                  ) : null}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {products.length > 0 && (
                <div className={showSourceDock ? "aisle-workspace has-openui-dock" : "aisle-workspace"}>
                  <div className="aisle-workspace__left">
                    <div className="aisle-cards-pair">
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
                      <button
                        type="button"
                        className="aisle-compare-inline__btn"
                        onClick={() => setComparePickerOpen(true)}
                      >
                        <ArrowLeftRight size={16} aria-hidden />
                        <span>Compare with another product</span>
                      </button>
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
                          placeholder="Ask anything about it"
                          value={questionInput}
                          onChange={(e) => setQuestionInput(e.target.value)}
                          aria-label="Ask a question about this product"
                        />
                        <button
                          type="submit"
                          className="aisle-ask-btn"
                          disabled={!questionInput.trim() || isStreaming}
                        >
                          {isStreaming ? <Loader2 size={16} className="aisle-spin" /> : <Send size={16} />}
                          <span>Ask</span>
                        </button>
                      </form>
                    </section>
                  </div>

                  <div className="aisle-workspace__right">
                    {activeQuestion || program ? (
                      <section className="aisle-answer-screen" aria-live="polite" data-testid="answer-screen">
                        <div className="aisle-answer-screen__head">
                          <span className="aisle-answer-screen__q">{activeQuestion}</span>
                          <OpenUiStatusBar
                            isStreaming={isStreaming}
                            statementCount={statementCount}
                            answerSource={answerSource}
                            sourceNote={sourceNote}
                            elapsedSec={elapsedSec}
                            modelName={quota?.model}
                            open={openUiOpen}
                            onToggle={() => setOpenUiOpen((v) => !v)}
                          />
                        </div>

                        {answerSource === "recorded" && fallbackKind && fallbackKind !== "live_off" && sourceNote && (
                          <div className="aisle-notice-banner is-warning" style={{ margin: "12px 14px 0" }} data-testid={`ask-fallback-${fallbackKind}`}>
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
                            <div className="aisle-skeleton" aria-label="Printing answer label">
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
                        <p className="aisle-answer-placeholder__title">Tap a question to print a label</p>
                        <p className="aisle-answer-placeholder__sub">
                          Allergen verdicts, unit-price calculators, additive cards, and Open Food Facts filters stream straight into OpenUI.
                        </p>
                      </div>
                    )}
                  </div>

                  {(activeQuestion || program) && (
                    <aside className="aisle-workspace__source" aria-label="OpenUI source code">
                      <OpenUiCodeBox program={program} isStreaming={isStreaming} open={openUiOpen} />
                    </aside>
                  )}
                </div>
              )}
            </>
          )}
        </main>

        <footer className="aisle-footer">
          Product data from{" "}
          <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">
            Open Food Facts
          </a>{" "}
          (ODbL). Label facts, not medical advice.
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
