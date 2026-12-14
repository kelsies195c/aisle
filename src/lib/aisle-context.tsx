import React, { createContext, useContext } from "react";
import type { HistoryEntry } from "./history";
import type { SupportedLang } from "./i18n";
import type { ActiveMealPlan, CookStepItem, MealDish } from "./meal";
import type { ProductSummary } from "./off";
import type { HouseholdProfile } from "./profile";
import type { GoalId, IngredientToken } from "./touch";
import type { AddToListInput, ShoppingListItem } from "./shopping-list";

export interface AisleRuntimeValue {
  /** Currently active product(s) in the workspace, for photos/metadata inside OpenUI tables. */
  products?: ProductSummary[];
  /** Active UI language. */
  lang?: SupportedLang;
  /** Live model availability for optional translation calls. */
  liveEnabled?: boolean;
  /** Current household profile for inline checks / swaps. */
  profile?: HouseholdProfile;
  /** Recent scan history (for "have it" checks on recipe ingredients). */
  history?: HistoryEntry[];
  /** Current shopping list items (for "have it" checks). */
  shoppingList?: ShoppingListItem[];
  /** Active meal plan state (for ticked ingredients). */
  activeMeal?: ActiveMealPlan | null;
  /** Number of times `similar` Query ran after initial load due to filter taps. */
  filterRefetchCount: number;
  /** True once the user has tapped at least one FilterChips option on the current screen. */
  filterUsed: boolean;
  markFilterUsed: () => void;
  /** Opens a product barcode from a ProductList item tap. */
  onOpenBarcode?: (barcode: string) => void;
  /** Adds a product or list item to the local shopping list. */
  onAddToList?: (input: AddToListInput) => void;
  /** Adds missing meal ingredients tagged with dishName to the local shopping list. */
  onAddMissingToList?: (dishName: string, items: AddToListInput[]) => number;
  /** Syncs parsed MealPlan dishes/ingredients into active meal state. */
  onSyncMealPlan?: (title: string, dishes: MealDish[]) => void;
  /** Opens full-screen cook mode for a dish or explicit CookSteps payload. */
  onStartCookMode?: (dishName: string, servings: number, steps?: CookStepItem[]) => void;
  /** Active "My goals" (re-sort and filter every list, 0 model calls). */
  goals?: GoalId[];
  /** Tapping an ingredient word in IngredientText opens its card. */
  onIngredientTap?: (token: IngredientToken) => void;
  /** NutrientCompare row tap: index of the winning product (or null) to highlight on the page. */
  onHighlightProduct?: (index: number | null) => void;
  /** Counts one instant (model-free) answer for the session counter. */
  noteInstant?: () => void;
  /** Checks whether a product code/name is already on the shopping list. */
  isInShoppingList?: (codeOrName: string) => boolean;
}

const defaultValue: AisleRuntimeValue = {
  lang: "en",
  filterRefetchCount: 0,
  filterUsed: false,
  markFilterUsed: () => {},
};

export const AisleRuntimeContext = createContext<AisleRuntimeValue>(defaultValue);

export function useAisleRuntime() {
  return useContext(AisleRuntimeContext);
}

export const AisleRuntimeProvider: React.FC<{
  value: AisleRuntimeValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <AisleRuntimeContext.Provider value={value}>{children}</AisleRuntimeContext.Provider>
);
