import React, { createContext, useContext } from "react";
import type { ProductSummary } from "./off";
import type { AddToListInput } from "./shopping-list";

export interface AisleRuntimeValue {
  /** Currently active product(s) in the workspace, for photos/metadata inside OpenUI tables. */
  products?: ProductSummary[];
  /** Number of times `similar` Query ran after initial load due to filter taps. */
  filterRefetchCount: number;
  /** True once the user has tapped at least one FilterChips option on the current screen. */
  filterUsed: boolean;
  markFilterUsed: () => void;
  /** Opens a product barcode from a ProductList item tap. */
  onOpenBarcode?: (barcode: string) => void;
  /** Adds a product or list item to the local shopping list. */
  onAddToList?: (input: AddToListInput) => void;
  /** Checks whether a product code/name is already on the shopping list. */
  isInShoppingList?: (codeOrName: string) => boolean;
}

const defaultValue: AisleRuntimeValue = {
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
