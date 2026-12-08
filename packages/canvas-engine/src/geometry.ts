import type { FreeformFrame } from "./model.ts";

export interface Point { x: number; y: number }
export interface Rect { x: number; y: number; width: number; height: number }
export type ResizeHandle = "nw" | "n" | "ne" | "w" | "e" | "sw" | "s" | "se";

export function rotatePoint(point: Point, center: Point, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return { x: center.x + dx * cos - dy * sin, y: center.y + dx * sin + dy * cos };
}

export function frameCenter(frame: Pick<FreeformFrame, "x" | "y" | "width" | "height">): Point {
  return { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 };
}

export function frameCorners(frame: FreeformFrame): Point[] {
  const center = frameCenter(frame);
  return [
    { x: frame.x, y: frame.y },
    { x: frame.x + frame.width, y: frame.y },
    { x: frame.x + frame.width, y: frame.y + frame.height },
    { x: frame.x, y: frame.y + frame.height },
  ].map((point) => rotatePoint(point, center, frame.rotation));
}

export function boundsOfPoints(points: Point[]): Rect {
  if (points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

export function frameBounds(frame: FreeformFrame): Rect {
  return boundsOfPoints(frameCorners(frame));
}

export function moveFrame(frame: FreeformFrame, delta: Point): FreeformFrame {
  return { ...frame, x: frame.x + delta.x, y: frame.y + delta.y };
}

function clampDimension(value: number, minimum: number): number {
  return Math.max(minimum, Number.isFinite(value) ? value : minimum);
}

/** Resize a rotated frame while keeping the opposite edge/corner anchored. */
export function resizeFrame(
  frame: FreeformFrame,
  handle: ResizeHandle,
  delta: Point,
  options: { minWidth?: number; minHeight?: number; lockRatio?: boolean } = {},
): FreeformFrame {
  const minWidth = options.minWidth ?? 16;
  const minHeight = options.minHeight ?? 16;
  const radians = (frame.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const localDelta = { x: delta.x * cos + delta.y * sin, y: -delta.x * sin + delta.y * cos };
  const left = 0;
  const top = 0;
  const right = frame.width;
  const bottom = frame.height;
  let nextLeft = left;
  let nextTop = top;
  let nextRight = right;
  let nextBottom = bottom;

  if (handle.includes("w")) nextLeft = Math.min(right - minWidth, left + localDelta.x);
  if (handle.includes("e")) nextRight = Math.max(left + minWidth, right + localDelta.x);
  if (handle.includes("n")) nextTop = Math.min(bottom - minHeight, top + localDelta.y);
  if (handle.includes("s")) nextBottom = Math.max(top + minHeight, bottom + localDelta.y);

  let width = clampDimension(nextRight - nextLeft, minWidth);
  let height = clampDimension(nextBottom - nextTop, minHeight);
  const corner = handle.length === 2;
  if (corner && options.lockRatio) {
    const ratio = frame.width / frame.height;
    if (Math.abs(width - frame.width) >= Math.abs(height - frame.height) * ratio) {
      height = clampDimension(width / ratio, minHeight);
    } else {
      width = clampDimension(height * ratio, minWidth);
    }
    if (handle.includes("w")) nextLeft = right - width; else nextRight = left + width;
    if (handle.includes("n")) nextTop = bottom - height; else nextBottom = top + height;
  }

  const localCenterShift = {
    x: (nextLeft + nextRight - frame.width) / 2,
    y: (nextTop + nextBottom - frame.height) / 2,
  };
  const worldShift = {
    x: localCenterShift.x * cos - localCenterShift.y * sin,
    y: localCenterShift.x * sin + localCenterShift.y * cos,
  };
  // The frame is stored as an unrotated box whose transform origin is its
  // center. Rebuild x/y from the new center instead of applying a second
  // edge correction; the old formula inverted the apparent resize direction
  // for rotated frames and moved the anchored edge.
  const center = frameCenter(frame);
  const nextCenter = {
    x: center.x + worldShift.x,
    y: center.y + worldShift.y,
  };
  return {
    ...frame,
    x: nextCenter.x - width / 2,
    y: nextCenter.y - height / 2,
    width,
    height,
  };
}

export function pointInFrame(point: Point, frame: FreeformFrame): boolean {
  const local = rotatePoint(point, frameCenter(frame), -frame.rotation);
  return local.x >= frame.x && local.x <= frame.x + frame.width &&
    local.y >= frame.y && local.y <= frame.y + frame.height;
}
