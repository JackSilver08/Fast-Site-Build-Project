import {
  createEmptyCanvasDocument,
  createFlowNode,
  createFreeformNode,
  type CanvasDocument,
  type CanvasNode,
  type FreeformFrame,
} from "./model.ts";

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
    ...(typeof persistedPage?.background === "string" ? { background: persistedPage.background } : {}),
  });
  const used = new Set<string>();
  const visit = (item: LegacyComponentData, parentId: string | null, path: string, freeformParent: boolean, slotName?: string): string => {
    const id = getStableId(item, path, used);
    const props = item.props ?? {};
    const frame = getFrame(props);
    const isFreeform = freeformParent || Boolean(frame);
    const node: CanvasNode = isFreeform
      ? createFreeformNode({ id, type: item.type, props, parentId, slotName, frame: frame ?? { x: 24, y: 24, width: 280, height: 120, rotation: 0, zIndex: 0 } })
      : createFlowNode({ id, type: item.type, props, parentId, slotName });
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
      background: document.page.background,
    },
  };
}
