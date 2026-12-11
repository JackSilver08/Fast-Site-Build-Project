import type {
  CanvasDocument,
  CanvasNode,
  FreeformFrame,
  NodeId,
  NodeLayout,
} from "./model.ts";
import { assertCanvasDocument } from "./validation.ts";
import { clearResponsiveOverride, type Breakpoint, type ResponsiveFrameOverrides } from "./responsive.ts";

export class CanvasOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CanvasOperationError";
  }
}

export type CanvasOperation =
  | { type: "page.resize"; height: number; breakpoint?: Breakpoint }
  | { type: "node.insert"; node: CanvasNode; parentId?: NodeId | null; index?: number }
  | {
      type: "node.update";
      nodeId: NodeId;
      patch: {
        name?: string;
        props?: Record<string, unknown>;
        visible?: boolean;
        locked?: boolean;
      };
    }
  | { type: "node.move"; nodeId: NodeId; parentId?: NodeId | null; index: number }
  | {
      type: "node.resize";
      nodeId: NodeId;
      frame: Partial<Pick<FreeformFrame, "x" | "y" | "width" | "height">>;
    }
  | { type: "node.rotate"; nodeId: NodeId; rotation: number }
  | { type: "node.set-responsive"; nodeId: NodeId; breakpoint: Breakpoint; patch: ResponsiveFrameOverrides }
  | { type: "node.clear-responsive"; nodeId: NodeId; breakpoint: Breakpoint }
  | { type: "node.set-layout"; nodeId: NodeId; layout: NodeLayout }
  | { type: "node.delete"; nodeId: NodeId }
  | { type: "node.arrange"; nodeId: NodeId; placement: "front" | "back" | "forward" | "backward" }
  | { type: "node.duplicate"; nodeId: NodeId; idMap: Record<NodeId, NodeId>; index?: number };

function cloneDocument(document: CanvasDocument): CanvasDocument {
  return structuredClone(document);
}

function getChildren(document: CanvasDocument, parentId: NodeId | null): NodeId[] {
  if (parentId === null) return document.rootIds;
  const parent = document.nodes[parentId];
  if (!parent) throw new CanvasOperationError(`Parent node not found: ${parentId}`);
  return parent.childIds;
}

function getNode(document: CanvasDocument, nodeId: NodeId): CanvasNode {
  const node = document.nodes[nodeId];
  if (!node) throw new CanvasOperationError(`Node not found: ${nodeId}`);
  return node;
}

function getSubtreeIds(document: CanvasDocument, rootId: NodeId): NodeId[] {
  const result: NodeId[] = [];
  const visit = (id: NodeId): void => {
    const node = getNode(document, id);
    result.push(id);
    node.childIds.forEach(visit);
  };
  visit(rootId);
  return result;
}

function insertAt(list: NodeId[], id: NodeId, index?: number): void {
  const target = index ?? list.length;
  if (!Number.isInteger(target) || target < 0) {
    throw new CanvasOperationError("index must be a non-negative integer");
  }
  list.splice(Math.min(target, list.length), 0, id);
}

