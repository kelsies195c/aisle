import { fuzzyMatchIngredient } from "./meal";
import type { ProductSummary } from "./off";
import { matchProductAgainstProfile, type HouseholdProfile } from "./profile";
import { tickOffShoppingItemByCode, type ShoppingListItem } from "./shopping-list";

export const DUPLICATE_SCAN_MS = 3000;

export interface BasketItem {
  id: string;
  product: ProductSummary;
  status: "red" | "amber" | "green" | "none";
  headline: string;
  tickedOffList: boolean;
  scannedAt: number;
}

export interface BasketScanState {
  basket: BasketItem[];
  lastScanAtByCode: Record<string, number>;
  shoppingList: ShoppingListItem[];
}

export interface BasketScanOutcome {
  ignored: boolean;
  basket: BasketItem[];
  lastScanAtByCode: Record<string, number>;
  shoppingList: ShoppingListItem[];
  tickedOffList: boolean;
  entry?: BasketItem;
}

/**
 * Processes a barcode or shelf-item scan in Store mode:
 * - Ignores duplicate scans of the same barcode within 3 s
 * - Computes deterministic household check status (red/amber/green/none)
 * - Ticks off a matching item on the shopping list with a flag
 */
export function processBasketScan(
  state: BasketScanState,
  product: ProductSummary,
  profile: HouseholdProfile,
  now: () => number = Date.now,
): BasketScanOutcome {
  const ts = now();
  const lastTs = state.lastScanAtByCode[product.code];
  if (typeof lastTs === "number" && ts - lastTs < DUPLICATE_SCAN_MS) {
    return {
      ignored: true,
      basket: state.basket,
      lastScanAtByCode: state.lastScanAtByCode,
      shoppingList: state.shoppingList,
      tickedOffList: false,
    };
  }

  const match = matchProductAgainstProfile(product, profile);
  const tickResult = tickOffShoppingItemByCode(state.shoppingList, product, fuzzyMatchIngredient);
  const existing = state.basket.find((b) => b.id === product.code);

  const entry: BasketItem = {
    id: product.code,
    product,
    status: match.status,
    headline: match.headline,
    tickedOffList: tickResult.tickedOff || Boolean(existing?.tickedOffList),
    scannedAt: ts,
  };

  const nextBasket = [entry, ...state.basket.filter((b) => b.id !== product.code)];

  return {
    ignored: false,
    basket: nextBasket,
    lastScanAtByCode: { ...state.lastScanAtByCode, [product.code]: ts },
    shoppingList: tickResult.items,
    tickedOffList: tickResult.tickedOff,
    entry,
  };
}

export function recomputeBasketStatuses(
  basket: BasketItem[],
  profile: HouseholdProfile,
): BasketItem[] {
  return basket.map((item) => {
    const match = matchProductAgainstProfile(item.product, profile);
    return {
      ...item,
      status: match.status,
      headline: match.headline,
    };
  });
}

let audioCtx: AudioContext | null = null;

/** Plays a short confirmation beep + vibration, muted in headless/automated test environments. */
export function playScanFeedback(opts?: { muted?: boolean }): boolean {
  const isAutomated =
    typeof navigator !== "undefined" && Boolean((navigator as { webdriver?: boolean }).webdriver);
  if (opts?.muted || isAutomated) return false;

  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(60);
    }
  } catch {
    // Ignore vibration errors
  }

  try {
    if (typeof window !== "undefined") {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        if (!audioCtx) audioCtx = new Ctx();
        const ctx = audioCtx;
        if (ctx.state === "suspended") void ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.value = 1180;
        gain.gain.value = 0.06;
        osc.connect(gain);
        gain.connect(ctx.destination);
        const t = ctx.currentTime;
        osc.start(t);
        osc.stop(t + 0.075);
      }
    }
  } catch {
    // Ignore audio errors
  }

  return true;
}
