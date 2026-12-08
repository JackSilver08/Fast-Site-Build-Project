# Canvas Engine V2 rollout

**Current checkpoint: StudioCanvas Authority cutover PR #2 (08 Dec 2026)**

Edit mode has been moved to a host-owned React workspace on the feature branch. Puck Editor is no longer the intended interaction surface. Puck remains for registry/schema, React rendering, Preview, legacy data compatibility, and the existing export path.

## Current architecture boundary

- `StudioCanvasWorkspace` owns the active editing surface in the host DOM.
- `EditorStore` owns the canonical Canvas document, selection, and committed operation history.
- `data-canvas-id` is the DOM-to-node identity bridge used by host pointer targeting.
- Flow nodes, including Header/Footer, remain Flow layout objects but use the same host selection path as Freeform nodes.
- Nodes with legacy frame data are migrated to Freeform; catalog slots and original props are retained through the legacy adapter.
- Canvas changes are serialized back to the old document contract for current autosave, Preview, and export integration.

## Implemented in this checkpoint

- Dedicated host-owned Edit workspace, Layers panel, Inspector and selection outlines.
- Canvas Engine-backed selection, operation commits, Undo/Redo, lock/visibility and delete.
- Initial Freeform drag and discrete rotate action.
- Legacy-to-Canvas adapter with migration tests.
- CI: Canvas Engine typecheck/tests, Registry typecheck, Studio migration tests, Web typecheck.

## Still required before production rollout

- Eight-direction resize handles and continuous rotation handle.
- Multi-selection transforms, marquee selection and snap guide rendering.
- Viewport pan/zoom and Desktop/Tablet/Mobile edit artboards.
- Component-library insertion and drag-in, group/ungroup, robust Layer Panel reorder.
- Schema-driven inspector and inline text editing.
- Browser checks for saved legacy pages, nested Puck slots, FreeformFrame context, DOM identity mapping, autosave/reload, Preview and ZIP export.
- Production build and browser end-to-end test suite.

## Feature flag and rollback

This branch replaces the Edit surface through the Studio workspace. Do not roll back by reintroducing Puck overlays alongside Canvas interactions. If the new surface must be disabled, use a single feature-level switch to restore the prior editor as a whole; never allow both interaction authorities to be active simultaneously. The legacy data adapter and stored document format remain the rollback boundary.

## Verification commands

```bash
pnpm --filter @builder/canvas-engine typecheck
pnpm --filter @builder/canvas-engine test
pnpm --filter @builder/registry typecheck
pnpm --filter @builder/web test:studio-canvas
pnpm --filter @builder/web typecheck
pnpm --filter @builder/web build
```

CI run for the Studio Canvas branch currently verifies the first five commands. The production build and browser interaction checks remain outstanding.
