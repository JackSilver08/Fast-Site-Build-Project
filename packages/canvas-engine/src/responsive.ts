import type { CanvasDocument, FreeformFrame, NodeId } from "./model.ts";
import { frameBounds } from "./geometry.ts";

export type Breakpoint = "desktop" | "tablet" | "mobile";
export type ResponsiveFrameOverrides = Partial<Pick<FreeformFrame, "x" | "y" | "width" | "height" | "rotation">>;
export type ResponsiveOverrides = Partial<Record<Breakpoint, ResponsiveFrameOverrides>>;

export const BREAKPOINT_WIDTHS: Record<Breakpoint, number> = {
  desktop: 1440,
  tablet: 768,
  mobile: 390,
};

export const MOBILE_HEADER_CLEARANCE = 12;

export function getBreakpointWidth(breakpoint: Breakpoint, desktopWidth = BREAKPOINT_WIDTHS.desktop): number {
  if (breakpoint === "desktop") return desktopWidth;
  return BREAKPOINT_WIDTHS[breakpoint];
}

export function resolveResponsiveFrame(frame: FreeformFrame, breakpoint: Breakpoint, overrides?: ResponsiveOverrides): FreeformFrame {
  return { ...frame, ...(overrides?.[breakpoint] ?? {}) };
}

export function mergeResponsiveOverride(
  overrides: ResponsiveOverrides | undefined,
  breakpoint: Breakpoint,
  patch: ResponsiveFrameOverrides,
): ResponsiveOverrides {
  return {
    ...(overrides ?? {}),
    [breakpoint]: { ...(overrides?.[breakpoint] ?? {}), ...patch },
  };
}

export function clearResponsiveOverride(
  overrides: ResponsiveOverrides | undefined,
  breakpoint: Breakpoint,
): ResponsiveOverrides | undefined {
  if (!overrides || !(breakpoint in overrides)) return overrides;
  const next = { ...overrides };
  delete next[breakpoint];
  return Object.keys(next).length > 0 ? next : undefined;
}

export interface ViewportFrameOptions {
  baseWidth?: number;
  targetWidth?: number;
  minTop?: number;
}

/**
 * Resolve a freeform frame for a target breakpoint.
 * Desktop uses the canonical frame (plus any desktop override).
 * Tablet/Mobile proportionally adapt from Desktop when a field is not explicitly overridden.
 */
export function resolveViewportFrame(
  frame: FreeformFrame,
  breakpoint: Breakpoint,
  overrides?: ResponsiveOverrides,
  options: ViewportFrameOptions = {},
): FreeformFrame {
  const baseWidth = Math.max(1, options.baseWidth ?? BREAKPOINT_WIDTHS.desktop);
  const targetWidth = Math.max(1, options.targetWidth ?? getBreakpointWidth(breakpoint, baseWidth));
  const override = overrides?.[breakpoint];

  let resolved: FreeformFrame;
  if (breakpoint === "desktop") {
    resolved = { ...frame, ...(override ?? {}) };
  } else {
    const scale = Math.min(1, targetWidth / baseWidth);
    const autoWidth = Math.min(targetWidth, Math.max(16, Math.round(frame.width * scale)));
    const autoHeight = Math.max(16, Math.round(frame.height * scale));
    const maxAutoX = Math.max(0, targetWidth - autoWidth);
    const autoX = Math.min(maxAutoX, Math.max(0, Math.round(frame.x * scale)));
    const autoY = Math.max(0, Math.round(frame.y * scale));
    resolved = {
      x: override?.x ?? autoX,
      y: override?.y ?? autoY,
      width: override?.width ?? autoWidth,
      height: override?.height ?? autoHeight,
      rotation: override?.rotation ?? frame.rotation,
      zIndex: frame.zIndex,
    };
  }

  if (typeof options.minTop === "number" && Number.isFinite(options.minTop)) {
    const bounds = frameBounds(resolved);
    if (bounds.y < options.minTop) {
      resolved = { ...resolved, y: resolved.y + (options.minTop - bounds.y) };
    }
  }
  return resolved;
}

