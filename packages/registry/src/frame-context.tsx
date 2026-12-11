"use client";

import React, { createContext, useContext } from "react";

interface FreeformParentContextValue {
  isFreeformParent: boolean;
  frameId: string | null;
}

const FreeformParentContext = createContext<FreeformParentContextValue>({
  isFreeformParent: false,
  frameId: null,
});

export const FreeformParentProvider = FreeformParentContext.Provider;

export function useFreeformParent() {
  return useContext(FreeformParentContext);
}
