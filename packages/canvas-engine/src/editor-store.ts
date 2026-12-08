import type { CanvasDocument, NodeId } from "./model.ts";
import { applyCanvasOperation, type CanvasOperation } from "./operations.ts";
import {
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryState,
} from "./history.ts";
import { assertCanvasDocument } from "./validation.ts";
import { applyAiOperations, type AiOperationPolicy } from "./ai-operations.ts";

export interface EditorSnapshot {
  document: CanvasDocument;
  selectedIds: NodeId[];
  primarySelectedId: NodeId | null;
  canUndo: boolean;
  canRedo: boolean;
}

export type EditorListener = (snapshot: EditorSnapshot) => void;

/**
 * Framework-agnostic editor state. The document is the source of truth;
 * selection and history are editor state and never leak into exported documents.
 */
export class EditorStore {
  private history: HistoryState<CanvasDocument>;
  private selectedIds = new Set<NodeId>();
  private primarySelectedId: NodeId | null = null;
  private previewDocument: CanvasDocument | null = null;
  private listeners = new Set<EditorListener>();

  constructor(initialDocument: CanvasDocument, historyLimit = 100) {
    assertCanvasDocument(initialDocument);
    this.history = createHistory(structuredClone(initialDocument), historyLimit);
  }

  get document(): CanvasDocument {
    return this.previewDocument ?? this.history.present;
  }

  getSnapshot(): EditorSnapshot {
    return {
      document: this.document,
      selectedIds: [...this.selectedIds],
      primarySelectedId: this.primarySelectedId,
      canUndo: this.history.past.length > 0,
      canRedo: this.history.future.length > 0,
    };
  }

  subscribe(listener: EditorListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) listener(snapshot);
  }

  select(nodeId: NodeId | null, options: { additive?: boolean } = {}): void {
    if (nodeId !== null && !this.document.nodes[nodeId]) {
      throw new Error(`Cannot select missing node: ${nodeId}`);
    }
    if (!options.additive) this.selectedIds.clear();
    if (nodeId !== null) {
      if (options.additive && this.selectedIds.has(nodeId)) {
        this.selectedIds.delete(nodeId);
      } else {
        this.selectedIds.add(nodeId);
      }
    }
    this.primarySelectedId = nodeId !== null && this.selectedIds.has(nodeId)
      ? nodeId
      : [...this.selectedIds].at(-1) ?? null;
    this.emit();
  }

  clearSelection(): void {
    this.selectedIds.clear();
    this.primarySelectedId = null;
    this.emit();
  }

  apply(operation: CanvasOperation): void {
    if (this.previewDocument) this.cancelPreview();
    const next = applyCanvasOperation(this.history.present, operation);
    this.history = pushHistory(this.history, next);
    this.reconcileSelection(next);
    this.emit();
  }

  applyBatch(operations: CanvasOperation[]): void {
    if (operations.length === 0) return;
    if (this.previewDocument) this.cancelPreview();
    // Build against a local candidate so a failed operation cannot partially commit.
    let next = this.history.present;
    for (const operation of operations) next = applyCanvasOperation(next, operation);
    this.history = pushHistory(this.history, next);
    this.reconcileSelection(next);
    this.emit();
  }

  preview(operation: CanvasOperation, options: { emit?: boolean } = {}): void {
    this.previewDocument = applyCanvasOperation(this.history.present, operation);
    if (options.emit !== false) this.emit();
  }

  previewBatch(operations: CanvasOperation[], options: { emit?: boolean } = {}): void {
    let next = this.history.present;
    for (const operation of operations) next = applyCanvasOperation(next, operation);
    this.previewDocument = next;
    if (options.emit !== false) this.emit();
  }

  cancelPreview(): void {
    if (!this.previewDocument) return;
    this.previewDocument = null;
    this.emit();
  }

  commitPreview(operation: CanvasOperation): void {
    this.previewDocument = null;
    const next = applyCanvasOperation(this.history.present, operation);
    this.history = pushHistory(this.history, next);
    this.reconcileSelection(next);
    this.emit();
  }

  commitPreviewBatch(operations: CanvasOperation[]): void {
    if (operations.length === 0) {
      this.cancelPreview();
      return;
    }
    this.previewDocument = null;
    let next = this.history.present;
    for (const operation of operations) next = applyCanvasOperation(next, operation);
    this.history = pushHistory(this.history, next);
    this.reconcileSelection(next);
    this.emit();
  }

  /** AI uses the same transient/committed lifecycle, with an explicit scope policy. */
  previewAiOperations(operations: readonly CanvasOperation[], policy: AiOperationPolicy = {}): void {
    this.previewDocument = applyAiOperations(this.history.present, operations, policy);
    this.emit();
  }

  commitAiOperations(operations: readonly CanvasOperation[], policy: AiOperationPolicy = {}): void {
    // A preview already contains the complete candidate document. Committing
    // must promote that snapshot once; replaying operations would duplicate
    // inserts and make non-idempotent AI tasks fail on approval.
    const next = this.previewDocument ?? applyAiOperations(this.history.present, operations, policy);
    this.previewDocument = null;
    this.history = pushHistory(this.history, next);
    this.reconcileSelection(next);
    this.emit();
  }

  undo(): void {
    this.previewDocument = null;
    this.history = undoHistory(this.history);
    this.reconcileSelection(this.history.present);
    this.emit();
  }

  redo(): void {
    this.previewDocument = null;
    this.history = redoHistory(this.history);
    this.reconcileSelection(this.history.present);
    this.emit();
  }

  private reconcileSelection(document: CanvasDocument): void {
    for (const id of this.selectedIds) {
      if (!document.nodes[id]) this.selectedIds.delete(id);
    }
    if (this.primarySelectedId && !this.selectedIds.has(this.primarySelectedId)) {
      this.primarySelectedId = [...this.selectedIds].at(-1) ?? null;
    }
  }
}
