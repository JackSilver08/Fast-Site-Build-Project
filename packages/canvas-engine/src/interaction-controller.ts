import type { FreeformFrame, NodeId } from "./model.ts";
import { EditorStore } from "./editor-store.ts";
import type { CanvasOperation } from "./operations.ts";
import { frameBounds, frameCenter, resizeFrame, type ResizeHandle } from "./geometry.ts";
import { resolveResponsiveFrame, type Breakpoint } from "./responsive.ts";
import { screenToCanvas, type CanvasViewport } from "./viewport.ts";

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface InteractionConstraints {
  breakpoint?: Breakpoint;
  initialFrame?: FreeformFrame;
  minX?: number;
  maxX?: number;
  minY?: number;
  maxY?: number;
}

interface DragSession {
  nodeId: NodeId;
  breakpoint: Breakpoint;
  constraints: InteractionConstraints;
  pointerStart: CanvasPoint;
  frameStart: FreeformFrame;
  frameCurrent: FreeformFrame;
}

interface SelectionDragSession {
  nodeIds: NodeId[];
  breakpoint: Breakpoint;
  pointerStart: CanvasPoint;
  framesStart: Record<NodeId, FreeformFrame>;
  framesCurrent: Record<NodeId, FreeformFrame>;
}

interface RotateSession {
  nodeId: NodeId;
  breakpoint: Breakpoint;
  constraints: InteractionConstraints;
  center: CanvasPoint;
  pointerStartAngle: number;
  frameStart: FreeformFrame;
  frameCurrent: FreeformFrame;
}

interface ResizeSession {
  nodeId: NodeId;
  breakpoint: Breakpoint;
  constraints: InteractionConstraints;
  handle: ResizeHandle;
  pointerStart: CanvasPoint;
  frameStart: FreeformFrame;
  frameCurrent: FreeformFrame;
}

function clampFramePosition(frame: FreeformFrame, constraints: InteractionConstraints): FreeformFrame {
  let x = frame.x;
  let y = frame.y;
  const bounds = frameBounds(frame);
  if (typeof constraints.maxX === "number" && Number.isFinite(constraints.maxX)) {
    const overflowRight = bounds.x + bounds.width - constraints.maxX;
    if (overflowRight > 0) x -= overflowRight;
  }
  if (typeof constraints.minX === "number" && Number.isFinite(constraints.minX)) {
    const shiftedBounds = frameBounds({ ...frame, x, y });
    if (shiftedBounds.x < constraints.minX) x += constraints.minX - shiftedBounds.x;
  }
  if (typeof constraints.maxY === "number" && Number.isFinite(constraints.maxY)) {
    const overflowBottom = bounds.y + bounds.height - constraints.maxY;
    if (overflowBottom > 0) y -= overflowBottom;
  }
  if (typeof constraints.minY === "number" && Number.isFinite(constraints.minY)) {
    const shiftedBounds = frameBounds({ ...frame, x, y });
    if (shiftedBounds.y < constraints.minY) y += constraints.minY - shiftedBounds.y;
  }
  return { ...frame, x, y };
}

