import type { FreeformFrame, NodeId } from "./model.ts";
import { EditorStore } from "./editor-store.ts";
import { resizeFrame, type ResizeHandle } from "./geometry.ts";
import { screenToCanvas, type CanvasViewport } from "./viewport.ts";

export interface CanvasPoint {
  x: number;
  y: number;
}

interface DragSession {
  nodeId: NodeId;
  pointerStart: CanvasPoint;
  frameStart: FreeformFrame;
  frameCurrent: FreeformFrame;
}

interface SelectionDragSession {
  nodeIds: NodeId[];
  pointerStart: CanvasPoint;
  framesStart: Record<NodeId, FreeformFrame>;
  framesCurrent: Record<NodeId, FreeformFrame>;
}

export { screenToCanvas } from "./viewport.ts";
export type { CanvasViewport } from "./viewport.ts";

/**
 * Pointer interaction coordinator. It owns transient drag state while
 * EditorStore owns the canonical document and committed history.
 */
export class InteractionController {
  private drag: DragSession | null = null;
  private readonly store: EditorStore;
  private selectionDrag: SelectionDragSession | null = null;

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
    }, { emit: false });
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

  resizeStart(nodeId: NodeId, handle: ResizeHandle, screenPoint: CanvasPoint, viewport: CanvasViewport): void {
    const node = this.store.document.nodes[nodeId];
    if (!node || node.locked || node.layout.mode !== "freeform") return;
    this.store.select(nodeId);
    const start = screenToCanvas(screenPoint, viewport);
    this.resize = { nodeId, handle, pointerStart: start, frameStart: structuredClone(node.layout.frame), frameCurrent: structuredClone(node.layout.frame) };
  }

  resizeMove(screenPoint: CanvasPoint, viewport: CanvasViewport): void {
    if (!this.resize) return;
    const point = screenToCanvas(screenPoint, viewport);
    const delta = { x: point.x - this.resize.pointerStart.x, y: point.y - this.resize.pointerStart.y };
    this.resize.frameCurrent = resizeFrame(this.resize.frameStart, this.resize.handle, delta);
    this.store.preview({ type: "node.resize", nodeId: this.resize.nodeId, frame: this.resize.frameCurrent }, { emit: false });
  }

  resizeUp(): void {
    if (!this.resize) return;
    const { nodeId, frameStart, frameCurrent } = this.resize;
    this.resize = null;
    if (JSON.stringify(frameStart) === JSON.stringify(frameCurrent)) this.store.cancelPreview();
    else this.store.commitPreview({ type: "node.resize", nodeId, frame: frameCurrent });
  }

  selectionMoveStart(nodeIds: NodeId[], screenPoint: CanvasPoint, viewport: CanvasViewport): void {
    const validIds = nodeIds.filter((id) => {
      const node = this.store.document.nodes[id];
      return Boolean(node && node.visible && !node.locked && node.layout.mode === "freeform");
    });
    if (validIds.length === 0) return;
    const framesStart = Object.fromEntries(validIds.map((id) => {
      const node = this.store.document.nodes[id]!;
      if (node.layout.mode !== "freeform") throw new Error("Selection contains a non-freeform node");
      return [id, structuredClone(node.layout.frame)];
    })) as Record<NodeId, FreeformFrame>;
    this.selectionDrag = {
      nodeIds: validIds,
      pointerStart: screenToCanvas(screenPoint, viewport),
      framesStart,
      framesCurrent: structuredClone(framesStart),
    };
  }

  selectionMove(screenPoint: CanvasPoint, viewport: CanvasViewport): void {
    if (!this.selectionDrag) return;
    const point = screenToCanvas(screenPoint, viewport);
    const dx = point.x - this.selectionDrag.pointerStart.x;
    const dy = point.y - this.selectionDrag.pointerStart.y;
    const operations = this.selectionDrag.nodeIds.map((nodeId) => {
      const start = this.selectionDrag!.framesStart[nodeId]!;
      const current = { ...start, x: start.x + dx, y: start.y + dy };
      this.selectionDrag!.framesCurrent[nodeId] = current;
      return { type: "node.resize" as const, nodeId, frame: { x: current.x, y: current.y } };
    });
    this.store.previewBatch(operations, { emit: false });
  }

  selectionMoveUp(): void {
    if (!this.selectionDrag) return;
    const operations = this.selectionDrag.nodeIds.map((nodeId) => {
      const frame = this.selectionDrag!.framesCurrent[nodeId]!;
      return { type: "node.resize" as const, nodeId, frame: { x: frame.x, y: frame.y } };
    });
    const changed = operations.some((operation) => {
      const start = this.selectionDrag!.framesStart[operation.nodeId]!;
      return operation.frame.x !== start.x || operation.frame.y !== start.y;
    });
    this.selectionDrag = null;
    if (changed) this.store.commitPreviewBatch(operations);
    else this.store.cancelPreview();
  }

  cancel(): void {
    this.drag = null;
    this.selectionDrag = null;
    this.resize = null;
    this.store.cancelPreview();
  }

  get isDragging(): boolean {
    return this.drag !== null;
  }

  get isResizing(): boolean {
    return this.resize !== null;
  }

  get isInteracting(): boolean {
    return this.isDragging || this.isResizing;
  }

  get activeNodeId(): NodeId | null {
    return this.drag?.nodeId ?? this.resize?.nodeId ?? this.selectionDrag?.nodeIds[0] ?? null;
  }

  get activeFrame(): FreeformFrame | null {
    return this.drag?.frameCurrent ?? this.resize?.frameCurrent ?? null;
  }

  private resize: { nodeId: NodeId; handle: ResizeHandle; pointerStart: CanvasPoint; frameStart: FreeformFrame; frameCurrent: FreeformFrame } | null = null;
}
