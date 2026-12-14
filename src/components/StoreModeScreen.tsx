import { useCallback, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import type { ParseResult } from "@openuidev/lang-core";
import { ArrowLeft, Check, Loader2, ShieldAlert, ShoppingBasket, Sparkles, Trash2, X } from "lucide-react";
import { AisleRuntimeProvider, type AisleRuntimeValue } from "../lib/aisle-context";
import { answerTheme } from "../lib/answer-theme";
import { askAisle } from "../lib/ask-client";
import { playScanFeedback, processBasketScan, type BasketItem } from "../lib/basket";
import { SwipeDecideCard } from "./SwipeDecideCard";
import { SwapModal } from "./SwapModal";
import { library } from "../lib/library";
import { fuzzyMatchIngredient, tickMealAndCheckEaters, type ActiveMealPlan, type MealScanWarning } from "../lib/meal";
import { DEMO_PRODUCTS, fetchProductByBarcode, type ProductSummary } from "../lib/off";
import { formatSingleVerdictLine, matchProductAgainstProfile, trimProfileForModel, type HouseholdProfile } from "../lib/profile";
import { tickOffShoppingItemByCode, type ShoppingListItem } from "../lib/shopping-list";
import { CameraViewfinder } from "./BarcodeScanner";
import { NovaBadgeSvg, NutriScoreSvg } from "./NutriNovaBadges";
import { ProductThumb } from "./ProductThumb";
import { OpenUiStatusBar } from "./openui/OpenUiSourcePanel";

export function StoreModeScreen({
  basket,
  setBasket,
  shoppingList,
  setShoppingList,
  activeMeal,
  onUpdateMeal,
  profile,
  liveEnabled,
  modelName,
  runtimeValue,
  toolProvider,
  onPhotoFallback,
  onQuotaLeft,
  onBack,
  onToast,
}: {
  basket: BasketItem[];
  setBasket: React.Dispatch<React.SetStateAction<BasketItem[]>>;
  shoppingList: ShoppingListItem[];
  setShoppingList: (next: ShoppingListItem[]) => void;
  activeMeal?: ActiveMealPlan | null;
  onUpdateMeal?: (next: ActiveMealPlan | null) => void;
  profile: HouseholdProfile;
  liveEnabled: boolean;
  modelName?: string;
  runtimeValue: AisleRuntimeValue;
  toolProvider: Record<string, (args: Record<string, unknown>) => Promise<unknown>>;
  onPhotoFallback: () => void;
  onQuotaLeft: (left: number) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}) {
  const lastScanAtRef = useRef<Record<string, number>>({});
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [latestItem, setLatestItem] = useState<BasketItem | null>(basket[0] ?? null);
  const [mealWarnings, setMealWarnings] = useState<MealScanWarning[]>([]);
  const [latestMealTick, setLatestMealTick] = useState<string | null>(null);

  const [decided, setDecided] = useState<Record<string, "got" | "swap">>({});
  const [swapFor, setSwapFor] = useState<ProductSummary | null>(null);

  const [checkingBasket, setCheckingBasket] = useState(false);
  const [basketProgram, setBasketProgram] = useState("");
  const [basketSource, setBasketSource] = useState<"live" | "recorded" | null>(null);
  const [basketNote, setBasketNote] = useState<string | null>(null);
  const [basketElapsed, setBasketElapsed] = useState<number | null>(null);
  const [basketParseResult, setBasketParseResult] = useState<ParseResult | null>(null);
  const [openUiOpen, setOpenUiOpen] = useState(false);

  const handleDetectedBarcode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.replace(/\s+/g, "");
      const now = Date.now();
      const prevAt = lastScanAtRef.current[code];
      if (typeof prevAt === "number" && now - prevAt < 3000) {
        return;
      }

      setLoadingCode(code);
      try {
        const product = await fetchProductByBarcode(code);
        if (!product) {
          onToast(`Barcode ${code} not found`);
          return;
        }
        const outcome = processBasketScan(
          {
            basket,
            lastScanAtByCode: lastScanAtRef.current,
            shoppingList,
          },
          product,
          profile,
          () => Date.now(),
        );
        if (outcome.ignored) return;
        lastScanAtRef.current = outcome.lastScanAtByCode;
        setBasket(outcome.basket);
        if (outcome.tickedOffList) {
          setShoppingList(outcome.shoppingList);
          onToast(`${product.name} — ticked off your list`);
        }

        const mealOutcome = tickMealAndCheckEaters(activeMeal ?? null, product, profile);
        if (mealOutcome.updatedMeal && mealOutcome.updatedMeal !== activeMeal) {
          onUpdateMeal?.(mealOutcome.updatedMeal);
        }
        if (mealOutcome.tickedIngredients.length > 0) {
          const first = mealOutcome.tickedIngredients[0];
          setLatestMealTick(`${first.ingredientName} (${first.dishName})`);
          if (!outcome.tickedOffList) {
            onToast(`${product.name} — ticked ${first.ingredientName} for ${first.dishName}`);
          }
        } else {
          setLatestMealTick(null);
        }
        setMealWarnings(mealOutcome.warnings);

        if (outcome.entry) {
          setLatestItem(outcome.entry);
        }
        playScanFeedback();
      } catch {
        onToast("Could not look up scanned barcode");
      } finally {
        setLoadingCode(null);
      }
    },
    [activeMeal, basket, onToast, onUpdateMeal, profile, setBasket, setShoppingList, shoppingList],
  );

  const handleCheckBasket = async () => {
    if (basket.length === 0 || checkingBasket) return;
    setCheckingBasket(true);
    setBasketProgram("");
    setBasketSource(null);
    setBasketNote(null);
    setBasketElapsed(null);
    const started = performance.now();

    const basketProducts: ProductSummary[] = basket.map((b) => b.product);
    const res = await askAisle({
      question: "Check my basket for household allergens, diets, and concerns.",
      products: basketProducts,
      profile: trimProfileForModel(profile),
      liveEnabled,
      onPartial: (partial) => setBasketProgram(partial),
      onQuotaLeft,
    });

    setElapsedSafely(started);
    setCheckingBasket(false);
    setBasketSource(res.source);
    setBasketNote(res.reason ?? null);

    function setElapsedSafely(startMs: number) {
      setBasketElapsed(Math.max(0.1, (performance.now() - startMs) / 1000));
    }
  };

  const handleDecide = (item: BasketItem, d: "got" | "swap") => {
    if (swapFor) return;
    runtimeValue.noteInstant?.();
    if (d === "swap") {
      setSwapFor(item.product);
      return;
    }
    // Got it: keep it in the basket and tick it off the list.
    const tick = tickOffShoppingItemByCode(shoppingList, item.product, fuzzyMatchIngredient);
    if (tick.tickedOff) setShoppingList(tick.items);
    const entry: BasketItem = { ...item, tickedOffList: item.tickedOffList || tick.tickedOff };
    setBasket((prev) => [entry, ...prev.filter((b) => b.id !== item.id)]);
    setLatestItem(entry);
    setDecided((prev) => ({ ...prev, [item.id]: "got" }));
    onToast(`Got it: ${item.product.name}${entry.tickedOffList ? ", ticked off your list" : ""}`);
  };

  const handleSwapPicked = (candidate: ProductSummary) => {
    const old = swapFor;
    if (!old) return;
    const match = matchProductAgainstProfile(candidate, profile);
    const entry: BasketItem = {
      id: candidate.code,
      product: candidate,
      status: match.status,
      headline: match.headline,
      tickedOffList: false,
      scannedAt: Date.now(),
    };
    setBasket((prev) => [entry, ...prev.filter((b) => b.id !== old.code && b.id !== candidate.code)]);
    setLatestItem(entry);
    setDecided((prev) => ({ ...prev, [candidate.code]: "got" }));
    setSwapFor(null);
    onToast(`Swapped ${old.name} for ${candidate.name}`);
  };

  const removeBasketItem = (id: string) => {
    setBasket((prev) => prev.filter((b) => b.id !== id));
    if (latestItem?.id === id) setLatestItem(null);
  };

  const basketRuntime: AisleRuntimeValue = {
    ...runtimeValue,
    products: basket.map((b) => b.product),
  };

  return (
    <section className="aisle-store-mode" aria-label="Store mode" data-testid="store-mode-screen">
      <div className="aisle-store-mode__top">
        <button type="button" className="aisle-btn-ghost" onClick={onBack} data-testid="store-mode-back">
          <ArrowLeft size={16} aria-hidden />
          <span>Exit store mode</span>
        </button>

        <div className="aisle-store-mode__actions">
          {basket.length > 0 && (
            <button
              type="button"
              className="aisle-btn-ghost"
              onClick={() => {
                setBasket([]);
                setLatestItem(null);
                setBasketProgram("");
              }}
              data-testid="clear-basket-btn"
            >
              <Trash2 size={15} aria-hidden />
              <span>Clear</span>
            </button>
          )}
          <button
            type="button"
            className="aisle-btn-primary"
            disabled={basket.length === 0 || checkingBasket}
            onClick={() => void handleCheckBasket()}
            data-testid="check-basket-btn"
          >
            {checkingBasket ? <Loader2 size={16} className="aisle-spin" /> : <Sparkles size={16} aria-hidden />}
            <span>Check basket ({basket.length})</span>
          </button>
        </div>
      </div>

      <div className="aisle-store-mode__grid">
        <div className="aisle-store-mode__scanner">
          <CameraViewfinder
            active
            continuous
            onDetected={(code) => void handleDetectedBarcode(code)}
            onPhotoFallback={onPhotoFallback}
          />

          {/* Shelf items can always be tapped into the basket when without a camera */}
          <div className="aisle-store-shelf" data-testid="store-demo-shelf">
            <div className="aisle-section-head">
              <span>Quick add</span>
              {loadingCode && <Loader2 size={14} className="aisle-spin" />}
            </div>
            <div className="aisle-store-shelf__chips">
              {DEMO_PRODUCTS.map((demo) => (
                <button
                  key={demo.barcode}
                  type="button"
                  className="aisle-chip"
                  data-testid={`store-demo-${demo.barcode}`}
                  disabled={loadingCode === demo.barcode}
                  onClick={() => void handleDetectedBarcode(demo.barcode)}
                >
                  + {demo.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="aisle-store-mode__right">
          {mealWarnings.length > 0 && (
            <div className="aisle-meal-warning" role="alert" data-testid="meal-person-warning">
              <ShieldAlert size={18} aria-hidden />
              <div>
                {mealWarnings.map((w, idx) => (
                  <div key={`${w.dishName}-${w.personName}-${idx}`}>
                    <strong>
                      {w.dishName} — {w.personName}:
                    </strong>{" "}
                    {w.headline}
                  </div>
                ))}
              </div>
            </div>
          )}

{latestItem && (() => {
            const latestMatch = matchProductAgainstProfile(latestItem.product, profile);
            const verdict = formatSingleVerdictLine(latestMatch);
            return (
            <SwipeDecideCard decided={decided[latestItem.id] ?? null} onDecide={(d) => handleDecide(latestItem, d)}>
            <div
              key={`${latestItem.id}-${latestItem.scannedAt}`}
              className="aisle-store-latest aisle-reveal"
              data-testid="store-latest-card"
            >
              <div className={`aisle-store-latest__bar is-${latestItem.status}`} />
              <div className="aisle-store-latest__head">
                <ProductThumb
                  src={latestItem.product.imageUrl}
                  name={latestItem.product.name}
                  category={latestItem.product.primaryCategory}
                  size="md"
                  eager
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="aisle-store-latest__title">{latestItem.product.name}</div>
                  <div className="aisle-muted">
                    {[latestItem.product.brand, latestItem.product.quantity].filter(Boolean).join(", ")}
                  </div>
                  <div className="aisle-scores" style={{ marginTop: 6 }}>
                    <NutriScoreSvg grade={latestItem.product.nutriscore} size="sm" variant="letter" />
                    <NovaBadgeSvg group={latestItem.product.nova} size="sm" />
                  </div>
                </div>
              </div>
              <div className="aisle-verdict-line is-static" data-testid="store-latest-verdict">
                <span className="aisle-verdict-line__left">
                  <span className={`aisle-verdict-dot is-${latestMatch.status}`} aria-hidden />
                  <span>{verdict.text}</span>
                </span>
              </div>
              {latestItem.tickedOffList && (
                <div className="aisle-ticked-tag" data-testid="store-latest-ticked">
                  <Check size={13} aria-hidden />
                  <span>In list · ticked off</span>
                </div>
              )}
              {latestMealTick && (
                <div className="aisle-ticked-tag" data-testid="store-latest-meal-ticked">
                  <Check size={13} aria-hidden />
                  <span>Recipe: {latestMealTick}</span>
                </div>
              )}
            </div>
            </SwipeDecideCard>
            );
          })()}

          {(checkingBasket || basketProgram) && (
            <section
              className="aisle-answer-screen"
              aria-live="polite"
              data-testid="basket-answer-screen"
              data-answer-tone={answerTheme(basketProgram).tone}
            >
              <div className="aisle-answer-screen__head">
                <span className="aisle-answer-screen__q">
                  Basket check ({basket.length} {basket.length === 1 ? "item" : "items"})
                </span>
              </div>
              <div className="aisle-answer-screen__body">
                {checkingBasket && !basketProgram.trim() ? (
                  <div className="aisle-skeleton" aria-label="Checking basket">
                    <div className="aisle-skeleton__bar is-lg" />
                    <div className="aisle-skeleton__bar is-md" />
                  </div>
                ) : (
                  <AisleRuntimeProvider value={basketRuntime}>
                    <Renderer
                      response={basketProgram || null}
                      library={library}
                      isStreaming={checkingBasket}
                      onParseResult={setBasketParseResult}
                      toolProvider={toolProvider}
                    />
                  </AisleRuntimeProvider>
                )}
              </div>
              <div className="aisle-answer-screen__foot">
                <OpenUiStatusBar
                  isStreaming={checkingBasket}
                  statementCount={basketParseResult?.meta.statementCount ?? 0}
                  answerSource={basketSource}
                  sourceNote={basketNote}
                  elapsedSec={basketElapsed}
                  modelName={modelName}
                  open={openUiOpen}
                  onToggle={() => setOpenUiOpen((v) => !v)}
                />
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Bottom Basket Strip */}
      <div className="aisle-basket-strip" data-testid="basket-strip" aria-label="Scanned basket">
        <div className="aisle-basket-strip__head">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
            <ShoppingBasket size={16} aria-hidden />
            <span>Basket ({basket.length})</span>
          </span>
        </div>

        {basket.length === 0 ? (
          <p className="aisle-muted" style={{ margin: "4px 0 0" }}>
            Scan or tap an item to start.
          </p>
        ) : (
          <div className="aisle-basket-strip__items">
            {basket.map((item) => (
              <div
                key={item.id}
                className={`aisle-basket-chip is-${item.status}`}
                data-testid={`basket-item-${item.id}`}
                data-status={item.status}
              >
                <span className={`aisle-basket-dot is-${item.status}`} aria-hidden />
                <ProductThumb
                  src={item.product.imageUrl}
                  name={item.product.name}
                  category={item.product.primaryCategory}
                  size="xs"
                />
                <div className="aisle-basket-chip__info">
                  <span className="aisle-basket-chip__name">{item.product.name}</span>
                  {item.tickedOffList && (
                    <span className="aisle-ticked-tag" data-testid={`ticked-off-${item.id}`}>
                      <Check size={11} aria-hidden />
                      <span>ticked off your list</span>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="aisle-inline-x"
                  aria-label={`Remove ${item.product.name} from basket`}
                  onClick={() => removeBasketItem(item.id)}
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <SwapModal
        open={Boolean(swapFor)}
        current={swapFor}
        profile={profile}
        goals={runtimeValue.goals ?? []}
        onSwap={handleSwapPicked}
        onClose={() => setSwapFor(null)}
      />
    </section>
  );
}