function clampResizedFrame(frame: FreeformFrame, handle: ResizeHandle, constraints: InteractionConstraints): FreeformFrame {
  let next = { ...frame };
  if (next.rotation === 0) {
    if (typeof constraints.minY === "number" && Number.isFinite(constraints.minY) && next.y < constraints.minY) {
      if (handle.includes("n")) {
        const bottom = next.y + next.height;
        next.y = Math.min(bottom - 16, constraints.minY);
        next.height = Math.max(16, bottom - next.y);
      } else {
        next.y = constraints.minY;
      }
    }
    if (typeof constraints.maxY === "number" && Number.isFinite(constraints.maxY) && next.y + next.height > constraints.maxY) {
      if (handle.includes("s")) {
        next.height = Math.max(16, constraints.maxY - next.y);
      } else {
        next.y = Math.max(constraints.minY ?? -Infinity, constraints.maxY - next.height);
      }
    }
    if (typeof constraints.minX === "number" && Number.isFinite(constraints.minX) && next.x < constraints.minX) {
      if (handle.includes("w")) {
        const right = next.x + next.width;
        next.x = Math.min(right - 16, constraints.minX);
        next.width = Math.max(16, right - next.x);
      } else {
        next.x = constraints.minX;
      }
    }
    if (typeof constraints.maxX === "number" && Number.isFinite(constraints.maxX) && next.x + next.width > constraints.maxX) {
      if (handle.includes("e")) {
        next.width = Math.max(16, constraints.maxX - next.x);
      } else {
        next.x = Math.max(constraints.minX ?? -Infinity, constraints.maxX - next.width);
      }
    }
    return next;
  }
  return clampFramePosition(next, constraints);
}

