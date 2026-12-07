import assert from "node:assert/strict";
import test from "node:test";
import {
  applyCanvasOperation,
  CanvasOperationError,
  createEmptyCanvasDocument,
  createFlowNode,
  createFreeformNode,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  validateCanvasDocument,
} from "../src/index.ts";

function fixture() {
  const document = createEmptyCanvasDocument({
    id: "page-1",
    title: "Landing page",
  });
  const section = createFlowNode({
    id: "section",
    type: "Section",
    containerLayout: {
      display: "stack",
      gap: 16,
      padding: 24,
      align: "stretch",
      justify: "start",
    },
  });
  const heading = createFlowNode({
    id: "heading",
    type: "Heading",
    parentId: "section",
    props: { text: "Hello" },
  });
  const badge = createFreeformNode({
    id: "badge",
    type: "Shape",
    frame: {
      x: 12,
      y: 20,
      width: 120,
      height: 48,
      rotation: 0,
      zIndex: 1,
    },
  });
  document.rootIds.push(section.id, badge.id);
  document.nodes[section.id] = section;
  document.nodes[heading.id] = heading;
  document.nodes[badge.id] = badge;
  section.childIds.push(heading.id);
  return document;
}

test("validates a document with flow content and freeform overlays", () => {
  assert.deepEqual(validateCanvasDocument(fixture()), []);
});

test("inserts a node immutably and preserves stable ids", () => {
  const before = fixture();
  const after = applyCanvasOperation(before, {
    type: "node.insert",
    node: createFlowNode({ id: "paragraph", type: "Text" }),
    index: 1,
  });
  assert.deepEqual(before.rootIds, ["section", "badge"]);
  assert.deepEqual(after.rootIds, ["section", "paragraph", "badge"]);
  assert.equal(after.nodes.paragraph?.id, "paragraph");
});

test("moves nodes between parents and rejects moving a parent into its descendant", () => {
  const before = fixture();
  const moved = applyCanvasOperation(before, {
    type: "node.move",
    nodeId: "badge",
    parentId: "section",
    index: 0,
  });
  assert.deepEqual(moved.rootIds, ["section"]);
  assert.deepEqual(moved.nodes.section?.childIds, ["badge", "heading"]);
  assert.equal(moved.nodes.badge?.parentId, "section");
  assert.throws(
    () => applyCanvasOperation(moved, {
      type: "node.move",
      nodeId: "section",
      parentId: "heading",
      index: 0,
    }),
    CanvasOperationError
  );
});

test("resizes and rotates freeform nodes only", () => {
  const before = fixture();
  const resized = applyCanvasOperation(before, {
    type: "node.resize",
    nodeId: "badge",
    frame: { x: 40, width: 240 },
  });
  const rotated = applyCanvasOperation(resized, {
    type: "node.rotate",
    nodeId: "badge",
    rotation: 15,
  });
  assert.equal(before.nodes.badge?.layout.mode, "freeform");
  if (rotated.nodes.badge?.layout.mode === "freeform") {
    assert.equal(rotated.nodes.badge.layout.frame.x, 40);
    assert.equal(rotated.nodes.badge.layout.frame.width, 240);
    assert.equal(rotated.nodes.badge.layout.frame.rotation, 15);
  } else {
    assert.fail("expected freeform layout");
  }
  assert.throws(
    () => applyCanvasOperation(before, {
      type: "node.resize",
      nodeId: "heading",
      frame: { width: 300 },
    }),
    CanvasOperationError
  );
});

test("duplicates complete subtrees with fresh ids and deletes descendants", () => {
  const duplicated = applyCanvasOperation(fixture(), {
    type: "node.duplicate",
    nodeId: "section",
    idMap: { section: "section-copy", heading: "heading-copy" },
  });
  assert.deepEqual(duplicated.nodes["section-copy"]?.childIds, ["heading-copy"]);
  assert.equal(duplicated.nodes["heading-copy"]?.parentId, "section-copy");
  const deleted = applyCanvasOperation(duplicated, {
    type: "node.delete",
    nodeId: "section-copy",
  });
  assert.equal(deleted.nodes["section-copy"], undefined);
  assert.equal(deleted.nodes["heading-copy"], undefined);
});

test("detects malformed tree ownership and rejects invalid geometry", () => {
  const invalid = fixture();
  invalid.nodes.badge!.parentId = "missing";
  assert.ok(
    validateCanvasDocument(invalid).some((issue) => issue.includes("inconsistent parentId"))
  );
  assert.throws(
    () => applyCanvasOperation(fixture(), {
      type: "node.resize",
      nodeId: "badge",
      frame: { width: 0 },
    }),
    CanvasOperationError
  );
});

test("history supports bounded undo, redo and redo invalidation", () => {
  let history = createHistory({ value: 1 }, 2);
  history = pushHistory(history, { value: 2 });
  history = pushHistory(history, { value: 3 });
  assert.equal(undoHistory(history).present.value, 2);
  history = undoHistory(history);
  assert.equal(redoHistory(history).present.value, 3);
  history = undoHistory(history);
  history = pushHistory(history, { value: 4 });
  assert.deepEqual(history.future, []);
  assert.equal(history.past.length, 1);
});

