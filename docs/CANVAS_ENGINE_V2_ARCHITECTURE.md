# Canvas Engine V2: Object-first Website Editor

**Status:** Phase 1 implementation in PR #2; browser interaction verification still required  
**Date:** 2026-12-08  
**Decision:** Stop extending the current Puck editing interaction layer. Build a dedicated canvas engine while preserving the current component registry, renderer, export pipeline, and legacy document reader.

## 1. Why a new engine

The original editor used Puck as both the document model and the interactive editing surface. Custom pointer overlays, frame coordinates, freeform containers, and layer metadata were layered around Puck selection and drag behavior.

This created two competing interaction systems:
- Puck controlled component selection, drag/drop, zones, permissions, and component overlays.
- Custom overlays controlled freeform movement, resize, rotation, snapping, and selection affordances.

The initial V2 cutover moves editing to a host-owned React surface. Puck Editor overlays and iframe selection are no longer the editor interaction authority. Puck remains as the component renderer, preview renderer, and legacy document/export compatibility layer.

**V2 principle:** a design object has one selection model and one transform model. Its layout mode controls how its position is interpreted, not which interaction system owns it.

## 2. Product interaction model

The canvas is a website artboard, not an infinite whiteboard.

### 2.1 No mandatory Body container

A page does not require a user-facing Body or Body canvas frame. The page root owns the ordered content tree.

The page can contain:
- optional Header region;
- ordinary content sections in the root flow;
- optional Footer region;
- freeform overlays attached to a section or page root.

Removing the Body frame is a presentation and document-model migration. It must not delete children currently stored inside legacy FreeformFrame nodes.

### 2.2 Two layout modes

**Flow / Auto Layout**
- Default for headings, paragraphs, buttons, cards, forms, navigation, and content sections.
- Uses stack, row, column, grid, gap, padding, alignment, sizing rules, and responsive behavior.
- The parent grows with its content.
- Adding content pushes later siblings down naturally.
- Dragging a flow item reorders it or moves it to another compatible container. It does not silently assign arbitrary x/y coordinates.

**Freeform**
- Used for decoration, positioned images, shapes, badges, icons, overlays, and deliberate overlapping compositions.
- Coordinates are relative to a known page/section container.
- Supports x/y, width/height, rotation, z-order, grouping, and constraints.
- Dragging never changes a different object's layout tree.

Users can switch a suitable object between Flow and Freeform with a clear command. Converting to Freeform snapshots its current rendered bounds. Converting back inserts it into a chosen Auto Layout parent and removes absolute coordinates.

## 3. Target architecture

Separate the editor into five layers.

~~~text
BuilderWorkspace
  ├── StudioShell
  │   ├── TopToolbar
  │   ├── AssetAndElementLibrary
  │   ├── LayersPanel
  │   └── InspectorPanel
  ├── StudioCanvas
  │   ├── Viewport (pan / zoom / fit)
  │   ├── PageArtboard
  │   │   └── DocumentRenderer
  │   ├── SelectionLayer
  │   ├── TransformLayer
  │   ├── SnapGuides
  │   └── MarqueeSelection
  ├── EditorStore
  │   ├── document state
  │   ├── selection state
  │   ├── viewport state
  │   ├── transient gesture state
  │   └── undo / redo history
  └── DocumentAdapter
      ├── read legacy Puck Data
      ├── write V2 document
      └── export / preview compatibility
~~~

### Responsibility boundaries

| Layer | Owns | Must not own |
|---|---|---|
| Document model | Stable IDs, tree, layout, styles, assets | DOM nodes or pointer state |
| Editor store | Selection, history, active gesture, viewport | Rendered HTML |
| Canvas interaction | Hit-testing, drag, resize, rotate, marquee, snap | Persistent business data |
| Renderer | Convert document nodes to real website DOM | Selection and editor toolbar |
| Adapter | Legacy Puck migration and export compatibility | New editor gestures |

## 4. Technology choices

### 4.1 Keep Puck as compatibility and rendering, not the interaction authority

Keep and reuse:
- component catalog and Zod schemas in packages/registry;
- existing render functions where suitable;
- preview/export renderer where possible;
- current persistence endpoints and project/page model;
- legacy Puck data reader and migration path.

Do not use Puck selection, component overlay, drag permissions, or built-in component drawer as the source of truth for V2 editing.

