import type { ResponsiveOverrides } from "./responsive.ts";

export const CANVAS_SCHEMA_VERSION = 2 as const;

export type NodeId = string;
export type FlowDisplay = "stack" | "row" | "grid";

export interface FlowContainerLayout {
  display: FlowDisplay;
  gap: number;
  padding: number;
  align: "start" | "center" | "end" | "stretch";
  justify: "start" | "center" | "end" | "between";
  columns?: number;
}

export interface FlowNodeLayout {
  mode: "flow";
  grow?: number;
  shrink?: number;
  basis?: number | string;
  alignSelf?: "auto" | "start" | "center" | "end" | "stretch";
}

export interface FreeformFrame {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
}

export interface FreeformNodeLayout {
  mode: "freeform";
  frame: FreeformFrame;
}

export type NodeLayout = FlowNodeLayout | FreeformNodeLayout;

export interface CanvasNode {
  id: NodeId;
  type: string;
  name?: string;
  props: Record<string, unknown>;
  parentId: NodeId | null;
  slotName?: string;
  childIds: NodeId[];
  layout: NodeLayout;
  responsive?: ResponsiveOverrides;
  containerLayout?: FlowContainerLayout;
  visible: boolean;
  locked: boolean;
}

export interface CanvasPage {
  width: number;
  height: number;
  responsiveHeights?: Partial<Record<"tablet" | "mobile", number>>;
  background: string;
  contentLayout: FlowContainerLayout;
}

export interface CanvasDocument {
  schemaVersion: typeof CANVAS_SCHEMA_VERSION;
  id: string;
  title: string;
  page: CanvasPage;
  rootIds: NodeId[];
  nodes: Record<NodeId, CanvasNode>;
}

export interface CreateCanvasDocumentOptions {
  id: string;
  title?: string;
  width?: number;
  height?: number;
  responsiveHeights?: Partial<Record<"tablet" | "mobile", number>>;
  background?: string;
}

export function createEmptyCanvasDocument(
  options: CreateCanvasDocumentOptions
): CanvasDocument {
  return {
    schemaVersion: CANVAS_SCHEMA_VERSION,
    id: options.id,
    title: options.title ?? "Untitled page",
    page: {
      width: options.width ?? 1440,
      height: options.height ?? 900,
      ...(options.responsiveHeights ? { responsiveHeights: options.responsiveHeights } : {}),
      background: options.background ?? "#ffffff",
      contentLayout: {
        display: "stack",
        gap: 24,
        padding: 48,
        align: "stretch",
        justify: "start",
      },
    },
    rootIds: [],
    nodes: {},
  };
}

export function createFlowNode(input: {
  id: string;
  type: string;
  name?: string;
  props?: Record<string, unknown>;
  parentId?: NodeId | null;
  slotName?: string;
  containerLayout?: FlowContainerLayout;
}): CanvasNode {
  return {
    id: input.id,
    type: input.type,
    ...(input.name ? { name: input.name } : {}),
    props: input.props ? structuredClone(input.props) : {},
    parentId: input.parentId ?? null,
    ...(input.slotName ? { slotName: input.slotName } : {}),
    childIds: [],
    layout: {
      mode: "flow",
      grow: 0,
      shrink: 1,
      basis: "auto",
      alignSelf: "auto",
    },
    ...(input.containerLayout
      ? { containerLayout: structuredClone(input.containerLayout) }
      : {}),
    visible: true,
    locked: false,
  };
}

export function createFreeformNode(input: {
  id: string;
  type: string;
  name?: string;
  props?: Record<string, unknown>;
  parentId?: NodeId | null;
  slotName?: string;
  frame: FreeformFrame;
  responsive?: ResponsiveOverrides;
}): CanvasNode {
  return {
    id: input.id,
    type: input.type,
    ...(input.name ? { name: input.name } : {}),
    props: input.props ? structuredClone(input.props) : {},
    parentId: input.parentId ?? null,
    ...(input.slotName ? { slotName: input.slotName } : {}),
    childIds: [],
    layout: {
      mode: "freeform",
      frame: structuredClone(input.frame),
    },
    ...(input.responsive ? { responsive: structuredClone(input.responsive) } : {}),
    visible: true,
    locked: false,
  };
}
