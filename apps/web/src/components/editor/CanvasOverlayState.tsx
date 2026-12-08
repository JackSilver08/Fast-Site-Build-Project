"use client";

import { createContext, useContext } from "react";

export interface CanvasOverlayContextValue {
  snapEnabled: boolean;
  setSnapEnabled: (v: boolean) => void;
  showGrid: boolean;
  setShowGrid: (v: boolean) => void;
  croppingId: string | null;
  setCroppingId: (id: string | null) => void;
  selectedLayerIds: string[];
  setSelectedLayerIds: (ids: string[]) => void;
  libraryDragType: string | null;
  setLibraryDragType: (type: string | null) => void;
}

export const CanvasOverlayContext = createContext<CanvasOverlayContextValue>({
  snapEnabled: true,
  setSnapEnabled: () => {},
  showGrid: false,
  setShowGrid: () => {},
  croppingId: null,
  setCroppingId: () => {},
  selectedLayerIds: [],
  setSelectedLayerIds: () => {},
  libraryDragType: null,
  setLibraryDragType: () => {},
});

export function useCanvasOverlay() {
  return useContext(CanvasOverlayContext);
}
