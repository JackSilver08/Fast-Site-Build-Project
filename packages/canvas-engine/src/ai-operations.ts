import type { CanvasDocument, NodeId } from "./model.ts";
import { applyCanvasOperation, CanvasOperationError, type CanvasOperation } from "./operations.ts";

export interface AiOperationPolicy {
  /** Restrict an AI task to the nodes it was explicitly scoped to. */
  allowedNodeIds?: ReadonlySet<NodeId>;
  maxOperations?: number;
}

export interface AiOperationValidation {
  valid: boolean;
  index: number | null;
  error: string | null;
}

function operationNodeIds(operation: CanvasOperation): NodeId[] {
  if (operation.type === "page.resize") return [];
  if (operation.type === "node.insert") {
    return [operation.node.id, ...(operation.parentId ? [operation.parentId] : [])];
  }
  if (operation.type === "node.duplicate") {
    return [operation.nodeId, ...Object.keys(operation.idMap)];
  }
  return [operation.nodeId];
}

function assertPolicy(operation: CanvasOperation, policy: AiOperationPolicy): void {
  if (!policy.allowedNodeIds) return;
  const allowed = policy.allowedNodeIds;
  for (const id of operationNodeIds(operation)) {
    if (!allowed.has(id)) throw new CanvasOperationError(`AI operation is outside the permitted node scope: ${id}`);
  }
}

/**
 * Validate the complete AI batch against a local document without mutating it.
 * Each operation is checked against the result of the previous operation so
 * inserts and moves can be composed, while the caller still receives an
 * all-or-nothing result before touching persistence or editor state.
 */
export function validateAiOperations(
  document: CanvasDocument,
  operations: readonly CanvasOperation[],
  policy: AiOperationPolicy = {},
): AiOperationValidation {
  if (policy.maxOperations !== undefined && operations.length > policy.maxOperations) {
    return { valid: false, index: null, error: `AI operation limit exceeded: ${policy.maxOperations}` };
  }
  let candidate = document;
  for (const [index, operation] of operations.entries()) {
    try {
      assertPolicy(operation, policy);
      candidate = applyCanvasOperation(candidate, operation);
    } catch (error) {
      return {
        valid: false,
        index,
        error: error instanceof Error ? error.message : "Invalid AI operation",
      };
    }
  }
  return { valid: true, index: null, error: null };
}

/** Apply only a batch that has passed the same policy and engine validation. */
export function applyAiOperations(
  document: CanvasDocument,
  operations: readonly CanvasOperation[],
  policy: AiOperationPolicy = {},
): CanvasDocument {
  const validation = validateAiOperations(document, operations, policy);
  if (!validation.valid) {
    throw new CanvasOperationError(validation.error ?? "Invalid AI operation batch");
  }
  let next = document;
  for (const operation of operations) next = applyCanvasOperation(next, operation);
  return next;
}
