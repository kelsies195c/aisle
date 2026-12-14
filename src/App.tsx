import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ParseResult } from "@openuidev/lang-core";
import { ThemeProvider } from "@openuidev/react-ui";
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  Barcode,
  Camera,
  Check,
  Home,
  Leaf,
  ListChecks,
  Loader2,
  Moon,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  ShoppingBasket,
  Sparkles,
  Sun,
  UserCheck,
  UserPlus,
  UtensilsCrossed,
  WifiOff,
  X,
} from "lucide-react";
import type { QuotaSnapshot } from "../functions/lib/quota";
import { AtAGlance } from "./components/AtAGlance";
import { BarcodeScannerModal } from "./components/BarcodeScanner";
import { CookModeScreen } from "./components/CookModeScreen";
import { HouseholdSetupSheet } from "./components/HouseholdSetupSheet";
import { LabelStack, type ActiveStreamState } from "./components/LabelStack";
import { MealModeScreen } from "./components/MealModeScreen";
import { NovaBadgeSvg, NutriScoreSvg } from "./components/NutriNovaBadges";
import { OcrFallbackPanel } from "./components/OcrFallbackPanel";
import { OpenUiCodeBox } from "./components/openui/OpenUiSourcePanel";
import { ProductCard } from "./components/ProductCard";
import { ProductThumb } from "./components/ProductThumb";
import { ProfileSheet } from "./components/ProfileSheet";
import { ShoppingListScreen } from "./components/ShoppingListScreen";
import { StoreModeScreen } from "./components/StoreModeScreen";
import { TryAsking } from "./components/TryAsking";
import { SwapModal } from "./components/SwapModal";
import { VoiceQuestionButton } from "./components/VoiceQuestionButton";
import { WeeklyReportScreen } from "./components/WeeklyReportScreen";
import { type TryAskingCard } from "./lib/try-asking";
import { computeWeeklyStats } from "./lib/weekly-report";
import { askAisle, fetchQuota } from "./lib/ask-client";
import { recomputeBasketStatuses, type BasketItem } from "./lib/basket";
import { loadHistory, recordScanHistory, saveHistory, type HistoryEntry } from "./lib/history";
import {
  LANGUAGE_OPTIONS,
  loadLanguage,
  saveLanguage,
  t,
  type SupportedLang,
} from "./lib/i18n";
import {
  labelsForProductKey,
  loadLabelHistory,
  productKeyFor,
  pushPrintedLabel,
  saveLabelHistory,
  type PrintedLabel,
} from "./lib/label-stack";
import {
  formatScaledQuantity,
  isIngredientHaveIt,
  loadActiveMeal,
  saveActiveMeal,
  type ActiveMealPlan,
  type CookStepItem,
  type MealDish,
} from "./lib/meal";
import {
  cleanQuantity,
  DEMO_PRODUCTS,
  fetchProductByBarcode,
  localDemoImage,
  searchProductsByName,
  type ProductSummary,
} from "./lib/off";
import {
  clearGuests,
  createGuestPerson,
  DIET_OPTIONS,
  EU_ALLERGENS,
  isPersonConfigured,
  isProfileConfigured,
  loadProfile,
  matchProductAgainstProfile,
  profileRuleCount,
  saveProfile,
  trimProfileForModel,
  type EuAllergenId,
  type HouseholdProfile,
} from "./lib/profile";
import { householdRecordingQuestion, suggestedQuestionsFor } from "./lib/recordings";
import { instantAnswerFor, type InstantAnswer, type TouchEvent as AisleTouchEvent } from "./lib/instant";
import { loadGoals, saveGoals, toggleGoal, type GoalId, type IngredientToken } from "./lib/touch";
import { GoalToggles } from "./components/GoalToggles";
import {
  addToShoppingList,
  clearCheckedItems,
  loadShoppingList,
  removeShoppingItem,
  replaceShoppingItem,
  saveShoppingList,
  toggleShoppingItem,
  type AddToListInput,
  type ShoppingListItem,
} from "./lib/shopping-list";
import { makeAisleToolProvider } from "./lib/tools";
import { useMediaQuery } from "./lib/use-media-query";

const THEME_KEY = "aisle:theme:v1";
const SETUP_DONE_KEY = "aisle:setup-done:v1";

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

function loadSetupPending(profile: HouseholdProfile): boolean {
  if (isProfileConfigured(profile)) return false;
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SETUP_DONE_KEY) !== "1";
  } catch {
    return false;
  }
}

function markSetupDone() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETUP_DONE_KEY, "1");
  } catch {
    // Ignore storage errors
  }
}

interface LookupErrorState {
  kind: "offline" | "off_down" | "generic";
  message: string;
}

