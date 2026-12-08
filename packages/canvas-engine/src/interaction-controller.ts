import type { FreeformFrame, NodeId } from "./model.ts";
import { EditorStore } from "./editor-store.ts";

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface CanvasViewport {
  zoom: number;
  panX: number;
  panY: number;
}

interface DragSession {
  nodeId: NodeId;
  pointerStart: CanvasPoint;
  frameStart: FreeformFrame;
  frameCurrent: FreeformFrame;
}

export function screenToCanvas(point: CanvasPoint, viewport: CanvasViewport): CanvasPoint {
  if (!Number.isFinite(viewport.zoom) || viewport.zoom <= 0) {
    throw new RangeError("Viewport zoom must be a positive finite number");
  }
  return {
    x: (point.x - viewport.panX) / viewport.zoom,
    y: (point.y - viewport.panY) / viewport.zoom,
  };
}

/**
 * Pointer interaction coordinator. It owns transient drag state while
 * EditorStore owns the canonical document and committed history.
 */
export class InteractionController {
  private drag: DragSession | null = null;
  private readonly store: EditorStore;

  constructor(store: EditorStore) {
    this.store = store;
  }

  pointerDown(
    nodeId: NodeId,
    screenPoint: CanvasPoint,
    viewport: CanvasViewport,
    options: { additive?: boolean } = {}
  ): void {
    const node = this.store.document.nodes[nodeId];
    if (!node || !node.visible || node.locked) return;
    this.store.select(nodeId, options);
    if (node.layout.mode !== "freeform") {
      this.drag = null;
      return;
    }
    const point = screenToCanvas(screenPoint, viewport);
    this.drag = {
      nodeId,
      pointerStart: point,
      frameStart: structuredClone(node.layout.frame),
      frameCurrent: structuredClone(node.layout.frame),
    };
  }

  pointerMove(screenPoint: CanvasPoint, viewport: CanvasViewport): void {
    if (!this.drag) return;
    const point = screenToCanvas(screenPoint, viewport);
    const dx = point.x - this.drag.pointerStart.x;
    const dy = point.y - this.drag.pointerStart.y;
    this.drag.frameCurrent = {
      ...this.drag.frameStart,
      x: this.drag.frameStart.x + dx,
      y: this.drag.frameStart.y + dy,
    };
    this.store.preview({
      type: "node.resize",
      nodeId: this.drag.nodeId,
      frame: {
        x: this.drag.frameCurrent.x,
        y: this.drag.frameCurrent.y,
      },
    });
  }

  pointerUp(): void {
    if (!this.drag) return;
    const { nodeId, frameStart, frameCurrent } = this.drag;
    this.drag = null;
    if (frameStart.x === frameCurrent.x && frameStart.y === frameCurrent.y) {
      this.store.cancelPreview();
      return;
    }
    this.store.commitPreview({
      type: "node.resize",
      nodeId,
      frame: { x: frameCurrent.x, y: frameCurrent.y },
    });
  }

  cancel(): void {
    this.drag = null;
    this.store.cancelPreview();
  }

  get isDragging(): boolean {
    return this.drag !== null;
  }
}