function buildFrameOperation(nodeId: NodeId, breakpoint: Breakpoint, frame: FreeformFrame): CanvasOperation {
  if (breakpoint !== "desktop") {
    return {
      type: "node.set-responsive",
      nodeId,
      breakpoint,
      patch: {
        x: frame.x,
        y: frame.y,
        width: frame.width,
        height: frame.height,
        rotation: frame.rotation,
      },
    };
  }
  return {
    type: "node.resize",
    nodeId,
    frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
  };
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
  private rotate: RotateSession | null = null;
  private resize: ResizeSession | null = null;

  constructor(store: EditorStore) {
    this.store = store;
  }

  pointerDown(
    nodeId: NodeId,
    screenPoint: CanvasPoint,
    viewport: CanvasViewport,
    options: { additive?: boolean } & InteractionConstraints = {}
  ): void {
    const node = this.store.document.nodes[nodeId];
    if (!node || !node.visible || node.locked) return;
    this.store.select(nodeId, { additive: options.additive });
    if (node.layout.mode !== "freeform") {
      this.drag = null;
      return;
    }
    const breakpoint = options.breakpoint ?? "desktop";
    const startFrame = structuredClone(
      options.initialFrame ?? resolveResponsiveFrame(node.layout.frame, breakpoint, node.responsive)
    );
    const point = screenToCanvas(screenPoint, viewport);
    this.drag = {
      nodeId,
      breakpoint,
      constraints: options,
      pointerStart: point,
      frameStart: startFrame,
      frameCurrent: structuredClone(startFrame),
    };
  }

  pointerMove(screenPoint: CanvasPoint, viewport: CanvasViewport): void {
    if (!this.drag) return;
    const point = screenToCanvas(screenPoint, viewport);
    const dx = point.x - this.drag.pointerStart.x;
    const dy = point.y - this.drag.pointerStart.y;
    const raw: FreeformFrame = {
      ...this.drag.frameStart,
      x: this.drag.frameStart.x + dx,
      y: this.drag.frameStart.y + dy,
    };
    this.drag.frameCurrent = clampFramePosition(raw, this.drag.constraints);
    const op = this.drag.breakpoint === "desktop"
      ? {
          type: "node.resize" as const,
          nodeId: this.drag.nodeId,
          frame: {
            x: this.drag.frameCurrent.x,
            y: this.drag.frameCurrent.y,
          },
        }
      : buildFrameOperation(this.drag.nodeId, this.drag.breakpoint, this.drag.frameCurrent);
    this.store.preview(op, { emit: false });
  }

  pointerUp(): void {
    if (!this.drag) return;
    const { nodeId, breakpoint, frameStart, frameCurrent } = this.drag;
    this.drag = null;
    if (frameStart.x === frameCurrent.x && frameStart.y === frameCurrent.y) {
      this.store.cancelPreview();
      return;
    }
    const op = breakpoint === "desktop"
      ? {
          type: "node.resize" as const,
          nodeId,
          frame: { x: frameCurrent.x, y: frameCurrent.y },
        }
      : buildFrameOperation(nodeId, breakpoint, frameCurrent);
    this.store.commitPreview(op);
  }

  resizeStart(
    nodeId: NodeId,
    handle: ResizeHandle,
    screenPoint: CanvasPoint,
    viewport: CanvasViewport,
    options: InteractionConstraints = {},
  ): void {
    const node = this.store.document.nodes[nodeId];
    if (!node || node.locked || node.layout.mode !== "freeform") return;
    this.store.select(nodeId);
    const breakpoint = options.breakpoint ?? "desktop";
    const startFrame = structuredClone(
      options.initialFrame ?? resolveResponsiveFrame(node.layout.frame, breakpoint, node.responsive)
    );
    const start = screenToCanvas(screenPoint, viewport);
    this.resize = {
      nodeId,
      breakpoint,
      constraints: options,
      handle,
      pointerStart: start,
      frameStart: startFrame,
      frameCurrent: structuredClone(startFrame),
    };
  }

  resizeMove(screenPoint: CanvasPoint, viewport: CanvasViewport): void {
    if (!this.resize) return;
    const point = screenToCanvas(screenPoint, viewport);
    const delta = { x: point.x - this.resize.pointerStart.x, y: point.y - this.resize.pointerStart.y };
    const resized = resizeFrame(this.resize.frameStart, this.resize.handle, delta);
    this.resize.frameCurrent = clampResizedFrame(resized, this.resize.handle, this.resize.constraints);
    this.store.preview(
      buildFrameOperation(this.resize.nodeId, this.resize.breakpoint, this.resize.frameCurrent),
      { emit: false },
    );
  }

  resizeUp(): void {
    if (!this.resize) return;
    const { nodeId, breakpoint, frameStart, frameCurrent } = this.resize;
    this.resize = null;
    if (JSON.stringify(frameStart) === JSON.stringify(frameCurrent)) this.store.cancelPreview();
    else this.store.commitPreview(buildFrameOperation(nodeId, breakpoint, frameCurrent));
  }

  rotateStart(
    nodeId: NodeId,
    screenPoint: CanvasPoint,
    viewport: CanvasViewport,
    options: InteractionConstraints = {},
  ): void {
    const node = this.store.document.nodes[nodeId];
    if (!node || node.locked || node.layout.mode !== "freeform") return;
    const breakpoint = options.breakpoint ?? "desktop";
    const frame = structuredClone(
      options.initialFrame ?? resolveResponsiveFrame(node.layout.frame, breakpoint, node.responsive)
    );
    const center = frameCenter(frame);
    const point = screenToCanvas(screenPoint, viewport);
    this.rotate = {
      nodeId,
      breakpoint,
      constraints: options,
      center,
      pointerStartAngle: Math.atan2(point.y - center.y, point.x - center.x) * 180 / Math.PI,
      frameStart: frame,
      frameCurrent: frame,
    };
    this.store.select(nodeId);
  }

  rotateMove(screenPoint: CanvasPoint, viewport: CanvasViewport, snap = false): void {
    if (!this.rotate) return;
    const point = screenToCanvas(screenPoint, viewport);
    const angle = Math.atan2(point.y - this.rotate.center.y, point.x - this.rotate.center.x) * 180 / Math.PI;
    let delta = angle - this.rotate.pointerStartAngle;
    while (delta > 180) delta -= 360;
    while (delta < -180) delta += 360;
    let rotation = this.rotate.frameStart.rotation + delta;
    if (snap) rotation = Math.round(rotation / 15) * 15;
    this.rotate.frameCurrent = { ...this.rotate.frameStart, rotation };
    const op: CanvasOperation = this.rotate.breakpoint === "desktop"
      ? { type: "node.rotate", nodeId: this.rotate.nodeId, rotation }
      : buildFrameOperation(this.rotate.nodeId, this.rotate.breakpoint, this.rotate.frameCurrent);
    this.store.preview(op, { emit: false });
  }

  rotateUp(): void {
    if (!this.rotate) return;
    const { nodeId, breakpoint, frameStart, frameCurrent } = this.rotate;
    this.rotate = null;
    if (frameStart.rotation === frameCurrent.rotation) this.store.cancelPreview();
    else if (breakpoint === "desktop") this.store.commitPreview({ type: "node.rotate", nodeId, rotation: frameCurrent.rotation });
    else this.store.commitPreview(buildFrameOperation(nodeId, breakpoint, frameCurrent));
  }

  selectionMoveStart(
    nodeIds: NodeId[],
    screenPoint: CanvasPoint,
    viewport: CanvasViewport,
    options: { breakpoint?: Breakpoint; frames?: Record<NodeId, FreeformFrame> } = {},
  ): void {
    const validIds = nodeIds.filter((id) => {
      const node = this.store.document.nodes[id];
      return Boolean(node && node.visible && !node.locked && node.layout.mode === "freeform");
    });
    if (validIds.length === 0) return;
    const framesStart = Object.fromEntries(validIds.map((id) => {
      const node = this.store.document.nodes[id]!;
      if (node.layout.mode !== "freeform") throw new Error("Selection contains a non-freeform node");
      return [id, structuredClone(options.frames?.[id] ?? node.layout.frame)];
    })) as Record<NodeId, FreeformFrame>;
    this.selectionDrag = {
      nodeIds: validIds,
      breakpoint: options.breakpoint ?? "desktop",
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
      return this.selectionDrag!.breakpoint === "desktop"
        ? { type: "node.resize" as const, nodeId, frame: { x: current.x, y: current.y } }
        : buildFrameOperation(nodeId, this.selectionDrag!.breakpoint, current);
    });
    this.store.previewBatch(operations, { emit: false });
  }

  selectionMoveUp(): void {
    if (!this.selectionDrag) return;
    const operations = this.selectionDrag.nodeIds.map((nodeId) => {
      const frame = this.selectionDrag!.framesCurrent[nodeId]!;
      return this.selectionDrag!.breakpoint === "desktop"
        ? { type: "node.resize" as const, nodeId, frame: { x: frame.x, y: frame.y } }
        : buildFrameOperation(nodeId, this.selectionDrag!.breakpoint, frame);
    });
    const changed = this.selectionDrag.nodeIds.some((nodeId) => {
      const start = this.selectionDrag!.framesStart[nodeId]!;
      const current = this.selectionDrag!.framesCurrent[nodeId]!;
      return current.x !== start.x || current.y !== start.y;
    });
    this.selectionDrag = null;
    if (changed) this.store.commitPreviewBatch(operations);
    else this.store.cancelPreview();
  }

  cancel(): void {
    this.drag = null;
    this.selectionDrag = null;
    this.resize = null;
    this.rotate = null;
    this.store.cancelPreview();
  }

  get isDragging(): boolean {
    return this.drag !== null;
  }

  get isResizing(): boolean {
    return this.resize !== null;
  }

  get isRotating(): boolean {
    return this.rotate !== null;
  }

  get isInteracting(): boolean {
    return this.isDragging || this.isResizing || this.isRotating || this.selectionDrag !== null;
  }

  get activeNodeId(): NodeId | null {
    return this.drag?.nodeId ?? this.resize?.nodeId ?? this.rotate?.nodeId ?? this.selectionDrag?.nodeIds[0] ?? null;
  }

  get activeFrame(): FreeformFrame | null {
    return this.drag?.frameCurrent ?? this.resize?.frameCurrent ?? this.rotate?.frameCurrent ?? null;
  }

  get activeSelectionFrames(): Record<NodeId, FreeformFrame> | null {
    return this.selectionDrag?.framesCurrent ?? null;
  }
}
