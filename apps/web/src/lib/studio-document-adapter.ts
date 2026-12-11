import type { CanvasDocument } from "@builder/canvas-engine";
import {
  createEmptyCanvasDocument,
  createFlowNode,
  createFreeformNode,
  assertCanvasDocument,
  extractLayerMeta,
  extractResponsiveOverrides,
} from "@builder/canvas-engine";
import type { LegacyPageData } from "@builder/canvas-engine";
import { COMPONENT_CATALOG } from "@builder/registry";

type LegacyNode = { type: string; props?: Record<string, unknown> };
type SlotDefinition = { field: string; kind: "flow" | "freeform" };
const slotMap = new Map<string, SlotDefinition[]>(
  COMPONENT_CATALOG.map((entry) => [
    entry.type,
    (entry.slotFields ?? []).map((field) => ({
      field,
      kind: "flow",
    })),
  ]),
);

function stableId(item: LegacyNode, path: string, used: Set<string>): string {
  const props = item.props ?? {};
  const fallback = `${item.type.toLowerCase()}-${path.replaceAll(".", "-")}`;
  const raw = typeof props.id === "string" && props.id.trim() ? props.id : fallback;
  let candidate = raw;
  let suffix = 2;
  while (used.has(candidate)) candidate = `${raw}-${suffix++}`;
  used.add(candidate);
  return candidate;
}

function frameFromProps(props: Record<string, unknown>) {
  const value = props.frame;
  if (!value || typeof value !== "object") return null;
  const frame = value as Record<string, unknown>;
  const x = typeof frame.x === "number" ? frame.x : undefined;
  const y = typeof frame.y === "number" ? frame.y : undefined;
  const width = typeof frame.w === "number" ? frame.w : undefined;
  const height = typeof frame.h === "number" ? frame.h : undefined;
  if (x === undefined || y === undefined || width === undefined || height === undefined) return null;
  return {
    x, y, width: Math.max(16, width), height: Math.max(16, height),
    rotation: typeof frame.rotate === "number" ? frame.rotate : 0,
    zIndex: typeof frame.zIndex === "number" ? frame.zIndex : 0,
  };
}

function hasFrameCoordinate(props: Record<string, unknown>): boolean {
  const value = props.frame;
  if (!value || typeof value !== "object") return false;
  const frame = value as Record<string, unknown>;
  return typeof frame.x === "number" && typeof frame.y === "number";
}

function readSlot(props: Record<string, unknown>, field: string): LegacyNode[] {
  const value = props[field];
  return Array.isArray(value)
    ? value.filter((item): item is LegacyNode => Boolean(item && typeof item === "object" && typeof (item as LegacyNode).type === "string"))
    : [];
}

/**
 * Migrate the current Puck-shaped document into Canvas Engine's canonical
 * tree. Schema/component props remain intact; child slot relationships and
 * stable IDs are promoted to CanvasNode relationships.
 */
export function legacyPageToCanvasDocument(
  data: LegacyPageData,
  options: { id: string; title?: string; width?: number; height?: number },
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

  const visit = (
    item: LegacyNode,
    parentId: string | null,
    slotName: string | undefined,
    path: string,
    inheritedFreeform: boolean,
  ): string => {
    const id = stableId(item, path, used);
    const props = structuredClone(item.props ?? {});
    if (
      item.type === "NavLink" &&
      (props.href === undefined || props.href === "#") &&
      typeof props.label === "string" &&
      /^https?:\/\//i.test(props.label)
    ) {
      props.href = props.label;
    }
    const frame = frameFromProps(props);
    const responsive = extractResponsiveOverrides(props);
    const layer = extractLayerMeta(props);
    const freeform = inheritedFreeform || Boolean(frame) || hasFrameCoordinate(props);
    const node = freeform
      ? createFreeformNode({
          id,
          type: item.type,
          name: layer.name,
          props,
          parentId,
          slotName,
          frame: frame ?? { x: 24, y: 24, width: 280, height: 120, rotation: 0, zIndex: 0 },
          responsive,
        })
      : createFlowNode({ id, type: item.type, name: layer.name, props, parentId, slotName });
    node.visible = layer.visible;
    node.locked = layer.locked;
    document.nodes[id] = node;
    if (parentId) document.nodes[parentId]!.childIds.push(id);
    else document.rootIds.push(id);

    const childIsFreeform = item.type === "FreeformFrame" || item.type === "GroupBlock";
    for (const slot of slotMap.get(item.type) ?? []) {
      for (const [index, child] of readSlot(props, slot.field).entries()) {
        visit(
          child,
          id,
          slot.field,
          `${path}.${slot.field}.${index}`,
          childIsFreeform,
        );
      }
    }
    return id;
  };

  for (const [index, item] of (data.content ?? []).entries()) {
    visit(item, null, undefined, String(index), false);
  }
  assertCanvasDocument(document);
  return document;
}
