import type { CanvasDocument, NodeId } from "./model.ts";
import { boundsOfPoints, frameBounds, frameCorners, pointInFrame, type Rect } from "./geometry.ts";

export function selectionBounds(document: CanvasDocument, ids: NodeId[]): Rect {
  const points = ids.flatMap((id) => {
    const node = document.nodes[id];
    return node?.layout.mode === "freeform" ? frameCorners(node.layout.frame) : [];
  });
  return boundsOfPoints(points);
}

export function orderedSelection(document: CanvasDocument, ids: NodeId[]): NodeId[] {
  const selected = new Set(ids);
  return document.rootIds.filter((id) => selected.has(id));
}

export function hitTestFreeform(document: CanvasDocument, point: { x: number; y: number }): NodeId | null {
  const visit = (ids: NodeId[]): NodeId | null => {
    for (const id of [...ids].reverse()) {
      const node = document.nodes[id];
      const childHit = node ? visit(node.childIds) : null;
      if (childHit) return childHit;
      if (node?.visible && node.layout.mode === "freeform" && pointInFrame(point, node.layout.frame)) return id;
    }
    return null;
  };
  return visit(document.rootIds);
}

function intersects(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.width && a.x + a.width >= b.x &&
    a.y <= b.y + b.height && a.y + a.height >= b.y;
}

/** Return visible freeform nodes touched by a marquee rectangle in paint order. */
export function marqueeSelection(
  document: CanvasDocument,
  marquee: Rect,
  options: { fullyContained?: boolean } = {},
): NodeId[] {
  const result: NodeId[] = [];
  const visit = (ids: NodeId[]) => {
    for (const id of ids) {
      const node = document.nodes[id];
      if (!node || !node.visible) continue;
      if (node.layout.mode === "freeform") {
        const bounds = frameBounds(node.layout.frame);
        const contained = bounds.x >= marquee.x && bounds.y >= marquee.y &&
          bounds.x + bounds.width <= marquee.x + marquee.width &&
          bounds.y + bounds.height <= marquee.y + marquee.height;
        if (options.fullyContained ? contained : intersects(bounds, marquee)) result.push(id);
      }
      visit(node.childIds);
    }
  };
  visit(document.rootIds);
  return result;
}
