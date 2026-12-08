import assert from "node:assert/strict";
import test from "node:test";
import {
  applyAiOperations,
  createEmptyCanvasDocument,
  createFreeformNode,
  validateAiOperations,
  type CanvasDocument,
} from "../src/index.ts";

function fixture(): CanvasDocument {
  const document = createEmptyCanvasDocument({ id: "ai", title: "AI" });
  const shape = createFreeformNode({
    id: "shape",
    type: "ShapeBlock",
    frame: { x: 10, y: 20, width: 100, height: 80, rotation: 0, zIndex: 0 },
  });
  document.nodes[shape.id] = shape;
  document.rootIds.push(shape.id);
  return document;
}

test("AI batches are validated atomically and can be applied through engine operations", () => {
  const document = fixture();
  const operations = [{ type: "node.resize", nodeId: "shape", frame: { x: 30, width: 140 } }] as const;
  assert.deepEqual(validateAiOperations(document, operations, { allowedNodeIds: new Set(["shape"]) }), {
    valid: true,
    index: null,
    error: null,
  });
  assert.equal(applyAiOperations(document, operations).nodes.shape?.layout.mode, "freeform");
  assert.equal((applyAiOperations(document, operations).nodes.shape?.layout as { frame: { x: number } }).frame.x, 30);
});

test("AI batches cannot touch nodes outside scope or partially commit after a bad operation", () => {
  const document = fixture();
  const operations = [
    { type: "node.resize", nodeId: "shape", frame: { x: 30 } },
    { type: "node.rotate", nodeId: "missing", rotation: 15 },
  ] as const;
  const validation = validateAiOperations(document, operations, { allowedNodeIds: new Set(["shape"]) });
  assert.equal(validation.valid, false);
  assert.equal(validation.index, 1);
  assert.equal(document.nodes.shape?.layout.mode, "freeform");
  assert.throws(() => applyAiOperations(document, operations, { allowedNodeIds: new Set(["shape"]) }));
});
