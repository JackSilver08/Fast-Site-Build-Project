import {
  createEmptyCanvasDocument,
  createFlowNode,
  createFreeformNode,
  type CanvasDocument,
  type CanvasNode,
  type FreeformFrame,
} from "./model.ts";
import type { Breakpoint, ResponsiveFrameOverrides, ResponsiveOverrides } from "./responsive.ts";

export interface LegacyComponentData {
  type: string;
  props?: Record<string, unknown>;
}

export interface LegacyPageData {
  content?: LegacyComponentData[];
  /** Persisted canvas metadata kept alongside the legacy Puck content tree. */
  page?: {
    width?: number;
    height?: number;
    responsiveHeights?: Partial<Record<"tablet" | "mobile", number>>;
    background?: string;
  };
}

function getStableId(item: LegacyComponentData, path: string, used: Set<string>): string {
  const raw = typeof item.props?.id === "string" ? item.props.id : `${item.type.toLowerCase()}-${path}`;
  let id = raw || `node-${path}`;
  let suffix = 2;
  while (used.has(id)) id = `${raw}-${suffix++}`;
  used.add(id);
  return id;
}

function getChildItems(props: Record<string, unknown>): Array<{ key: string; items: LegacyComponentData[] }> {
  return Object.entries(props)
    .filter(([, value]) => Array.isArray(value) && value.every((item) => item && typeof item === "object" && typeof (item as LegacyComponentData).type === "string"))
    .map(([key, value]) => ({ key, items: value as LegacyComponentData[] }));
}

function getFrame(props: Record<string, unknown>): FreeformFrame | null {
  const raw = props.frame;
  if (!raw || typeof raw !== "object") return null;
  const frame = raw as Record<string, unknown>;
  if (![frame.x, frame.y, frame.w, frame.h].every((value) => typeof value === "number" && Number.isFinite(value))) return null;
  return {
    x: frame.x as number,
    y: frame.y as number,
    width: Math.max(16, frame.w as number),
    height: Math.max(16, frame.h as number),
    rotation: typeof frame.rotate === "number" ? frame.rotate : 0,
    zIndex: typeof frame.zIndex === "number" ? frame.zIndex : 0,
  };
}

