import type { Point } from "./geometry.ts";

export interface CanvasViewport { zoom: number; panX: number; panY: number }

export function assertViewport(viewport: CanvasViewport): void {
  if (!Number.isFinite(viewport.zoom) || viewport.zoom <= 0) throw new RangeError("Viewport zoom must be positive");
  if (!Number.isFinite(viewport.panX) || !Number.isFinite(viewport.panY)) throw new RangeError("Viewport pan must be finite");
}

export function screenToCanvas(point: Point, viewport: CanvasViewport): Point {
  assertViewport(viewport);
  return { x: (point.x - viewport.panX) / viewport.zoom, y: (point.y - viewport.panY) / viewport.zoom };
}

export function canvasToScreen(point: Point, viewport: CanvasViewport): Point {
  assertViewport(viewport);
  return { x: point.x * viewport.zoom + viewport.panX, y: point.y * viewport.zoom + viewport.panY };
}

export function zoomAt(viewport: CanvasViewport, zoom: number, screenPoint: Point): CanvasViewport {
  const before = screenToCanvas(screenPoint, viewport);
  const next = { ...viewport, zoom };
  const after = canvasToScreen(before, next);
  return { ...next, panX: viewport.panX + screenPoint.x - after.x, panY: viewport.panY + screenPoint.y - after.y };
}