interface SwapTargetState {
  product: ProductSummary;
  source: "card" | "list";
  cardIndex?: 0 | 1;
  listItemId?: string;
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter((w) => /[a-z0-9]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

/** Product photo for shelf and history rows: bundled copy first, remote URL second, tinted initials last. */
function ShelfThumb({
  src,
  localSrc,
  alt,
}: {
  src: string | null;
  localSrc?: string | null;
  alt: string;
}) {
  const sources = [localSrc, src].filter((x): x is string => Boolean(x));
  const [idx, setIdx] = useState(0);
  const active = sources[idx];
  return (
    <span className="aisle-shelf-thumb" data-testid="shelf-thumb">
      <span className="aisle-shelf-thumb__initials" aria-hidden>
        {initialsOf(alt)}
      </span>
      {active && (
        <img
          key={active}
          src={active}
          alt={alt}
          className="aisle-shelf-item__img"
          loading="eager"
          decoding="async"
          onError={() => setIdx((i) => i + 1)}
        />
      )}
    </span>
  );
}

export function App() {
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [moreOpen, setMoreOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(loadInitialTheme);
  const [lang, setLang] = useState<SupportedLang>(loadLanguage);
  const [view, setView] = useState<"scanner" | "list" | "store" | "meal" | "week">("scanner");
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine !== false,
  );

  const [profile, setProfile] = useState<HouseholdProfile>(loadProfile);
  const [profileOpen, setProfileOpen] = useState(false);
  const [setupInlineOpen, setSetupInlineOpen] = useState<boolean>(() => loadSetupPending(loadProfile()));
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [quickGuestOpen, setQuickGuestOpen] = useState(false);
  const [quickGuestAllergen, setQuickGuestAllergen] = useState<EuAllergenId>("peanuts");

  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>(loadShoppingList);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [labelHistory, setLabelHistory] = useState<PrintedLabel[]>(loadLabelHistory);
  const [activeMeal, setActiveMeal] = useState<ActiveMealPlan | null>(loadActiveMeal);
  const [cookModeTarget, setCookModeTarget] = useState<{
    dishName: string;
    servings: number;
    steps: CookStepItem[];
  } | null>(null);
  const [basket, setBasket] = useState<BasketItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [productRevealNonce, setProductRevealNonce] = useState(0);
  const [comparePickerOpen, setComparePickerOpen] = useState(false);
  const [queryText, setQueryText] = useState("");
  const [searchResults, setSearchResults] = useState<ProductSummary[]>([]);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [productError, setProductError] = useState<LookupErrorState | null>(null);
  const [notFoundQuery, setNotFoundQuery] = useState<string | null>(null);
  const [ocrPanelOpen, setOcrPanelOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [swapTarget, setSwapTarget] = useState<SwapTargetState | null>(null);

  const [questionInput, setQuestionInput] = useState("");
  const [activeStream, setActiveStream] = useState<ActiveStreamState | null>(null);
  const [selectedLabelId, setSelectedLabelId] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [openUiOpen, setOpenUiOpen] = useState(false);

  const [quota, setQuota] = useState<QuotaSnapshot | null>(null);
  const [filterRefetchCount, setFilterRefetchCount] = useState(0);
  const [filterUsed, setFilterUsed] = useState(false);
  const [pendingAsk, setPendingAsk] = useState<{ question: string; key: string } | null>(null);
  const [goals, setGoals] = useState<GoalId[]>(loadGoals);
  const [goalFlash, setGoalFlash] = useState(0);
  const [counts, setCounts] = useState({ model: 0, instant: 0 });
  const [highlightIdx, setHighlightIdx] = useState<number | null>(null);
  const [viewPersonId, setViewPersonId] = useState<string | null>(null);
  const [mealAutoRun, setMealAutoRun] = useState<{ prompt: string; nonce: number } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const askStartedRef = useRef<number>(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoStripRef = useRef<HTMLDivElement | null>(null);
  const answerStackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    saveLanguage(lang);
  }, [lang]);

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
    setBasket((prev) => recomputeBasketStatuses(prev, next));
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

  const handleAddMissingToList = useCallback(
    (dishName: string, items: AddToListInput[]) => {
      const missing = items.filter(
        (it) => !isIngredientHaveIt(it.name, it.category ?? it.aisle, history, shoppingList),
      );
      const toAdd = missing.length > 0 ? missing : [];
      if (toAdd.length === 0) {
        showToast(`All ingredients for ${dishName} are already covered`);
        return 0;
      }
      setShoppingList((prev) => {
        let next = prev;
        for (const item of [...toAdd].reverse()) {
          next = addToShoppingList(next, { ...item, dishName });
        }
        saveShoppingList(next);
        return next;
      });
      showToast(`Added ${toAdd.length} missing items for ${dishName}`);
      return toAdd.length;
    },
    [history, shoppingList, showToast],
  );

  const handleUpdateMeal = useCallback((next: ActiveMealPlan | null) => {
    setActiveMeal(next);
    saveActiveMeal(next);
  }, []);

  const handleSyncMealPlan = useCallback((title: string, incomingDishes: MealDish[]) => {
    setActiveMeal((prev) => {
      const existingByName = new Map(
        (prev?.dishes ?? []).map((d) => [d.name.toLowerCase(), d]),
      );
      const mergedMap = new Map<string, MealDish>();
      for (const old of prev?.dishes ?? []) {
        mergedMap.set(old.name.toLowerCase(), old);
      }
      for (const dish of incomingDishes) {
        const key = dish.name.toLowerCase();
        const prevDish = existingByName.get(key);
        const nextIngredients =
          dish.ingredients.length > 0
            ? dish.ingredients.map((ing) => ({
                ...ing,
                ticked:
                  prevDish?.ingredients.find((pi) => pi.name.toLowerCase() === ing.name.toLowerCase())
                    ?.ticked ?? ing.ticked,
              }))
            : prevDish?.ingredients ?? [];
        mergedMap.set(key, {
          name: dish.name,
          time: dish.time || prevDish?.time || "25 min",
          servings: dish.servings || prevDish?.servings || 4,
          summary: dish.summary || prevDish?.summary,
          eaters: dish.eaters.length > 0 ? dish.eaters : prevDish?.eaters ?? [],
          ingredients: nextIngredients,
          steps: dish.steps?.length ? dish.steps : prevDish?.steps,
        });
      }
      const nextDishes = Array.from(mergedMap.values());
      const nextTitle = title || prev?.title || "Meal plan";
      if (prev && prev.title === nextTitle && JSON.stringify(prev.dishes) === JSON.stringify(nextDishes)) {
        return prev;
      }
      const next: ActiveMealPlan = {
        title: nextTitle,
        dishes: nextDishes,
        updatedAt: Date.now(),
      };
      saveActiveMeal(next);
      return next;
    });
  }, []);

  const handleStartCookMode = useCallback(
    async (dishName: string, servings: number, explicitSteps?: CookStepItem[]) => {
      if (explicitSteps && explicitSteps.length > 0) {
        setCookModeTarget({ dishName, servings, steps: explicitSteps });
        return;
      }
      const savedDish = activeMeal?.dishes.find(
        (d) => d.name.toLowerCase() === dishName.toLowerCase(),
      );
      if (savedDish?.steps && savedDish.steps.length > 0) {
        setCookModeTarget({ dishName, servings, steps: savedDish.steps });
        return;
      }

      // Fetch or build CookSteps for the dish (uses live model when enabled, or recorded/template fallback)
      const ingSummary = (savedDish?.ingredients ?? [])
        .map((i) => `${formatScaledQuantity(i.quantity, i.unit)} ${i.name}`.trim())
        .join(", ");
      const q = `Cook steps for ${dishName} for ${servings} servings${ingSummary ? ` using ${ingSummary}` : ""}`.slice(0, 400);
      const res = await askAisle({
        question: q,
        products: [],
        profile: trimProfileForModel(profile),
        lang,
        mode: "meal",
        liveEnabled: quota ? quota.live : true,
        onPartial: () => {},
        onQuotaLeft: (left) => setQuota((prev) => (prev ? { ...prev, hourLeft: left } : prev)),
      });

      const parsedSteps: CookStepItem[] = [];
      for (const line of res.program.split(/\r?\n/)) {
        const m = line.match(/CookStep\(\s*"((?:[^"\\]|\\.)*)"(?:\s*,\s*(\d+))?(?:\s*,\s*"((?:[^"\\]|\\.)*)")?/);
        if (m) {
          const instruction = m[1].replace(/\\"/g, '"');
          const durationSeconds = m[2] ? Number(m[2]) : undefined;
          const durationLabel = m[3] ? m[3].replace(/\\"/g, '"') : undefined;
          parsedSteps.push({ instruction, durationSeconds, durationLabel });
        }
      }

      if (parsedSteps.length === 0) {
        const fallbackIngs = (savedDish?.ingredients ?? []).slice(0, 4);
        const listStr = fallbackIngs.map((i) => `${formatScaledQuantity(i.quantity, i.unit)} ${i.name}`).join(", ");
        parsedSteps.push(
          {
            instruction: `Prep ${listStr || dishName} for ${servings} servings.`,
            durationSeconds: 300,
            durationLabel: "5 min",
          },
          {
            instruction: `Cook ${dishName} gently for 12 min until tender and heated through.`,
            durationSeconds: 720,
            durationLabel: "12 min",
          },
          {
            instruction: `Plate ${dishName} for ${servings} servings and serve warm.`,
          },
        );
      }

      setCookModeTarget({ dishName, servings, steps: parsedSteps });
    },
    [activeMeal, lang, profile, quota],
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
    setActiveStream(null);
    setSelectedLabelId(null);
    setParseResult(null);
    setOpenUiOpen(false);
    setFilterRefetchCount(0);
    setFilterUsed(false);
  }, []);

  const attachProduct = useCallback(
    (fetched: ProductSummary, asCompare: boolean, opts?: { reveal?: boolean }) => {
      const local = localDemoImage(fetched.code);
      const loaded = local ? { ...fetched, imageUrl: local, imageFullUrl: local } : fetched;
      clearAnswer();
      setView("scanner");
      setSearchResults([]);
      setProductError(null);
      setNotFoundQuery(null);
      setOcrPanelOpen(false);
      if (opts?.reveal) {
        setProductRevealNonce((n) => n + 1);
      }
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
    async (barcode: string, asCompare = comparePickerOpen, opts?: { reveal?: boolean }) => {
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
        attachProduct(found, asCompare, opts);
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

  const currentProductKey = useMemo(() => productKeyFor(products), [products]);
  const savedLabelsForCurrent = useMemo(
    () => labelsForProductKey(labelHistory, currentProductKey),
    [labelHistory, currentProductKey],
  );

  const askQuestion = useCallback(
    async (question: string, opts?: { recordedOnly?: boolean }) => {
      const trimmed = question.trim();
      if (!trimmed || products.length === 0) return;

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      const streamId = `lbl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const keyForAsk = productKeyFor(products);

      askStartedRef.current = performance.now();
      setViewPersonId(null);
      setQuestionInput(trimmed);
      setParseResult(null);
      setFilterRefetchCount(0);
      setFilterUsed(false);
      setSelectedLabelId(streamId);
      setActiveStream({
        id: streamId,
        question: trimmed,
        program: "",
        isStreaming: true,
        answerSource: null,
        sourceNote: null,
        fallbackKind: null,
        elapsedSec: null,
      });

      // On mobile, scroll the answer label into view when streaming starts
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        requestAnimationFrame(() => {
          const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
          answerStackRef.current?.scrollIntoView({
            behavior: reduced ? "auto" : "smooth",
            block: "start",
          });
        });
      }

      const liveEnabled = quota ? quota.live : true;
      const res = await askAisle({
        question: trimmed,
        products,
        profile: trimProfileForModel(profile),
        lang,
        liveEnabled,
        recordedOnly: opts?.recordedOnly,
        signal: ctrl.signal,
        onPartial: (partial) =>
          setActiveStream((prev) => (prev && prev.id === streamId ? { ...prev, program: partial } : prev)),
        onQuotaLeft: (left) => {
          setQuota((prev) => (prev ? { ...prev, hourLeft: left } : prev));
        },
      });

      if (ctrl.signal.aborted) return;
      if (res.source === "live") setCounts((c) => ({ ...c, model: c.model + 1 }));
      const elapsed = Math.max(0.1, (performance.now() - askStartedRef.current) / 1000);
      const finished: ActiveStreamState = {
        id: streamId,
        question: trimmed,
        program: res.program,
        isStreaming: false,
        answerSource: res.source,
        sourceNote: res.reason ?? null,
        fallbackKind: res.fallbackKind ?? null,
        elapsedSec: elapsed,
        instant: null,
      };
      setActiveStream(finished);

      if (res.program.trim()) {
        const printed: PrintedLabel = {
          id: streamId,
          productKey: keyForAsk,
          question: trimmed,
          program: res.program,
          answerSource: res.source,
          sourceNote: res.reason ?? null,
          fallbackKind: res.fallbackKind ?? null,
          elapsedSec: elapsed,
          modelName: quota?.model ?? null,
          createdAt: Date.now(),
          instant: null,
        };
        setLabelHistory((prev) => {
          const next = pushPrintedLabel(prev, printed);
          saveLabelHistory(next);
          return next;
        });
      }
    },
    [products, profile, quota, lang],
  );

  const bumpInstant = useCallback(() => setCounts((c) => ({ ...c, instant: c.instant + 1 })), []);

  /** Shows an answer built on this device (0 model calls) as the front label. */
  const showInstant = useCallback(
    (a: InstantAnswer) => {
      if (products.length === 0) return;
      abortRef.current?.abort();
      const id = `lbl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      setParseResult(null);
      setFilterRefetchCount(0);
      setFilterUsed(false);
      setSelectedLabelId(id);
      setActiveStream({
        id,
        question: a.question,
        program: a.program,
        isStreaming: false,
        answerSource: "recorded",
        sourceNote: null,
        fallbackKind: null,
        elapsedSec: 0.1,
        instant: a.tag,
      });
      const printed: PrintedLabel = {
        id,
        productKey: productKeyFor(products),
        question: a.question,
        program: a.program,
        answerSource: "recorded",
        sourceNote: null,
        fallbackKind: null,
        elapsedSec: 0.1,
        modelName: null,
        createdAt: Date.now(),
        instant: a.tag,
      };
      setLabelHistory((prev) => {
        const next = pushPrintedLabel(prev, printed);
        saveLabelHistory(next);
        return next;
      });
      bumpInstant();
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        requestAnimationFrame(() => {
          const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
          answerStackRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        });
      }
    },
    [products, bumpInstant],
  );

  const handleTouch = useCallback(
    (e: AisleTouchEvent) => {
      if (e.kind === "person") setViewPersonId(e.personId);
      else setViewPersonId(null);
      const a = instantAnswerFor(e, profile);
      if (a) showInstant(a);
    },
    [profile, showInstant],
  );

  const handleGoalToggle = useCallback(
    (id: GoalId) => {
      setGoals((prev) => {
        const next = toggleGoal(prev, id);
        saveGoals(next);
        return next;
      });
      setGoalFlash((n) => n + 1);
      bumpInstant();
    },
    [bumpInstant],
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
        handleAddMissingToList,
      ),
    [handleAddToList, handleAddMissingToList],
  );

  const runtimeValue = useMemo(
    () => ({
      products,
      lang,
      liveEnabled: quota ? quota.live : true,
      profile,
      history,
      shoppingList,
      activeMeal,
      filterRefetchCount,
      filterUsed,
      markFilterUsed: () => {
        setFilterUsed(true);
        bumpInstant();
      },
      goals,
      noteInstant: bumpInstant,
      onHighlightProduct: setHighlightIdx,
      onIngredientTap: (token: IngredientToken) => {
        if (products[0]) handleTouch({ kind: "ingredient", token, product: products[0] });
      },
      onOpenBarcode: (code: string) => void loadBarcode(code, false),
      onAddToList: handleAddToList,
      onAddMissingToList: handleAddMissingToList,
      onSyncMealPlan: handleSyncMealPlan,
      onStartCookMode: (dishName: string, servings: number, steps?: CookStepItem[]) =>
        void handleStartCookMode(dishName, servings, steps),
      isInShoppingList,
    }),
    [
      products,
      lang,
      quota,
      profile,
      history,
      shoppingList,
      activeMeal,
      filterRefetchCount,
      filterUsed,
      handleAddToList,
      handleAddMissingToList,
      handleSyncMealPlan,
      handleStartCookMode,
      isInShoppingList,
      loadBarcode,
      goals,
      bumpInstant,
      handleTouch,
    ],
  );

  const hasPeopleOrGuests = useMemo(
    () => profile.people.filter(isPersonConfigured).length > 1 || profile.people.some((p) => p.isGuest),
    [profile.people],
  );
  const suggestions = useMemo(
    () => suggestedQuestionsFor(products, hasPeopleOrGuests),
    [products, hasPeopleOrGuests],
  );

  // Play a queued recorded answer once its product has finished opening.
  useEffect(() => {
    if (!pendingAsk || products.length === 0 || productKeyFor(products) !== pendingAsk.key) return;
    const q = pendingAsk.question;
    setPendingAsk(null);
    void askQuestion(q, { recordedOnly: true });
  }, [pendingAsk, products, askQuestion]);

  // With a household set up, open a product straight onto its recorded household answer (if one exists).
  useEffect(() => {
    if (products.length !== 1 || pendingAsk || comparePickerOpen) return;
    if (!isProfileConfigured(profile)) return;
    const question = householdRecordingQuestion(products[0].code);
    if (!question) return;
    const key = productKeyFor(products);
    if (labelsForProductKey(labelHistory, key).length > 0) return;
    setPendingAsk({ question, key });
    // Only when the opened product changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProductKey]);

  const handleTryAsking = useCallback(
    async (card: TryAskingCard) => {
      if (card.barcodes.length === 0) {
        clearAnswer();
        setProducts([]);
        setMealAutoRun({ prompt: card.ask, nonce: Date.now() });
        setView("meal");
        return;
      }
      setLoadingProduct(true);
      setProductError(null);
      setNotFoundQuery(null);
      try {
        const found = await Promise.all(card.barcodes.map((b) => fetchProductByBarcode(b)));
        if (found.some((f) => !f)) {
          setNotFoundQuery(card.barcodes[0]);
          return;
        }
        const prods = (found as ProductSummary[]).map((f) => {
          const local = localDemoImage(f.code);
          return local ? { ...f, imageUrl: local, imageFullUrl: local } : f;
        });
        attachProduct(prods[0], false);
        if (prods[1]) {
          setProducts([prods[0], prods[1]]);
          setHistory((prev) => {
            const next = recordScanHistory(prev, prods[1]);
            saveHistory(next);
            return next;
          });
        }
        setPendingAsk({ question: card.ask, key: productKeyFor(prods) });
      } catch (err) {
        setProductError(classifyLookupError(err));
      } finally {
        setLoadingProduct(false);
      }
    },
    [attachProduct, classifyLookupError, clearAnswer],
  );

  const weeklyStats = useMemo(() => computeWeeklyStats(history, []), [history]);

  const profileCount = profileRuleCount(profile);

  const statusLine = !isOnline
    ? t(lang, "statusOffline")
    : quota
      ? quota.live
        ? t(lang, "statusLive", { n: quota.hourLeft })
        : t(lang, "statusResting")
      : t(lang, "statusChecking");

  const statusKind: "live" | "demo" | "offline" = !isOnline ? "offline" : quota?.live ? "live" : "demo";
  const statusDot = (
    <span
      className={`aisle-status-dot is-${statusKind}`}
      role="img"
      aria-label={statusLine}
      title={statusLine}
      data-testid="quota-status"
    >
      <span className="aisle-sr-only">{statusLine}</span>
    </span>
  );

  const statementCount = parseResult?.meta.statementCount ?? 0;
  const householdConfigured = isProfileConfigured(profile);
  const hasGuests = profile.people.some((p) => p.isGuest);

  const displayedLabelProgram = useMemo(() => {
    if (selectedLabelId && activeStream && selectedLabelId === activeStream.id) {
      return { program: activeStream.program, isStreaming: activeStream.isStreaming };
    }
    if (selectedLabelId) {
      const found = savedLabelsForCurrent.find((l) => l.id === selectedLabelId);
      if (found) return { program: found.program, isStreaming: false };
    }
    if (activeStream) {
      return { program: activeStream.program, isStreaming: activeStream.isStreaming };
    }
    if (savedLabelsForCurrent[0]) {
      return { program: savedLabelsForCurrent[0].program, isStreaming: false };
    }
    return null;
  }, [activeStream, savedLabelsForCurrent, selectedLabelId]);

  const hasVisibleStack = Boolean(products.length > 0 && (activeStream || savedLabelsForCurrent.length > 0));
  const showSourceDock = Boolean(hasVisibleStack && openUiOpen);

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

  const handleOpenListItemSwap = async (item: ShoppingListItem) => {
    if (item.product) {
      setSwapTarget({ product: item.product, source: "list", listItemId: item.id });
      return;
    }
    if (/^\d{6,14}$/.test(item.code)) {
      const fetched = await fetchProductByBarcode(item.code).catch(() => null);
      if (fetched) {
        setSwapTarget({ product: fetched, source: "list", listItemId: item.id });
      }
    }
  };

  const handleConfirmSwap = (candidate: ProductSummary) => {
    if (!swapTarget) return;
    const oldCode = swapTarget.product.code;

    // Replace in shopping list if triggered from list or if old item is already in the list
    setShoppingList((prev) => {
      const targetId = swapTarget.listItemId ?? oldCode;
      const existsInList = prev.some((it) => it.id === targetId || it.code === oldCode);
      if (!existsInList && swapTarget.source !== "list") return prev;
      const next = replaceShoppingItem(prev, targetId, candidate);
      saveShoppingList(next);
      return next;
    });

    if (swapTarget.source === "card") {
      clearAnswer();
      setProducts((prev) => {
        if (swapTarget.cardIndex === 1 && prev[1]) return [prev[0], candidate];
        if (prev.length > 1) return [candidate, prev[1]];
        return [candidate];
      });
      setHistory((prev) => {
        const next = recordScanHistory(prev, candidate);
        saveHistory(next);
        return next;
      });
    }

    setSwapTarget(null);
    showToast(`Swapped ${swapTarget.product.name} for ${candidate.name}`);
  };

  return (
    <ThemeProvider mode={theme}>
      <div
        className={showSourceDock ? "aisle-shell has-source-dock" : "aisle-shell"}
        style={cookModeTarget ? { display: "none" } : undefined}
      >
        <header className="aisle-header">
          <div className="aisle-header__brand">
            {(products.length > 0 || view !== "scanner") && (
              <button
                type="button"
                className="aisle-icon-btn"
                onClick={goHome}
                aria-label="Back to home"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <span className="aisle-brand-mark" aria-hidden>
              <Leaf size={15} strokeWidth={2.2} />
            </span>
            <h1 className="aisle-title">Aisle</h1>
          </div>

          {isMobile ? (
            <div className="aisle-header__mobile-right">
              {statusDot}
              <button
                type="button"
                className="aisle-icon-btn"
                onClick={() => setMoreOpen(true)}
                aria-label="More options"
                data-testid="more-menu-btn"
              >
                <MoreHorizontal size={18} />
              </button>
            </div>
          ) : (
            <nav className="aisle-header__nav" aria-label="App navigation">
              <div className="aisle-segmented" role="group" aria-label="Sections">
                <button
                  type="button"
                  className={view === "meal" ? "aisle-seg-btn is-active" : "aisle-seg-btn"}
                  onClick={() => setView((v) => (v === "meal" ? "scanner" : "meal"))}
                  data-testid="nav-meal-btn"
                >
                  <UtensilsCrossed size={15} aria-hidden />
                  <span>{t(lang, "navMeal")}</span>
                </button>
                <button
                  type="button"
                  className={view === "store" ? "aisle-seg-btn is-active" : "aisle-seg-btn"}
                  onClick={() => setView((v) => (v === "store" ? "scanner" : "store"))}
                  data-testid="nav-store-btn"
                >
                  <ShoppingBasket size={15} aria-hidden />
                  <span>
                    {t(lang, "navStore")}
                    {basket.length > 0 ? ` (${basket.length})` : ""}
                  </span>
                </button>
                <button
                  type="button"
                  className={view === "list" ? "aisle-seg-btn is-active" : "aisle-seg-btn"}
                  onClick={() => setView((v) => (v === "list" ? "scanner" : "list"))}
                  data-testid="nav-list-btn"
                >
                  <ListChecks size={15} aria-hidden />
                  <span>
                    {t(lang, "navList")} {shoppingList.length}
                  </span>
                </button>
                <button
                  type="button"
                  className={view === "week" ? "aisle-seg-btn is-active" : "aisle-seg-btn"}
                  onClick={() => setView((v) => (v === "week" ? "scanner" : "week"))}
                  data-testid="nav-week-btn"
                >
                  <BarChart3 size={15} aria-hidden />
                  <span>{t(lang, "navWeek")}</span>
                </button>
              </div>

              <button
                type="button"
                className={householdConfigured ? "aisle-nav-btn is-configured" : "aisle-nav-btn"}
                onClick={() => setProfileOpen(true)}
                data-testid="nav-profile-btn"
              >
                <UserCheck size={15} aria-hidden />
                <span>
                  {t(lang, "navHousehold")}
                  {profileCount > 0 ? ` (${profileCount})` : ""}
                </span>
              </button>

              {statusDot}

              <div className="aisle-more-wrap">
                <button
                  type="button"
                  className="aisle-icon-btn"
                  onClick={() => setMoreOpen((v) => !v)}
                  aria-label="More options"
                  aria-expanded={moreOpen}
                  data-testid="more-menu-btn"
                >
                  <MoreHorizontal size={18} />
                </button>
                {moreOpen && (
                  <>
                    <div className="aisle-more-pop__scrim" onClick={() => setMoreOpen(false)} />
                    <div className="aisle-more-pop" role="menu" data-testid="more-pop">
                      <label className="aisle-more-pop__row" htmlFor="desktop-lang-select">
                        <span>Language</span>
                        <select
                          id="desktop-lang-select"
                          className="aisle-lang-select"
                          value={lang}
                          onChange={(e) => setLang(e.target.value as SupportedLang)}
                          aria-label="Language"
                          data-testid="lang-select"
                        >
                          {LANGUAGE_OPTIONS.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                              {opt.short} · {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="aisle-more-pop__row is-button"
                        onClick={() => setTheme((cur) => (cur === "light" ? "dark" : "light"))}
                        aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
                        data-testid="theme-toggle-btn"
                      >
                        <span>{theme === "light" ? "Dark theme" : "Light theme"}</span>
                        {theme === "light" ? <Moon size={16} aria-hidden /> : <Sun size={16} aria-hidden />}
                      </button>
<div className="aisle-more-status" data-testid="session-counter">
                        Model calls {counts.model} · Instant answers {counts.instant}
                      </div>
                      <div className="aisle-more-status">{statusLine}</div>
                    </div>
                  </>
                )}
              </div>
            </nav>
          )}
        </header>

        {view !== "week" && (
          <div className="aisle-goals-strip" data-testid="goals-strip">
            <GoalToggles goals={goals} onToggle={handleGoalToggle} compact />
            {goalFlash > 0 && (
              <span key={goalFlash} className="aisle-zero-calls is-pulsing" data-testid="goal-zero-calls">
                0 model calls, re-sorted instantly
              </span>
            )}
          </div>
        )}

        {!isOnline && (
          <div className="aisle-notice-banner is-warning" role="status" data-testid="offline-banner">
            <WifiOff size={18} aria-hidden />
            <span>{t(lang, "offlineBanner")}</span>
          </div>
        )}

        <main className="aisle-main">
          {view === "meal" ? (
            <MealModeScreen
              lang={lang}
              profile={profile}
              liveEnabled={quota ? quota.live : true}
              modelName={quota?.model}
              activeMeal={activeMeal}
              runtimeValue={runtimeValue}
              toolProvider={toolProvider}
              onQuotaLeft={(left) => setQuota((prev) => (prev ? { ...prev, hourLeft: left } : prev))}
              onOpenStore={() => setView("store")}
              onStartCookMode={(dishName, servings, steps) =>
                void handleStartCookMode(dishName, servings, steps)
              }
              onBack={() => setView("scanner")}
              autoRun={mealAutoRun}
            />
          ) : view === "week" ? (
            <WeeklyReportScreen
              lang={lang}
              history={history}
              shoppingList={shoppingList}
              profile={profile}
              liveEnabled={quota ? quota.live : true}
              modelName={quota?.model}
              runtimeValue={runtimeValue}
              toolProvider={toolProvider}
              onQuotaLeft={(left) => setQuota((prev) => (prev ? { ...prev, hourLeft: left } : prev))}
              onBack={() => setView("scanner")}
            />
          ) : view === "store" ? (
            <StoreModeScreen
              basket={basket}
              setBasket={setBasket}
              shoppingList={shoppingList}
              setShoppingList={(next) => {
                setShoppingList(next);
                saveShoppingList(next);
              }}
              activeMeal={activeMeal}
              onUpdateMeal={handleUpdateMeal}
              profile={profile}
              liveEnabled={quota ? quota.live : true}
              modelName={quota?.model}
              runtimeValue={runtimeValue}
              toolProvider={toolProvider}
              onPhotoFallback={() => {
                setView("scanner");
                setOcrPanelOpen(true);
              }}
              onQuotaLeft={(left) => setQuota((prev) => (prev ? { ...prev, hourLeft: left } : prev))}
              onBack={() => setView("scanner")}
              onToast={showToast}
            />
          ) : view === "list" ? (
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
              onSwapItem={(item) => void handleOpenListItemSwap(item)}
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
                        <span>{comparePickerOpen ? "Scan product to compare" : t(lang, "scanBarcode")}</span>
                      </button>

                      <form className="aisle-search-form" onSubmit={handleLookupSubmit}>
                        <input
                          type="search"
                          className="aisle-input"
                          placeholder={t(lang, "lookupPlaceholder")}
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
                          <span>{t(lang, "lookUp")}</span>
                        </button>
                      </form>

                      <div className="aisle-finder__secondary">
                        {!comparePickerOpen && (
                          <button
                            type="button"
                            className="aisle-btn-secondary aisle-store-btn"
                            onClick={() => setView("store")}
                            data-testid="store-mode-btn"
                          >
                            <ShoppingBasket size={17} aria-hidden />
                            <span>{t(lang, "storeMode")}</span>
                          </button>
                        )}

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
                          <Camera size={17} aria-hidden />
                          <span>{t(lang, "photoLabel")}</span>
                        </button>
                      </div>
                    </div>

                    {!comparePickerOpen && (
                      <p className="aisle-how-it-works" data-testid="how-it-works-line">
                        {t(lang, "howItWorks")}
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
                      onUseProduct={(p) => attachProduct(p, comparePickerOpen, { reveal: true })}
                      onCancel={() => setNotFoundQuery(null)}
                    />
                  )}

                  {ocrPanelOpen && !notFoundQuery && (
                    <OcrFallbackPanel
                      mode="ocr"
                      missingQuery={queryText.trim() || undefined}
                      onUseProduct={(p) => attachProduct(p, comparePickerOpen, { reveal: true })}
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
                                {hit.nutriscore && <NutriScoreSvg grade={hit.nutriscore} size="sm" />}
                                {hit.nova && <NovaBadgeSvg group={hit.nova} size="sm" />}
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

                  {!comparePickerOpen && <TryAsking disabled={loadingProduct} onPick={(c) => void handleTryAsking(c)} />}

                  {!comparePickerOpen && history.length > 0 && (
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
                                  <ShelfThumb src={entry.imageUrl} localSrc={localDemoImage(entry.code)} alt={entry.name} />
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
                              <ShelfThumb src={demo.imageUrl} localSrc={localDemoImage(demo.barcode)} alt={demo.label} />
                            </div>
                          </div>
                          <div className="aisle-shelf-item__tag">
                            <span className="aisle-shelf-item__name">{demo.label}</span>
                            <span className="aisle-shelf-item__meta">{cleanQuantity(demo.quantity)}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {!comparePickerOpen && setupInlineOpen && !householdConfigured && (
                    <HouseholdSetupSheet
                      profile={profile}
                      inline
                      onChange={updateProfile}
                      onDone={() => {
                        markSetupDone();
                        setSetupInlineOpen(false);
                      }}
                      onSkip={() => {
                        markSetupDone();
                        setSetupInlineOpen(false);
                      }}
                    />
                  )}

                  {householdConfigured ? (
                    <div className="aisle-household-row" data-testid="home-household-row">
                      <div className="aisle-section-head">
                        <span>
                          Your household ({profile.people.filter(isPersonConfigured).length}{" "}
                          {profile.people.filter(isPersonConfigured).length === 1 ? "person" : "people"})
                        </span>
                        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <button
                            type="button"
                            className="aisle-link-btn"
                            style={{ fontSize: 13 }}
                            onClick={() => setQuickGuestOpen((v) => !v)}
                            data-testid="home-quick-guest-btn"
                          >
                            + Guest
                          </button>
                          {hasGuests && (
                            <button
                              type="button"
                              className="aisle-link-btn"
                              style={{ fontSize: 13 }}
                              onClick={() => updateProfile(clearGuests(profile))}
                              data-testid="home-clear-guests-btn"
                            >
                              Clear guests
                            </button>
                          )}
                          <button
                            type="button"
                            className="aisle-link-btn"
                            style={{ fontSize: 13 }}
                            onClick={() => setProfileOpen(true)}
                          >
                            Edit
                          </button>
                        </div>
                      </div>

                      {quickGuestOpen && (
                        <form
                          className="aisle-guest-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const guest = createGuestPerson(quickGuestAllergen);
                            updateProfile({ people: [...profile.people, guest] });
                            setQuickGuestOpen(false);
                          }}
                        >
                          <select
                            className="aisle-input"
                            value={quickGuestAllergen}
                            onChange={(e) => setQuickGuestAllergen(e.target.value as EuAllergenId)}
                            aria-label="Quick guest allergen"
                          >
                            {EU_ALLERGENS.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.label}
                              </option>
                            ))}
                          </select>
                          <button type="submit" className="aisle-btn-primary">
                            <UserPlus size={15} aria-hidden />
                            <span>Add guest</span>
                          </button>
                        </form>
                      )}

                      <div className="aisle-household-row__chips">
                        {profile.people.filter(isPersonConfigured).map((person) => {
                          const rules = [
                            ...person.allergies.map(
                              (id) => `No ${(EU_ALLERGENS.find((a) => a.id === id)?.label ?? id).toLowerCase()}`,
                            ),
                            ...person.diets.map(
                              (id) => DIET_OPTIONS.find((d) => d.id === id)?.label ?? id,
                            ),
                            ...person.avoidWords.map((w) => `Avoid: ${w}`),
                          ];
                          return (
                            <span
                              key={person.id}
                              className={person.isGuest ? "aisle-tag aisle-tag--trace" : "aisle-tag"}
                            >
                              <strong>{person.name}:</strong>&nbsp;{rules.join(", ")}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ) : !setupInlineOpen ? (
                    <div className="aisle-household-row">
                      <div className="aisle-section-head" style={{ borderBottom: "none", marginBottom: 0 }}>
                        <span className="aisle-muted">No household profile set yet.</span>
                        <button
                          type="button"
                          className="aisle-link-btn"
                          style={{ fontSize: 13 }}
                          onClick={() => setSetupModalOpen(true)}
                          data-testid="reopen-setup-btn"
                        >
                          <Sparkles size={13} aria-hidden style={{ verticalAlign: "middle", marginRight: 4 }} />
                          3-step household setup
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {!comparePickerOpen && history.length > 0 && (
                    <button
                      type="button"
                      className="aisle-week-card"
                      onClick={() => setView("week")}
                      data-testid="home-week-card"
                    >
                      <span className="aisle-week-card__title">
                        <BarChart3 size={16} aria-hidden /> This week
                      </span>
                      <span className="aisle-week-card__stats">
                        <span>
                          <strong>{weeklyStats.itemsScanned}</strong> {weeklyStats.itemsScanned === 1 ? "item" : "items"} scanned
                        </span>
                        <span>
                          <strong>{weeklyStats.avgSugarPer100g != null ? `${weeklyStats.avgSugarPer100g} g` : "n/a"}</strong> average sugar
                        </span>
                        <span>
                          <strong>{weeklyStats.nova4SharePct != null ? `${weeklyStats.nova4SharePct}%` : "n/a"}</strong> NOVA 4
                        </span>
                      </span>
                      <span className="aisle-week-card__go">See the weekly screen</span>
                    </button>
                  )}
                </section>
              )}

              {products.length > 0 && (
                <div className={showSourceDock ? "aisle-workspace has-openui-dock" : "aisle-workspace"}>
                  <div className="aisle-workspace__left">
                    <div className="aisle-cards-pair">
                      <ProductCard
                        key={`${products[0].code}-${productRevealNonce}`}
                        product={products[0]}
                        role={products.length > 1 ? "A" : undefined}
                        profile={profile}
                        reveal={productRevealNonce > 0}
                        inList={isInShoppingList(products[0].code)}
                        comparingActive={products.length > 1}
                        onCompare={() => setComparePickerOpen((v) => !v)}
                        onSwap={() => setSwapTarget({ product: products[0], source: "card", cardIndex: 0 })}
                        onNutriScore={() => handleTouch({ kind: "nutriscore", product: products[0] })}
                        viewPersonId={viewPersonId}
                        onViewPerson={(id) => handleTouch({ kind: "person", personId: id, product: products[0] })}
                        highlight={highlightIdx == null ? null : highlightIdx === 0 ? "win" : "dim"}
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
                          key={`${products[1].code}-${productRevealNonce}`}
                          product={products[1]}
                          role="B"
                          profile={profile}
                          reveal={productRevealNonce > 0}
                          inList={isInShoppingList(products[1].code)}
                          comparingActive
                          onSwap={() => setSwapTarget({ product: products[1], source: "card", cardIndex: 1 })}
                          onNutriScore={() => handleTouch({ kind: "nutriscore", product: products[1] })}
                          highlight={highlightIdx == null ? null : highlightIdx === 1 ? "win" : "dim"}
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
                            className={activeStream?.question === q ? "aisle-q-chip is-selected" : "aisle-q-chip"}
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
                          placeholder={t(lang, "askPlaceholder")}
                          value={questionInput}
                          onChange={(e) => setQuestionInput(e.target.value)}
                          aria-label="Ask a question about this product"
                        />
                        <VoiceQuestionButton
                          lang={lang}
                          disabled={Boolean(activeStream?.isStreaming)}
                          onTranscript={(text) => setQuestionInput(text)}
                          onSend={(text) => {
                            setQuestionInput(text);
                            void askQuestion(text);
                          }}
                        />
                        <button
                          type="submit"
                          className="aisle-ask-btn"
                          disabled={!questionInput.trim() || Boolean(activeStream?.isStreaming)}
                        >
                          {activeStream?.isStreaming ? (
                            <Loader2 size={16} className="aisle-spin" />
                          ) : (
                            <Send size={16} />
                          )}
                          <span>{t(lang, "askBtn")}</span>
                        </button>
                      </form>
                    </section>
                  </div>

                  <div className="aisle-workspace__right">
                    {hasVisibleStack ? (
                      <LabelStack
                        stackRef={answerStackRef}
                        savedLabels={savedLabelsForCurrent}
                        activeStream={activeStream}
                        selectedLabelId={selectedLabelId}
                        onSelectLabel={(id) => setSelectedLabelId(id)}
                        modelName={quota?.model}
                        statementCount={statementCount}
                        openUiOpen={openUiOpen}
                        onToggleOpenUi={() => setOpenUiOpen((v) => !v)}
                        runtimeValue={runtimeValue}
                        toolProvider={toolProvider}
                        onParseResult={setParseResult}
                        onPhotoFallback={() => {
                          goHome();
                          setOcrPanelOpen(true);
                        }}
                      />
                    ) : null}

                    {products.map((p) => (
                      <AtAGlance
                        key={p.code}
                        product={p}
                        profile={profile}
                        onTouch={handleTouch}
                        onInstant={bumpInstant}
                      />
                    ))}
                  </div>

                  {displayedLabelProgram && (
                    <aside className="aisle-workspace__source" aria-label="OpenUI source code">
                      <OpenUiCodeBox
                        program={displayedLabelProgram.program}
                        isStreaming={displayedLabelProgram.isStreaming}
                        open={openUiOpen}
                      />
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
          (ODbL). {t(lang, "footerNote")}
        </footer>

        {isMobile && !cookModeTarget && (
          <nav className="aisle-bottom-tabs" aria-label="App navigation" data-testid="mobile-tab-bar">
            <button
              type="button"
              className={view === "scanner" ? "aisle-tab-btn is-active" : "aisle-tab-btn"}
              onClick={() => {
                setMoreOpen(false);
                setView("scanner");
              }}
              data-testid="nav-home-btn"
            >
              <Home size={19} aria-hidden />
              <span>Home</span>
            </button>

            <button
              type="button"
              className={view === "store" ? "aisle-tab-btn is-active" : "aisle-tab-btn"}
              onClick={() => {
                setMoreOpen(false);
                setView("store");
              }}
              data-testid="nav-store-btn"
            >
              <ShoppingBasket size={19} aria-hidden />
              <span>
                {t(lang, "navStore")}
                {basket.length > 0 ? ` (${basket.length})` : ""}
              </span>
            </button>

            <button
              type="button"
              className={view === "meal" ? "aisle-tab-btn is-active" : "aisle-tab-btn"}
              onClick={() => {
                setMoreOpen(false);
                setView("meal");
              }}
              data-testid="nav-meal-btn"
            >
              <UtensilsCrossed size={19} aria-hidden />
              <span>{t(lang, "navMeal")}</span>
            </button>

            <button
              type="button"
              className={view === "list" ? "aisle-tab-btn is-active" : "aisle-tab-btn"}
              onClick={() => {
                setMoreOpen(false);
                setView("list");
              }}
              data-testid="nav-list-btn"
            >
              <ListChecks size={19} aria-hidden />
              <span>
                {t(lang, "navList")} {shoppingList.length}
              </span>
            </button>

            <button
              type="button"
              className={householdConfigured ? "aisle-tab-btn is-configured" : "aisle-tab-btn"}
              onClick={() => {
                setMoreOpen(false);
                setProfileOpen(true);
              }}
              data-testid="nav-profile-btn"
            >
              <UserCheck size={19} aria-hidden />
              <span>
                {t(lang, "navHousehold")}
                {profileCount > 0 ? ` (${profileCount})` : ""}
              </span>
            </button>
          </nav>
        )}
      </div>

      {toast && (
        <div className="aisle-toast" role="status" data-testid="aisle-toast">
          <Check size={16} aria-hidden />
          <span>{toast}</span>
        </div>
      )}

      {isMobile && moreOpen && (
        <div
          className="aisle-modal-backdrop aisle-more-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="More options"
          data-testid="more-sheet"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="aisle-more-sheet">
            <div className="aisle-more-sheet__head">
              <h2 className="aisle-more-sheet__title">More</h2>
              <button
                type="button"
                className="aisle-icon-btn"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                data-testid="more-sheet-close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="aisle-more-sheet__body">
              <button
                type="button"
                className={view === "week" ? "aisle-more-row is-active" : "aisle-more-row"}
                onClick={() => {
                  setView("week");
                  setMoreOpen(false);
                }}
                data-testid="nav-week-btn"
              >
                <BarChart3 size={18} aria-hidden />
                <span>{t(lang, "navWeek")}</span>
              </button>

              <div className="aisle-more-row aisle-more-row--control">
                <label htmlFor="mobile-lang-select" className="aisle-more-row__label">
                  Language
                </label>
                <select
                  id="mobile-lang-select"
                  className="aisle-lang-select"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as SupportedLang)}
                  aria-label="Language"
                  data-testid="lang-select"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.short} · {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="aisle-more-row"
                onClick={() => setTheme((cur) => (cur === "light" ? "dark" : "light"))}
                aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
                data-testid="theme-toggle-btn"
              >
                {theme === "light" ? <Moon size={18} aria-hidden /> : <Sun size={18} aria-hidden />}
                <span>{theme === "light" ? "Dark theme" : "Light theme"}</span>
              </button>

              <div className="aisle-more-status" data-testid="session-counter">
                Model calls {counts.model} · Instant answers {counts.instant}
              </div>
              <div className="aisle-more-status">{statusLine}</div>
            </div>
          </div>
        </div>
      )}

      <ProfileSheet
        open={profileOpen}
        profile={profile}
        onChange={updateProfile}
        onOpenSetup={() => setSetupModalOpen(true)}
        onClose={() => setProfileOpen(false)}
        goals={goals}
        onToggleGoal={handleGoalToggle}
      />

      {setupModalOpen && (
        <HouseholdSetupSheet
          profile={profile}
          onChange={updateProfile}
          onDone={() => {
            markSetupDone();
            setSetupInlineOpen(false);
            setSetupModalOpen(false);
          }}
          onSkip={() => {
            markSetupDone();
            setSetupInlineOpen(false);
            setSetupModalOpen(false);
          }}
        />
      )}

      <SwapModal
        open={Boolean(swapTarget)}
        current={swapTarget?.product ?? null}
        profile={profile}
        goals={goals}
        onSwap={handleConfirmSwap}
        onClose={() => setSwapTarget(null)}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setScannerOpen(false);
          void loadBarcode(code, comparePickerOpen, { reveal: true });
        }}
        onPhotoFallback={() => {
          setOcrPanelOpen(true);
        }}
      />

      {cookModeTarget && (
        <CookModeScreen
          dishName={cookModeTarget.dishName}
          servings={cookModeTarget.servings}
          steps={cookModeTarget.steps}
          lang={lang}
          theme={theme}
          onToggleTheme={() => setTheme((cur) => (cur === "light" ? "dark" : "light"))}
          onClose={() => setCookModeTarget(null)}
        />
      )}
    </ThemeProvider>
  );
}
export default App;
