# Canvas Engine V2 rollout

Canvas Engine V2 is enabled by default in the editor. The current production
editor still uses Puck as the document renderer, while V2 owns the interaction
contract around freeform frames, selection, snapping and transient history.

## Feature flag

Set `NEXT_PUBLIC_CANVAS_ENGINE_V2=false` and restart the web process to disable
the V2 transform/marquee overlays. Puck's legacy component overlay remains
available as the rollback path. Unset the variable (or set it to `true`) to
enable V2 again.

## Safe rollout checklist

1. Run Canvas Engine typecheck and unit tests.
2. Run web and registry typechecks and the web production build.
3. Verify a freeform shape can be inserted, moved, resized, rotated, multi-selected and cancelled.
4. Verify preview/autosave does not persist transient pointer frames.
5. Verify undo restores one committed interaction transaction.
6. If a runtime regression is found, set the flag to `false`, restart, preserve the document, and investigate from the saved Puck data.

## Verification commands

```text
pnpm --filter @builder/canvas-engine typecheck
pnpm --filter @builder/canvas-engine test
pnpm --filter @builder/registry typecheck
pnpm --filter @builder/web typecheck
pnpm --filter @builder/web build
```