export function extractResponsiveOverrides(props: Record<string, unknown>): ResponsiveOverrides | undefined {
  const raw = props.responsiveFrame;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  const out: ResponsiveOverrides = {};
  for (const bp of ["desktop", "tablet", "mobile"] as Breakpoint[]) {
    const entry = record[bp];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const source = entry as Record<string, unknown>;
    const patch: ResponsiveFrameOverrides = {};
    if (typeof source.x === "number" && Number.isFinite(source.x)) patch.x = source.x;
    if (typeof source.y === "number" && Number.isFinite(source.y)) patch.y = source.y;
    if (typeof source.width === "number" && Number.isFinite(source.width) && source.width > 0) patch.width = Math.max(16, source.width);
    if (typeof source.height === "number" && Number.isFinite(source.height) && source.height > 0) patch.height = Math.max(16, source.height);
    if (typeof source.rotation === "number" && Number.isFinite(source.rotation)) patch.rotation = source.rotation;
    if (Object.keys(patch).length > 0) out[bp] = patch;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function extractLayerMeta(props: Record<string, unknown>): { name?: string; visible: boolean; locked: boolean } {
  const raw = props.layer;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { visible: true, locked: false };
  }
  const layer = raw as Record<string, unknown>;
  return {
    ...(typeof layer.name === "string" && layer.name.trim() ? { name: layer.name } : {}),
    visible: layer.hidden !== true,
    locked: layer.locked === true,
  };
}

export function legacyPuckToCanvasDocument(
  data: LegacyPageData,
  options: { id: string; title?: string; width?: number; height?: number } = { id: "legacy-page" },
): CanvasDocument {
  const persistedPage = data.page;
  const document = createEmptyCanvasDocument({
    ...options,
    ...(typeof persistedPage?.width === "number" && Number.isFinite(persistedPage.width)
      ? { width: persistedPage.width }
      : {}),
    ...(typeof persistedPage?.height === "number" && Number.isFinite(persistedPage.height)
      ? { height: persistedPage.height }
      : {}),
    ...(persistedPage?.responsiveHeights ? { responsiveHeights: persistedPage.responsiveHeights } : {}),
    ...(typeof persistedPage?.background === "string" ? { background: persistedPage.background } : {}),
  });
  const used = new Set<string>();
  const visit = (item: LegacyComponentData, parentId: string | null, path: string, freeformParent: boolean, slotName?: string): string => {
    const id = getStableId(item, path, used);
    const props = { ...(item.props ?? {}) };
    if (
      item.type === "NavLink" &&
      (props.href === undefined || props.href === "#") &&
      typeof props.label === "string" &&
      /^https?:\/\//i.test(props.label)
    ) {
      props.href = props.label;
    }
    const frame = getFrame(props);
    const responsive = extractResponsiveOverrides(props);
    const layer = extractLayerMeta(props);
    const isFreeform = freeformParent || Boolean(frame);
    const node: CanvasNode = isFreeform
      ? createFreeformNode({ id, type: item.type, name: layer.name, props, parentId, slotName, frame: frame ?? { x: 24, y: 24, width: 280, height: 120, rotation: 0, zIndex: 0 }, responsive })
      : createFlowNode({ id, type: item.type, name: layer.name, props, parentId, slotName });
    node.visible = layer.visible;
    node.locked = layer.locked;
    document.nodes[id] = node;
    if (parentId) document.nodes[parentId]!.childIds.push(id);
    else document.rootIds.push(id);
    const childFreeform = item.type === "FreeformFrame" || item.type === "GroupBlock" || isFreeform;
    for (const { key, items } of getChildItems(props)) {
      for (let index = 0; index < items.length; index += 1) {
        visit(items[index]!, id, `${path}-${key}-${index}`, childFreeform, key);
      }
    }
    return id;
  };
  for (const [index, item] of (data.content ?? []).entries()) visit(item, null, `${index}`, false);
  return document;
}

export function canvasDocumentToLegacyPuck(document: CanvasDocument): LegacyPageData {
  const build = (id: string): LegacyComponentData => {
    const node = document.nodes[id]!;
    const props = structuredClone(node.props);
    if (node.layout.mode === "freeform") {
      props.frame = {
        ...(typeof props.frame === "object" && props.frame ? props.frame : {}),
        x: node.layout.frame.x,
        y: node.layout.frame.y,
        w: node.layout.frame.width,
        h: node.layout.frame.height,
        rotate: node.layout.frame.rotation,
        zIndex: node.layout.frame.zIndex,
      };
      if (node.responsive && Object.keys(node.responsive).length > 0) {
        props.responsiveFrame = structuredClone(node.responsive);
      } else {
        delete props.responsiveFrame;
      }
    }
    const existingLayer = props.layer && typeof props.layer === "object" && !Array.isArray(props.layer)
      ? { ...(props.layer as Record<string, unknown>) }
      : null;
    if (node.name || !node.visible || node.locked || existingLayer) {
      const nextLayer: Record<string, unknown> = { ...(existingLayer ?? {}) };
      if (node.name) nextLayer.name = node.name;
      else delete nextLayer.name;
      if (!node.visible) nextLayer.hidden = true;
      else delete nextLayer.hidden;
      if (node.locked) nextLayer.locked = true;
      else delete nextLayer.locked;
      if (Object.keys(nextLayer).length > 0) props.layer = nextLayer;
      else delete props.layer;
    }
    props.id = props.id ?? node.id;
    const childrenBySlot = new Map<string, LegacyComponentData[]>();
    for (const childId of node.childIds) {
      const child = document.nodes[childId];
      if (!child) continue;
      const slot = child.slotName ?? "items";
      const list = childrenBySlot.get(slot) ?? [];
      list.push(build(childId));
      childrenBySlot.set(slot, list);
    }
    for (const [slot, children] of childrenBySlot) props[slot] = children;
    return { type: node.type, props };
  };
  return {
    content: document.rootIds.map(build),
    page: {
      width: document.page.width,
      height: document.page.height,
      ...(document.page.responsiveHeights ? { responsiveHeights: document.page.responsiveHeights } : {}),
      background: document.page.background,
    },
  };
}
