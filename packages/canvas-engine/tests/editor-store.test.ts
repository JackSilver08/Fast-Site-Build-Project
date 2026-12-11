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

test("resize previews through the store and commits one undoable operation", () => {
  const store = new EditorStore(documentFixture());
  const controller = new InteractionController(store);
  const viewport = { zoom: 1, panX: 0, panY: 0 };
  controller.resizeStart("shape", "se", { x: 110, y: 100 }, viewport);
  controller.resizeMove({ x: 140, y: 120 }, viewport);
  const preview = store.document.nodes.shape;
  assert.equal(preview?.layout.mode, "freeform");
  if (preview?.layout.mode === "freeform") {
    assert.equal(preview.layout.frame.width, 130);
    assert.equal(preview.layout.frame.height, 100);
  }
  controller.resizeUp();
  store.undo();
  const restored = store.document.nodes.shape;
  assert.equal(restored?.layout.mode, "freeform");
  if (restored?.layout.mode === "freeform") {
    assert.equal(restored.layout.frame.width, 100);
    assert.equal(restored.layout.frame.height, 80);
  }
});

test("previewBatch is transient and commitPreviewBatch creates one history entry", () => {
  const store = new EditorStore(documentFixture());
  store.previewBatch([
    { type: "node.resize", nodeId: "shape", frame: { x: 20 } },
    { type: "node.resize", nodeId: "shape", frame: { width: 140 } },
  ]);
  assert.equal(store.getSnapshot().canUndo, false);
  store.commitPreviewBatch([
    { type: "node.resize", nodeId: "shape", frame: { x: 20 } },
    { type: "node.resize", nodeId: "shape", frame: { width: 140 } },
  ]);
  assert.equal(store.getSnapshot().canUndo, true);
  store.undo();
  const restored = store.document.nodes.shape;
  assert.equal(restored?.layout.mode, "freeform");
  if (restored?.layout.mode === "freeform") {
    assert.equal(restored.layout.frame.x, 10);
    assert.equal(restored.layout.frame.width, 100);
  }
});

test("multi-selection move previews atomically and commits one history entry", () => {
  const store = new EditorStore(documentFixture());
  const second = createFreeformNode({
    id: "shape-2",
    type: "Shape",
    frame: { x: 200, y: 220, width: 60, height: 50, rotation: 0, zIndex: 2 },
  });
  store.apply({ type: "node.insert", node: second });
  const controller = new InteractionController(store);
  const viewport = { zoom: 1, panX: 0, panY: 0 };
  controller.selectionMoveStart(["shape", "shape-2"], { x: 0, y: 0 }, viewport);
  controller.selectionMove({ x: 30, y: 40 }, viewport);
  controller.selectionMoveUp();
  assert.equal(store.document.nodes.shape?.layout.mode, "freeform");
  assert.equal(store.document.nodes["shape-2"]?.layout.mode, "freeform");
  const first = store.document.nodes.shape;
  const secondMoved = store.document.nodes["shape-2"];
  if (first?.layout.mode === "freeform" && secondMoved?.layout.mode === "freeform") {
    assert.equal(first.layout.frame.x, 40);
    assert.equal(secondMoved.layout.frame.x, 230);
  }
  store.undo();
  const restored = store.document.nodes["shape-2"];
  assert.equal(restored?.layout.mode, "freeform");
  if (restored?.layout.mode === "freeform") assert.equal(restored.layout.frame.x, 200);
});

test("multi-selection move writes responsive frames for the active breakpoint", () => {
  const store = new EditorStore(documentFixture());
  const second = createFreeformNode({
    id: "shape-2",
    type: "Shape",
    frame: { x: 200, y: 220, width: 60, height: 50, rotation: 0, zIndex: 2 },
  });
  store.apply({ type: "node.insert", node: second });
  const controller = new InteractionController(store);
  const viewport = { zoom: 1, panX: 0, panY: 0 };
  controller.selectionMoveStart(["shape", "shape-2"], { x: 0, y: 0 }, viewport, {
    breakpoint: "mobile",
    frames: {
      shape: { x: 20, y: 40, width: 100, height: 80, rotation: 0, zIndex: 1 },
      "shape-2": { x: 140, y: 40, width: 60, height: 50, rotation: 0, zIndex: 2 },
    },
  });
  controller.selectionMove({ x: 15, y: 25 }, viewport);
  controller.selectionMoveUp();
  assert.equal(store.document.nodes.shape?.responsive?.mobile?.x, 35);
  assert.equal(store.document.nodes["shape-2"]?.responsive?.mobile?.y, 65);
  assert.equal(store.document.nodes.shape?.layout.mode, "freeform");
  if (store.document.nodes.shape?.layout.mode === "freeform") assert.equal(store.document.nodes.shape.layout.frame.x, 10);
});

