# Canvas Engine

Framework-agnostic document model and editing operations for Canvas V2.

## Layout model

- **Flow nodes** participate in their parent's normal document flow. Their order is represented by the parent's `childIds` array.
- **Freeform nodes** carry an explicit frame (`x`, `y`, `width`, `height`, `rotation`, `zIndex`) for decorative and overlapping objects.
- A page may contain both kinds of nodes. It does not require a synthetic `Body` node.

## Editing contract

All mutations go through `applyCanvasOperation()`. It returns a new document, validates the resulting tree, and leaves the input document unchanged. The history module stores immutable snapshots and supports bounded undo/redo.

The package intentionally has no React, Puck, DOM, or browser dependencies. UI adapters and rendering stay in `apps/web` and `packages/registry`.