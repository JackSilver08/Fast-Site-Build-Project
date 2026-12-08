import type { CanvasDocument, CanvasNode, NodeId } from "./model.ts";
import { resolveResponsiveFrame, type Breakpoint } from "./responsive.ts";

export interface CanvasRenderPlanNode {
  id: NodeId;
  type: string;
  props: Record<string, unknown>;
  visible: boolean;
  locked: boolean;
  layout: CanvasNode["layout"];
  children: CanvasRenderPlanNode[];
}

export interface CanvasRenderPlan {
  page: CanvasDocument["page"];
  children: CanvasRenderPlanNode[];
}

function buildNode(document: CanvasDocument, id: NodeId, breakpoint: Breakpoint): CanvasRenderPlanNode | null {
  const node = document.nodes[id];
  if (!node) return null;
  const layout = node.layout.mode === "freeform"
    ? { ...node.layout, frame: resolveResponsiveFrame(node.layout.frame, breakpoint, node.responsive) }
    : node.layout;
  return {
    id: node.id,
    type: node.type,
    props: structuredClone(node.props),
    visible: node.visible,
    locked: node.locked,
    layout,
    children: node.childIds.map((childId) => buildNode(document, childId, breakpoint)).filter((child): child is CanvasRenderPlanNode => Boolean(child)),
  };
}

export function createCanvasRenderPlan(document: CanvasDocument, breakpoint: Breakpoint = "desktop"): CanvasRenderPlan {
  const children = document.rootIds
    .map((id) => buildNode(document, id, breakpoint))
    .filter((node): node is CanvasRenderPlanNode => Boolean(node));
  children.sort((a, b) => {
    const az = a.layout.mode === "freeform" ? a.layout.frame.zIndex : 0;
    const bz = b.layout.mode === "freeform" ? b.layout.frame.zIndex : 0;
    return az - bz;
  });
  return { page: structuredClone(document.page), children };
}