The V2 canvas should render the canonical document into real DOM elements using the existing component registry or a V2 renderer. Preview and export must consume the same semantic document model so editing is not a separate mock-up.

### 4.2 Transform and selection primitives

Use a dedicated DOM-based interaction layer:
- react-moveable for draggable, resizable, scalable, rotatable, group transforms, snapping, and custom control affordances.
- react-selecto for marquee selection and multi-selection.
- A small in-house geometry module for page-coordinate conversion, constraints, selection bounds, alignment candidates, and document operations.

Moveable is a primitive, not the editor. It does not decide whether a website element belongs in a stack, grid, or freeform layer. The editor store and layout model own that semantic decision.

References:
- Moveable capabilities and React package: https://github.com/daybrush/moveable
- Moveable API: https://daybrush.com/moveable/release/latest/doc/
- Selecto selection behavior: https://daybrush.com/selecto/release/latest/doc/
- Puck editor scope and extensibility: https://puckeditor.com/docs/editor/overview

Before adding dependencies, confirm React 19 compatibility and update pnpm-lock.yaml using the repository package manager. Do not guess dependency versions in source files.

## 5. V2 document model

Use a stable node tree independent of the DOM.

~~~ts
type LayoutMode = "flow" | "freeform";
type NodeKind =
  | "section" | "stack" | "grid"
  | "text" | "image" | "button" | "icon"
  | "shape" | "video" | "form" | "group";

interface PageDocument {
  schemaVersion: 2;
  id: string;
  title: string;
  root: LayoutNode;
  theme: ThemeTokens;
  assets: AssetReference[];
}

interface LayoutNode {
  id: string;
  kind: NodeKind;
  name: string;
  parentId: string | null;
  children: LayoutNode[];
  layout: FlowLayout | FreeformLayout;
  style: Record<string, unknown>;
  content?: Record<string, unknown>;
  hidden?: boolean;
  locked?: boolean;
}
~~~

FlowLayout should describe display mode, direction, wrap, gap, padding, alignment, sizing rules (fixed / fill / hug), and responsive overrides.

FreeformLayout should describe x, y, width, height, rotation, transform origin, z-index, and optional anchor constraints. Freeform children must share a known coordinate parent.

Do not add separate x/y coordinates to every normal flow element. That recreates the old problem.

### Identity and hierarchy

- IDs are stable and never derived from array indexes.
- Parent/child structure is separate from z-order.
- Hidden and locked state are editor metadata, not destructive operations.
- Groups preserve child IDs and local transforms.
- Header and Footer are section roles, not mandatory outer wrapper components.
- The root main content flow replaces the old required Body frame.

## 6. Interaction contract

### Selection
- Click selects one node.
- Shift/Ctrl-click adds or removes nodes from selection.
- Dragging empty canvas creates a marquee.
- Escape clears selection.
- Layers and canvas selection are synchronized through one selected-ID set.
- Locked and hidden nodes cannot be transformed.

### Transform
- Eight resize handles for resizable objects.
- Rotation handle with angle snapping.
- Drag body to move freeform elements.
- For flow elements, drag reorders or reparents within valid layout containers.
- Shift preserves aspect ratio; Alt temporarily disables snapping; Ctrl/Cmd enables additive selection.
- Touch input uses the same gesture model.

### Snapping and guides
- Snap candidates: page edges/center, section edges/center, sibling edges/centers, and equal-spacing candidates.
- Guides are rendered in viewport space and remain crisp at every zoom.
- Snap tolerance is measured in screen pixels, then converted into page coordinates.
- Provide an explicit snap toggle and a temporary modifier-key bypass.
- Do not snap to hidden or locked objects.

### Viewport
- Page coordinates are independent of screen coordinates.
- Zoom and pan are stored separately from node positions.
- Pointer coordinates are converted through the inverse viewport transform.
- Selection handles remain a consistent screen-space size.
- Support fit-to-page, fit-to-selection, zoom controls, and space+drag pan.

### Gesture lifecycle and performance
1. Pointer down captures the initial geometry and document version.
2. Pointer move updates only transient gesture state and DOM preview on requestAnimationFrame.
3. Pointer up creates one immutable document operation and one undo entry.
4. Pointer cancel restores the initial state.
5. Autosave runs after a completed operation, not on every pointer move.

Never persist hundreds of intermediate drag events. Never allow temporary DOM inline styles to become canonical document state.

## 7. Document operations and history