function framesOverlap(a: FreeformFrame, b: FreeformFrame): boolean {
  const aBounds = frameBounds(a);
  const bBounds = frameBounds(b);
  return aBounds.x < bBounds.x + bBounds.width
    && aBounds.x + aBounds.width > bBounds.x
    && aBounds.y < bBounds.y + bBounds.height
    && aBounds.y + aBounds.height > bBounds.y;
}

function stackMobileFrame(node: CanvasDocument["nodes"][string], frame: FreeformFrame, viewportWidth: number, y: number): FreeformFrame {
  const horizontalPadding = 16;
  const availableWidth = Math.max(16, viewportWidth - horizontalPadding * 2);
  const isText = node.type === "Heading" || node.type === "TextBlock" || node.type === "Button" || node.type === "NavLink";
  const isMedia = node.type === "ImageBlock" || node.type === "VideoBlock";
  const width = isText || isMedia
    ? availableWidth
    : Math.min(availableWidth, Math.max(16, frame.width));
  const mediaRatio = frame.width > 0 ? frame.height / frame.width : 0.75;
  const height = isMedia
    ? Math.max(96, Math.round(width * Math.min(1.25, Math.max(0.45, mediaRatio))))
    : isText
      ? Math.max(frame.height, node.type === "Heading" ? 72 : 112)
      : frame.height;
  return {
    ...frame,
    x: isText || isMedia ? horizontalPadding : Math.max(horizontalPadding, Math.min(frame.x, viewportWidth - width - horizontalPadding)),
    y,
    width,
    height,
  };
}

function isLayoutDecoration(node: CanvasDocument["nodes"][string]): boolean {
  return node.type === "ShapeBlock" || node.type === "Divider";
}

function autoArrangeResponsiveFrames(
  document: CanvasDocument,
  breakpoint: Breakpoint,
  frames: Record<NodeId, FreeformFrame>,
  viewportWidth: number,
  bodyMinTop: number,
  headerHeight: number,
): void {
  if (breakpoint === "desktop") return;
  const rootNodes = document.rootIds
    .map((id) => document.nodes[id])
    .filter((node): node is CanvasDocument["nodes"][string] => Boolean(node && node.layout.mode === "freeform" && node.type !== "HeaderNavbar" && node.type !== "Footer" && node.visible));
  const autoNodes = rootNodes
    .filter((node) => !isLayoutDecoration(node) && !node.responsive?.[breakpoint])
    .sort((a, b) => {
      const aFrame = a.layout.mode === "freeform" ? a.layout.frame : undefined;
      const bFrame = b.layout.mode === "freeform" ? b.layout.frame : undefined;
      return (aFrame?.y ?? 0) - (bFrame?.y ?? 0) || (aFrame?.x ?? 0) - (bFrame?.x ?? 0);
    });
  if (autoNodes.length === 0) return;

  if (breakpoint === "mobile") {
    let cursor = Math.max(bodyMinTop + 16, headerHeight + 16);
    for (const node of autoNodes) {
      const next = stackMobileFrame(node, frames[node.id]!, viewportWidth, cursor);
      frames[node.id] = next;
      cursor = next.y + next.height + 24;
    }
    return;
  }

  const occupied = rootNodes
    .filter((node) => !isLayoutDecoration(node) && Boolean(node.responsive?.[breakpoint]))
    .map((node) => frames[node.id]!)
    .filter(Boolean);
  for (const node of autoNodes) {
    let next = frames[node.id]!;
    let safety = 0;
    while (occupied.some((other) => framesOverlap(next, other)) && safety < 100) {
      const lowestCollision = occupied
        .filter((other) => framesOverlap(next, other))
        .reduce((lowest, other) => Math.max(lowest, frameBounds(other).y + frameBounds(other).height), next.y);
      next = { ...next, y: lowestCollision + 24 };
      safety += 1;
    }
    frames[node.id] = next;
    occupied.push(next);
  }
}