test("validator reports malformed child collections without throwing", () => {
  const invalid = fixture();
  invalid.nodes.badge!.childIds = null as unknown as string[];
  const issues = validateCanvasDocument(invalid);
  assert.ok(issues.some((issue) => issue.includes("childIds must be an array")));
});

test("locked nodes can be unlocked explicitly and protect locked descendants from deletion", () => {
  const before = fixture();
  const locked = applyCanvasOperation(before, {
    type: "node.update",
    nodeId: "heading",
    patch: { locked: true },
  });
  assert.throws(
    () => applyCanvasOperation(locked, { type: "node.delete", nodeId: "section" }),
    CanvasOperationError
  );
  const unlocked = applyCanvasOperation(locked, {
    type: "node.update",
    nodeId: "heading",
    patch: { locked: false },
  });
  assert.equal(unlocked.nodes.heading?.locked, false);
  const deleted = applyCanvasOperation(unlocked, {
    type: "node.delete",
    nodeId: "section",
  });
  assert.equal(deleted.nodes.heading, undefined);
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  createEmptyCanvasDocument,
  createFreeformNode,
  EditorStore,
  InteractionController,
  screenToCanvas,
} from "../src/index.ts";

function documentFixture() {
  const document = createEmptyCanvasDocument({ id: "editor-page" });
  const shape = createFreeformNode({
    id: "shape",
    type: "Shape",
    frame: { x: 10, y: 20, width: 100, height: 80, rotation: 0, zIndex: 1 },
  });
  document.rootIds.push(shape.id);
  document.nodes[shape.id] = shape;
  return document;
}

test("EditorStore manages selection without mutating the document", () => {
  const store = new EditorStore(documentFixture());
  store.select("shape");
  assert.deepEqual(store.getSnapshot().selectedIds, ["shape"]);
  assert.equal(store.getSnapshot().primarySelectedId, "shape");
  store.clearSelection();
  assert.deepEqual(store.getSnapshot().selectedIds, []);
});

test("EditorStore commits operations and supports undo and redo", () => {
  const store = new EditorStore(documentFixture());
  store.apply({
    type: "node.resize",
    nodeId: "shape",
    frame: { x: 40 },
  });
  assert.equal(store.document.nodes.shape?.layout.mode, "freeform");
  if (store.document.nodes.shape?.layout.mode === "freeform") {
    assert.equal(store.document.nodes.shape.layout.frame.x, 40);
  }
  store.undo();
  const undone = store.document.nodes.shape;
  assert.equal(undone?.layout.mode, "freeform");
  if (undone?.layout.mode === "freeform") assert.equal(undone.layout.frame.x, 10);
  store.redo();
  const redone = store.document.nodes.shape;
  assert.equal(redone?.layout.mode, "freeform");
  if (redone?.layout.mode === "freeform") assert.equal(redone.layout.frame.x, 40);
});

test("batch operations are atomic when a later operation fails", () => {
  const store = new EditorStore(documentFixture());
  assert.throws(() => store.applyBatch([
    { type: "node.resize", nodeId: "shape", frame: { x: 99 } },
    { type: "node.delete", nodeId: "missing" },
  ]));
  const node = store.document.nodes.shape;
  assert.equal(node?.layout.mode, "freeform");
  if (node?.layout.mode === "freeform") assert.equal(node.layout.frame.x, 10);
});

test("screen coordinates convert through pan and zoom", () => {
  assert.deepEqual(
    screenToCanvas({ x: 250, y: 150 }, { zoom: 2, panX: 50, panY: 50 }),
    { x: 100, y: 50 },
  );
  assert.throws(() => screenToCanvas({ x: 0, y: 0 }, { zoom: 0, panX: 0, panY: 0 }));
});

test("drag previews movement and commits one undoable operation", () => {
  const store = new EditorStore(documentFixture());
  const controller = new InteractionController(store);
  const viewport = { zoom: 2, panX: 20, panY: 10 };
  controller.pointerDown("shape", { x: 40, y: 50 }, viewport);
  controller.pointerMove({ x: 80, y: 90 }, viewport);
  assert.equal(controller.isDragging, true);
  const previewNode = store.document.nodes.shape;
  assert.equal(previewNode?.layout.mode, "freeform");
  if (previewNode?.layout.mode === "freeform") {
    assert.equal(previewNode.layout.frame.x, 30);
    assert.equal(previewNode.layout.frame.y, 40);
  }
  controller.pointerUp();
  assert.equal(controller.isDragging, false);
  store.undo();
  const restored = store.document.nodes.shape;
  assert.equal(restored?.layout.mode, "freeform");
  if (restored?.layout.mode === "freeform") {
    assert.equal(restored.layout.frame.x, 10);
    assert.equal(restored.layout.frame.y, 20);
  }
});

test("cancelled drag discards preview without adding history", () => {
  const store = new EditorStore(documentFixture());
  const controller = new InteractionController(store);
  controller.pointerDown("shape", { x: 0, y: 0 }, { zoom: 1, panX: 0, panY: 0 });
  controller.pointerMove({ x: 25, y: 10 }, { zoom: 1, panX: 0, panY: 0 });
  controller.cancel();
  assert.equal(store.document.nodes.shape?.layout.mode, "freeform");
  const node = store.document.nodes.shape;
  if (node?.layout.mode === "freeform") assert.equal(node.layout.frame.x, 10);
  assert.equal(store.getSnapshot().canUndo, false);
});