function applyOperation(
  document: CanvasDocument,
  operation: CanvasOperation
): CanvasDocument {
  const next = cloneDocument(document);

  switch (operation.type) {
    case "page.resize": {
      if (!Number.isFinite(operation.height) || operation.height <= 0) {
        throw new CanvasOperationError("Page height must be a finite positive number");
      }
      if (operation.breakpoint && operation.breakpoint !== "desktop") {
        next.page.responsiveHeights = {
          ...(next.page.responsiveHeights ?? {}),
          [operation.breakpoint]: operation.height,
        };
      } else {
        next.page.height = operation.height;
      }
      break;
    }
    case "node.insert": {
      const node = structuredClone(operation.node);
      if (!node.id || next.nodes[node.id]) {
        throw new CanvasOperationError(`Node id already exists or is empty: ${node.id}`);
      }
      if (!Array.isArray(node.childIds) || node.childIds.length > 0) {
        throw new CanvasOperationError("Insert accepts a single leaf node; insert its children separately");
      }
      const parentId = operation.parentId ?? null;
      if (parentId !== null && getNode(next, parentId).locked) {
        throw new CanvasOperationError("Cannot insert into a locked parent");
      }
      node.parentId = parentId;
      next.nodes[node.id] = node;
      insertAt(getChildren(next, parentId), node.id, operation.index);
      break;
    }
    case "node.update": {
      const node = getNode(next, operation.nodeId);
      const unlockingOnly = node.locked &&
        operation.patch.locked === false &&
        Object.keys(operation.patch).every((key) => key === "locked");
      if (node.locked && !unlockingOnly) {
        throw new CanvasOperationError("Cannot update a locked node; unlock it first");
      }
      if (operation.patch.name !== undefined) node.name = operation.patch.name;
      if (operation.patch.props !== undefined) {
        node.props = { ...node.props, ...structuredClone(operation.patch.props) };
      }
      if (operation.patch.visible !== undefined) node.visible = operation.patch.visible;
      if (operation.patch.locked !== undefined) node.locked = operation.patch.locked;
      break;
    }
    case "node.move": {
      const node = getNode(next, operation.nodeId);
      if (node.locked) throw new CanvasOperationError("Cannot move a locked node");
      if (node.parentId !== null && getNode(next, node.parentId).locked) {
        throw new CanvasOperationError("Cannot move a node out of a locked parent");
      }
      const parentId = operation.parentId ?? null;
      if (parentId !== null) {
        const parent = getNode(next, parentId);
        if (parent.locked) throw new CanvasOperationError("Cannot move into a locked parent");
        if (getSubtreeIds(next, node.id).includes(parentId)) {
          throw new CanvasOperationError("A node cannot be moved into itself or one of its descendants");
        }
      }
      const source = getChildren(next, node.parentId);
      const sourceIndex = source.indexOf(node.id);
      if (sourceIndex < 0) {
        throw new CanvasOperationError(`Node ${node.id} is missing from its parent collection`);
      }
      source.splice(sourceIndex, 1);
      const target = getChildren(next, parentId);
      insertAt(target, node.id, operation.index);
      node.parentId = parentId;
      break;
    }
    case "node.resize": {
      const node = getNode(next, operation.nodeId);
      if (node.locked) throw new CanvasOperationError("Cannot resize a locked node");
      if (node.layout.mode !== "freeform") {
        throw new CanvasOperationError("Only freeform nodes can be resized with a frame");
      }
      const frame = { ...node.layout.frame, ...operation.frame };
      if (
        ![frame.x, frame.y, frame.width, frame.height].every(Number.isFinite) ||
        frame.width <= 0 ||
        frame.height <= 0
      ) {
        throw new CanvasOperationError("Resize frame must contain finite coordinates and positive dimensions");
      }
      node.layout = { ...node.layout, frame };
      break;
    }
    case "node.rotate": {
      const node = getNode(next, operation.nodeId);
      if (node.locked) throw new CanvasOperationError("Cannot rotate a locked node");
      if (node.layout.mode !== "freeform") {
        throw new CanvasOperationError("Only freeform nodes can be rotated");
      }
      if (!Number.isFinite(operation.rotation)) {
        throw new CanvasOperationError("rotation must be finite");
      }
      node.layout.frame.rotation = operation.rotation;
      break;
    }
    case "node.set-responsive": {
      const node = getNode(next, operation.nodeId);
      if (node.locked) throw new CanvasOperationError("Cannot change a locked node's responsive override");
      if (node.layout.mode !== "freeform") throw new CanvasOperationError("Only freeform nodes support frame responsive overrides");
      for (const value of Object.values(operation.patch)) {
        if (value !== undefined && !Number.isFinite(value)) throw new CanvasOperationError("Responsive frame values must be finite");
      }
      if ((operation.patch.width !== undefined && operation.patch.width <= 0) ||
        (operation.patch.height !== undefined && operation.patch.height <= 0)) {
        throw new CanvasOperationError("Responsive frame dimensions must be positive");
      }
      node.responsive = {
        ...(node.responsive ?? {}),
        [operation.breakpoint]: {
          ...(node.responsive?.[operation.breakpoint] ?? {}),
          ...operation.patch,
        },
      };
      break;
    }
    case "node.clear-responsive": {
      const node = getNode(next, operation.nodeId);
      if (node.locked) throw new CanvasOperationError("Cannot change a locked node's responsive override");
      const updated = clearResponsiveOverride(node.responsive, operation.breakpoint);
      if (updated) node.responsive = updated;
      else delete node.responsive;
      break;
    }
    case "node.set-layout": {
      const node = getNode(next, operation.nodeId);
      if (node.locked) throw new CanvasOperationError("Cannot change layout of a locked node");
      node.layout = structuredClone(operation.layout);
      break;
    }
    case "node.delete": {
      const node = getNode(next, operation.nodeId);
      if (node.locked) throw new CanvasOperationError("Cannot delete a locked node");
      const subtreeIds = getSubtreeIds(next, node.id);
      if (subtreeIds.some((id) => getNode(next, id).locked)) {
        throw new CanvasOperationError("Cannot delete a subtree containing locked nodes");
      }
      const siblings = getChildren(next, node.parentId);
      const index = siblings.indexOf(node.id);
      if (index < 0) {
        throw new CanvasOperationError(`Node ${node.id} is missing from its parent collection`);
      }
      siblings.splice(index, 1);
      for (const id of subtreeIds) delete next.nodes[id];
      break;
    }
    case "node.arrange": {
      const node = getNode(next, operation.nodeId);
      if (node.locked) throw new CanvasOperationError("Cannot arrange a locked node");
      if (node.parentId !== null && getNode(next, node.parentId).locked) {
        throw new CanvasOperationError("Cannot arrange a node inside a locked parent");
      }
      const siblings = getChildren(next, node.parentId);
      const currentIndex = siblings.indexOf(node.id);
      if (currentIndex < 0) throw new CanvasOperationError(`Node ${node.id} is missing from its parent collection`);
      let targetIndex = currentIndex;
      if (operation.placement === "front") targetIndex = siblings.length - 1;
      if (operation.placement === "back") targetIndex = 0;
      if (operation.placement === "forward") targetIndex = Math.min(siblings.length - 1, currentIndex + 1);
      if (operation.placement === "backward") targetIndex = Math.max(0, currentIndex - 1);
      siblings.splice(currentIndex, 1);
      siblings.splice(targetIndex, 0, node.id);
      if (node.layout.mode === "freeform") {
        siblings.forEach((id, index) => {
          const sibling = getNode(next, id);
          if (sibling.layout.mode === "freeform") sibling.layout.frame.zIndex = index;
        });
      }
      break;
    }
    case "node.duplicate": {
      const original = getNode(next, operation.nodeId);
      if (original.locked) throw new CanvasOperationError("Cannot duplicate a locked node");
      const ids = getSubtreeIds(next, original.id);
      const mappedIds = new Set(Object.values(operation.idMap));
      if (mappedIds.size !== ids.length) {
        throw new CanvasOperationError("A unique new id is required for every node in the subtree");
      }
      for (const oldId of ids) {
        const newId = operation.idMap[oldId];
        if (!newId || next.nodes[newId]) {
          throw new CanvasOperationError(`A unique new id is required for ${oldId}`);
        }
      }
      const parentId = original.parentId;
      if (parentId !== null && getNode(next, parentId).locked) {
        throw new CanvasOperationError("Cannot duplicate into a locked parent");
      }
      const siblings = getChildren(next, parentId);
      const originalIndex = siblings.indexOf(original.id);
      const insertIndex = operation.index ?? originalIndex + 1;
      const cloneSubtree = (oldId: NodeId, newParentId: NodeId | null): void => {
        const source = getNode(next, oldId);
        const newId = operation.idMap[oldId]!;
        const clone: CanvasNode = {
          ...structuredClone(source),
          id: newId,
          parentId: newParentId,
          childIds: source.childIds.map((childId) => operation.idMap[childId]!),
        };
        next.nodes[newId] = clone;
        source.childIds.forEach((childId) => cloneSubtree(childId, newId));
      };
      cloneSubtree(original.id, parentId);
      insertAt(siblings, operation.idMap[original.id]!, insertIndex);
      break;
    }
  }

  assertCanvasDocument(next);
  return next;
}

export function applyCanvasOperation(
  document: CanvasDocument,
  operation: CanvasOperation
): CanvasDocument {
  assertCanvasDocument(document);
  return applyOperation(document, operation);
}