test("AI preview and commit use the same transient history lifecycle", () => {
  const store = new EditorStore(documentFixture());
  store.previewAiOperations(
    [{ type: "node.resize", nodeId: "shape", frame: { x: 88 } }],
    { allowedNodeIds: new Set(["shape"]) },
  );
  assert.equal(store.document.nodes.shape?.layout.mode, "freeform");
  assert.equal((store.document.nodes.shape?.layout as { frame: { x: number } }).frame.x, 88);
  assert.equal(store.getSnapshot().canUndo, false);
  store.commitAiOperations(
    [{ type: "node.resize", nodeId: "shape", frame: { x: 88 } }],
    { allowedNodeIds: new Set(["shape"]) },
  );
  assert.equal(store.getSnapshot().canUndo, true);
  store.undo();
  assert.equal((store.document.nodes.shape?.layout as { frame: { x: number } }).frame.x, 10);
});

test("AI commit promotes an insert preview instead of replaying it", () => {
  const store = new EditorStore(documentFixture());
  const inserted = createFreeformNode({
    id: "ai-shape",
    type: "Shape",
    frame: { x: 120, y: 80, width: 40, height: 40, rotation: 0, zIndex: 2 },
  });
  const operation = { type: "node.insert", node: inserted } as const;
  store.previewAiOperations([operation], { allowedNodeIds: new Set(["ai-shape"]) });
  assert.ok(store.document.nodes["ai-shape"]);
  store.commitAiOperations([operation], { allowedNodeIds: new Set(["ai-shape"]) });
  assert.ok(store.document.nodes["ai-shape"]);
  assert.equal(store.getSnapshot().canUndo, true);
  store.undo();
  assert.equal(store.document.nodes["ai-shape"], undefined);
});

test("breakpoint drag and resize clamp within Body bounds and write responsive overrides", () => {
  const store = new EditorStore(documentFixture());
  const controller = new InteractionController(store);
  const viewport = { zoom: 1, panX: 0, panY: 0 };

  controller.pointerDown("shape", { x: 20, y: 100 }, viewport, {
    breakpoint: "mobile",
    initialFrame: { x: 16, y: 90, width: 100, height: 80, rotation: 0, zIndex: 1 },
    minX: 0,
    maxX: 390,
    minY: 76,
    maxY: 400,
  });
  // Attempt to drag above Mobile Header (minY=76)
  controller.pointerMove({ x: 40, y: 10 }, viewport);
  controller.pointerUp();

  const node = store.document.nodes.shape!;
  assert.equal(node.layout.mode, "freeform");
  if (node.layout.mode === "freeform") {
    // Desktop base frame stays untouched
    assert.equal(node.layout.frame.x, 10);
    assert.equal(node.layout.frame.y, 20);
  }
  assert.equal(node.responsive?.mobile?.y, 76);

  // Attempt to resize past Body bottom (maxY=400)
  controller.resizeStart("shape", "s", { x: 50, y: 156 }, viewport, {
    breakpoint: "mobile",
    initialFrame: { x: 36, y: 76, width: 100, height: 80, rotation: 0, zIndex: 1 },
    minX: 0,
    maxX: 390,
    minY: 76,
    maxY: 400,
  });
  controller.resizeMove({ x: 50, y: 600 }, viewport);
  controller.resizeUp();

  assert.equal(store.document.nodes.shape?.responsive?.mobile?.height, 324);
  store.apply({ type: "node.clear-responsive", nodeId: "shape", breakpoint: "mobile" });
  assert.equal(store.document.nodes.shape?.responsive?.mobile, undefined);
});