export interface ResolvedBodyLayout {
  viewportWidth: number;
  configuredBodyHeight: number;
  bodyHeight: number;
  bodyMinTop: number;
  maxFreeformBottom: number;
  frames: Record<NodeId, FreeformFrame>;
}

/**
 * Single layout calculation shared by Canvas and Preview so geometry,
 * responsive frames, mobile Header clearance, and Footer placement match.
 */
export function computeResolvedBodyLayout(input: {
  document: CanvasDocument;
  breakpoint: Breakpoint;
  headerHeight?: number;
  footerHeight?: number;
}): ResolvedBodyLayout {
  const { document, breakpoint } = input;
  const headerHeight = Math.max(0, Math.ceil(input.headerHeight ?? 0));
  const footerHeight = Math.max(0, Math.ceil(input.footerHeight ?? 0));
  const viewportWidth = getBreakpointWidth(breakpoint, document.page.width);
  const configuredBodyHeight = Math.max(240, Math.round(document.page.height - headerHeight - footerHeight));
  const bodyMinTop = breakpoint === "mobile" && headerHeight > 0
    ? headerHeight + MOBILE_HEADER_CLEARANCE
    : 0;

  const frames: Record<NodeId, FreeformFrame> = {};
  const autoMobileRootIds: NodeId[] = [];
  let minAutoMobileTop = Infinity;

  for (const node of Object.values(document.nodes)) {
    if (node.layout.mode !== "freeform") continue;
    const isRootBody = node.parentId === null && node.type !== "HeaderNavbar" && node.type !== "Footer";
    const resolved = resolveViewportFrame(node.layout.frame, breakpoint, node.responsive, {
      baseWidth: document.page.width,
      targetWidth: viewportWidth,
    });
    frames[node.id] = resolved;

    if (isRootBody && breakpoint === "mobile" && bodyMinTop > 0 && node.responsive?.mobile?.y === undefined) {
      autoMobileRootIds.push(node.id);
      const bounds = frameBounds(resolved);
      if (bounds.y < minAutoMobileTop) minAutoMobileTop = bounds.y;
    }
  }

  autoArrangeResponsiveFrames(document, breakpoint, frames, viewportWidth, bodyMinTop, headerHeight);

  // Shift auto-adapted mobile elements together so relative spacing survives Header clearance.
  if (breakpoint === "mobile" && bodyMinTop > 0 && minAutoMobileTop < bodyMinTop) {
    const shiftY = bodyMinTop - minAutoMobileTop;
    for (const id of autoMobileRootIds) {
      frames[id] = { ...frames[id]!, y: frames[id]!.y + shiftY };
    }
  }

  // Enforce hard Mobile Header clearance for every root body freeform node (including manual overrides).
  let maxFreeformBottom = 0;
  for (const id of document.rootIds) {
    const node = document.nodes[id];
    if (!node || node.type === "HeaderNavbar" || node.type === "Footer" || node.layout.mode !== "freeform") {
      continue;
    }
    let resolved = frames[id]!;
    if (breakpoint === "mobile" && bodyMinTop > 0) {
      const bounds = frameBounds(resolved);
      if (bounds.y < bodyMinTop) {
        resolved = { ...resolved, y: resolved.y + (bodyMinTop - bounds.y) };
        frames[id] = resolved;
      }
    }
    if (node.visible) {
      const bounds = frameBounds(resolved);
      const bottomInBody = bounds.y + bounds.height - headerHeight;
      if (bottomInBody > maxFreeformBottom) maxFreeformBottom = bottomInBody;
    }
  }

  return {
    viewportWidth,
    configuredBodyHeight,
    bodyHeight: Math.max(configuredBodyHeight, Math.ceil(maxFreeformBottom)),
    bodyMinTop,
    maxFreeformBottom: Math.max(0, Math.ceil(maxFreeformBottom)),
    frames,
  };
}
