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
