import React, { createContext, useContext } from "react";

export interface AisleRuntimeValue {
  /** Number of times `similar` Query ran after initial load due to filter taps. */
  filterRefetchCount: number;
  /** True once the user has tapped at least one FilterChips option on the current screen. */
  filterUsed: boolean;
  markFilterUsed: () => void;
  /** Opens a product barcode from a ProductList item tap. */
  onOpenBarcode?: (barcode: string) => void;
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