Create a typed operation layer:
- insertNode
- updateNode
- moveNode
- resizeNode
- rotateNode
- reorderNode
- groupNodes
- ungroupNode
- duplicateNodes
- removeNodes
- setNodeVisibility
- setNodeLock
- setLayoutMode
- updateTheme

Each operation validates node existence, parent compatibility, tree-cycle prevention, dimension limits, freeform coordinate parent, and lock state.

A gesture that changes a node produces one undo/redo transaction. Undo/redo restores both document structure and transforms.

## 8. Shape and icon library

Shapes should be first-class objects, not a single generic block with a tiny enum.

Initial shape set:
- rectangle;
- rounded rectangle;
- circle and ellipse;
- triangle;
- line;
- arrow;
- star;
- polygon;
- speech bubble;
- freeform SVG path.

Every shape supports fill, stroke, stroke width, opacity, radius where applicable, rotation, resize, lock, hide, duplicate, grouping, and z-order.

Icons:
- searchable icon catalog;
- category and keyword labels;
- color and size controls;
- SVG output with stable viewBox;
- icon is a vector object, not a text glyph.

Add shapes by dragging from the library onto the page or clicking to insert at the viewport center. Newly inserted objects become selected and immediately editable.

## 9. No mandatory Body region

New page structure:

~~~text
Page
├── Header (optional section role)
├── Main content flow
│   ├── Section
│   ├── Section
│   └── Section
├── Freeform overlays (attached to page or a section)
└── Footer (optional section role)
~~~

The main content flow is not a visible Body block. It is the page root flow children. Sections expand naturally with content. A user adds a section, changes its layout, and continues building without manually stretching a Body frame.

## 10. Migration strategy

Do not delete or rewrite existing Puck data in place.

1. Add a versioned V2 document schema and a pure migration adapter.
2. Read old documents as they are today.
3. Convert legacy HeaderNavbar and Footer to section roles.
4. Convert ordinary root components to flow children in their existing order.
5. Convert legacy FreeformFrame children into a V2 freeform group while preserving IDs, positions, sizes, rotations, visibility, lock state, styles, and z-order.
6. Preserve unknown component props in a compatibility payload. Never silently drop unsupported fields.
7. Round-trip the migrated document through the existing preview/export adapter.
8. Enable V2 per project behind a feature flag.
9. Keep the legacy editor read-only fallback until migration tests and export parity pass.
10. Only remove legacy Body UI after migration and rollback behavior are verified.

## 11. Delivery phases

### Phase 0: Safety and baseline
- Save sample documents covering Header/Footer, nested slots, freeform groups, images, responsive styles, interactions, and forms.
- Add golden fixtures for preview and export.
- Record current build, typecheck, and test results.

### Phase 1: Canvas foundation
- V2 schema, adapter, editor store, immutable operations, undo/redo.
- Artboard, pan/zoom, hit testing, single selection, multi-selection.
- DOM renderer using registry components.
- Moveable + Selecto integration behind a feature flag.

### Phase 2: Reliable object manipulation
- Drag, eight-point resize, rotate, aspect lock.
- Smart guides and snapping.
- Layer synchronization, lock/hide, duplicate/delete, z-order.
- Gesture cancellation and one-step history transactions.

### Phase 3: Layout system
- Root content flow without Body wrapper.
- Section, Stack, Row, Grid, Auto Layout.
- Flow reorder/reparent behavior.
- Freeform overlays attached to page/section.
- Flow ↔ Freeform conversion.

### Phase 4: Creative tools
- Full shape and icon library.
- Group/ungroup.
- Align/distribute.
- Image crop, masking, SVG path.
- Keyboard shortcuts and contextual toolbar.

### Phase 5: Preview/export parity and rollout
- Responsive overrides.
- Preview and static export generated from V2 document.
- Accessibility and reduced-motion behavior in editor controls.
- Migration coverage and per-project feature rollout.

## 12. Acceptance tests

### Manipulation
- Drag a freeform shape at zoom 50%, 100%, 150%, and 200%; committed page coordinates match the visual pointer destination.
- Resize with all eight handles; opposite edge remains fixed for edge handles and opposite corner remains anchored for corner handles.
- Rotation works at non-100% zoom and after panning.
- Snap guides align to page center, sibling center, and edges within screen-space tolerance.
- Multi-select drag preserves relative positions.
- Cancelled pointer gesture restores original state.
- A drag creates exactly one undo step.

