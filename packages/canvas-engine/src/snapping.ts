import type { FreeformFrame } from "./model.ts";

export interface SnapGuide { axis: "x" | "y"; value: number; distance: number }
export interface SnapResult { frame: FreeformFrame; guides: SnapGuide[] }

function nearest(value: number, targets: number[], threshold: number): { value: number; distance: number } | null {
  let best: { value: number; distance: number } | null = null;
  for (const target of targets) {
    const distance = Math.abs(value - target);
    if (distance <= threshold && (!best || distance < best.distance)) best = { value: target, distance };
  }
  return best;
}

export function snapFrame(
  frame: FreeformFrame,
  targets: { x?: number[]; y?: number[]; grid?: number },
  threshold = 6,
): SnapResult {
  const xTargets = [...(targets.x ?? [])];
  const yTargets = [...(targets.y ?? [])];
  if (targets.grid && targets.grid > 0) {
    xTargets.push(Math.round(frame.x / targets.grid) * targets.grid);
    yTargets.push(Math.round(frame.y / targets.grid) * targets.grid);
  }
  const x = [
    { position: frame.x, offset: 0 },
    { position: frame.x + frame.width / 2, offset: frame.width / 2 },
    { position: frame.x + frame.width, offset: frame.width },
  ].map((candidate) => {
    const match = nearest(candidate.position, xTargets, threshold);
    return match ? { value: match.value - candidate.offset, distance: match.distance, guide: match.value } : null;
  }).filter((match): match is { value: number; distance: number; guide: number } => Boolean(match)).sort((a, b) => a.distance - b.distance)[0] ?? null;
  const y = [
    { position: frame.y, offset: 0 },
    { position: frame.y + frame.height / 2, offset: frame.height / 2 },
    { position: frame.y + frame.height, offset: frame.height },
  ].map((candidate) => {
    const match = nearest(candidate.position, yTargets, threshold);
    return match ? { value: match.value - candidate.offset, distance: match.distance, guide: match.value } : null;
  }).filter((match): match is { value: number; distance: number; guide: number } => Boolean(match)).sort((a, b) => a.distance - b.distance)[0] ?? null;
  return {
    frame: { ...frame, ...(x ? { x: x.value } : {}), ...(y ? { y: y.value } : {}) },
    guides: [
      ...(x ? [{ axis: "x" as const, value: x.guide, distance: x.distance }] : []),
      ...(y ? [{ axis: "y" as const, value: y.guide, distance: y.distance }] : []),
    ],
  };
}
