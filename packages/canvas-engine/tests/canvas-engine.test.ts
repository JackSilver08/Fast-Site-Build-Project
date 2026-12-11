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

test("resizes the page height immutably", () => {
  const before = createEmptyCanvasDocument({ id: "page-height" });
  const after = applyCanvasOperation(before, { type: "page.resize", height: 1280 });
  assert.equal(before.page.height, 900);
  assert.equal(after.page.height, 1280);
  assert.throws(() => applyCanvasOperation(before, { type: "page.resize", height: 0 }));
});

test("resizes only the active responsive page height when a breakpoint is provided", () => {
  const before = createEmptyCanvasDocument({ id: "responsive-page-height" });
  const after = applyCanvasOperation(before, { type: "page.resize", height: 720, breakpoint: "mobile" });
  assert.equal(after.page.height, 900);
  assert.equal(after.page.responsiveHeights?.mobile, 720);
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

test("arranges freeform siblings while preserving the document tree", () => {
  const before = fixture();
  const moved = applyCanvasOperation(before, {
    type: "node.arrange",
    nodeId: "section",
    placement: "back",
  });
  assert.deepEqual(moved.rootIds, ["section", "badge"]);
  assert.equal(moved.nodes.badge?.layout.mode === "freeform" ? moved.nodes.badge.layout.frame.zIndex : -1, 1);
  const broughtForward = applyCanvasOperation(moved, {
    type: "node.arrange",
    nodeId: "section",
    placement: "front",
  });
  assert.deepEqual(broughtForward.rootIds, ["badge", "section"]);
  assert.equal(broughtForward.nodes.badge?.layout.mode === "freeform" ? broughtForward.nodes.badge.layout.frame.zIndex : -1, 1);
});

test("responsive overrides are immutable, undoable and locked-safe", () => {
  const before = fixture();
  const changed = applyCanvasOperation(before, {
    type: "node.set-responsive",
    nodeId: "badge",
    breakpoint: "mobile",
    patch: { width: 80, height: 40 },
  });
  assert.equal(changed.nodes.badge?.responsive?.mobile?.width, 80);
  assert.equal(before.nodes.badge?.responsive, undefined);
  const locked = applyCanvasOperation(before, { type: "node.update", nodeId: "badge", patch: { locked: true } });
  assert.throws(() => applyCanvasOperation(locked, {
    type: "node.set-responsive",
    nodeId: "badge",
    breakpoint: "mobile",
    patch: { width: 80 },
  }), CanvasOperationError);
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