### Auto Layout
- Add a heading above a paragraph; paragraph and later sections move down automatically.
- Increase text length; parent section expands without overlap.
- Reorder flow siblings; document order and preview order match.
- Resize viewport; flow elements reflow without losing freeform overlays.
- Flow → Freeform → Flow preserves content and does not create duplicate nodes.

### Shape / Layers
- Every shape preset inserts a real node with its own ID and correct geometry.
- Newly inserted object is selected.
- Layer selection and canvas selection stay synchronized.
- Hide/lock/group/ungroup/z-order changes persist after reload.

### Data safety
- V1 Puck documents still load.
- V2 migration preserves node IDs, text, styles, images, links, interactions, and nested children.
- Preview and export parity tests pass for migrated fixtures.
- Unknown legacy props are preserved.
- Rollback to legacy reader does not mutate original data.

## 13. StudioCanvas authority boundary

The editor interaction surface is a React tree owned by the Web application, not the Puck Editor iframe.

```text
BuilderWorkspace
├── Header / page controls / view switcher
├── StudioCanvasWorkspace
│   ├── Artboard rendered in host DOM
│   ├── CanvasDocument + EditorStore
│   ├── DOM identity: data-canvas-id
│   ├── Selection layer
│   ├── Pointer Interaction Controller
│   ├── Layers panel
│   └── Inspector
└── Puck Preview / existing Code Preview / Export actions

Puck responsibilities
├── Component registry and schemas
├── React renderer (host DOM and preview)
├── Existing HTML/CSS export compatibility
└── Legacy Puck document reader/writer adapter
```

### 13.1 Single authority rules

- Canvas Engine owns selected IDs, document mutations, operation history, lock/visibility state, and canonical Flow/Freeform layout.
- Host DOM elements expose stable `data-canvas-id` and `data-canvas-type` identity. Pointer targeting must resolve IDs through those attributes, never through Puck's internal selector helpers.
- Puck Editor overlays, Puck selection APIs, and iframe pointer events are not used by StudioCanvasWorkspace.
- Flow nodes such as Header, navigation, sections, and Footer are selected through the same host-level identity path as Freeform nodes. Their layout semantics remain Flow; selecting them must not require an absolute frame.
- PuckRender remains a renderer, not an interaction store. Its rendered markup is decorated with the canonical Canvas identity and geometry metadata by the host adapter.
- Legacy persistence is a boundary adapter only. Convert CanvasDocument to the existing Puck-shaped document when calling existing autosave/preview/export endpoints. Never read back selection or live geometry from Puck.
- AI operations, pointer gestures, inspector changes, layer actions, and future insertion tools must dispatch Canvas Operations through EditorStore.

### 13.2 Current implementation checkpoint

Implemented in the Studio Canvas authority PR:
- A standalone `StudioCanvasWorkspace` host surface mounted for Edit mode.
- Puck Editor is removed from the Edit surface; PuckRender is retained for Preview and host-side component rendering.
- EditorStore owns document, selection, undo/redo, and mutation state for the active page.
- Host-level pointer selection targets `data-canvas-id`. Initial freeform drag, rotate action, layer panel, inspector, visibility/lock, and delete handling are wired to Canvas Engine.
- A catalog-slot adapter converts legacy Puck page data to a CanvasDocument while preserving component props. Header/Footer and normal section trees remain Flow. Nodes with legacy frames become Freeform.
- Canvas changes are serialized back through the legacy adapter so existing autosave and downstream export contracts can be retained without a database migration.

Not yet complete or verified:
- Dedicated eight-handle resize and rotation handles, marquee selection, snapping guides, viewport pan/zoom, and responsive artboard switching are not yet fully wired into this first Studio surface.
- Component library drag-in and rich insertion UX need to be migrated to Canvas operations.
- Full browser verification is still required for nested slots, FreeformFrame contexts, IDs in PuckRender markup, editing existing saved pages, autosave, preview, ZIP export, and mobile/tablet layouts.
- Build and browser interaction checks are required before calling the editor cutover production-ready.

## 14. Engineering rules

- No new interaction handlers inside every component. One canvas interaction controller owns gestures.
- No direct mutation of document objects.
- No use of array index as an object ID.
- No arbitrary absolute positioning for flow content.
- No destructive migration.
- A feature is not complete because its control is visible. It requires end-to-end behavior and an automated test.
- Do not call the Studio Canvas cutover production-ready until typecheck, build, unit tests, and browser interaction tests pass.
