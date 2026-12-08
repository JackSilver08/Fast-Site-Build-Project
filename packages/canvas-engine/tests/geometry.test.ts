import assert from "node:assert/strict";
import test from "node:test";
import {
  boundsOfPoints,
  canvasToScreen,
  frameBounds,
  createEmptyCanvasDocument,
  createFreeformNode,
  marqueeSelection,
  resizeFrame,
  snapFrame,
  screenToCanvas,
  zoomAt,
} from "../src/index.ts";

const frame = { x: 100, y: 80, width: 200, height: 100, rotation: 0, zIndex: 1 };

test("resize keeps the opposite edge anchored for all eight handles", () => {
  assert.deepEqual(resizeFrame(frame, "e", { x: 40, y: 0 }), { ...frame, width: 240 });
  assert.deepEqual(resizeFrame(frame, "w", { x: 40, y: 0 }), { ...frame, x: 140, width: 160 });
  assert.deepEqual(resizeFrame(frame, "s", { x: 0, y: 30 }), { ...frame, height: 130 });
  assert.deepEqual(resizeFrame(frame, "n", { x: 0, y: 30 }), { ...frame, y: 110, height: 70 });
  assert.deepEqual(resizeFrame(frame, "se", { x: 40, y: 30 }), { ...frame, width: 240, height: 130 });
  assert.deepEqual(resizeFrame(frame, "nw", { x: 40, y: 30 }), { ...frame, x: 140, y: 110, width: 160, height: 70 });
});

test("rotated resize changes size without producing invalid geometry", () => {
  const resized = resizeFrame({ ...frame, rotation: 30 }, "se", { x: 32, y: 20 });
  assert.ok(resized.width > frame.width);
  assert.ok(resized.height > frame.height);
  assert.ok(Number.isFinite(resized.x) && Number.isFinite(resized.y));
  assert.equal(frameBounds(resized).width > 0, true);
});

test("viewport conversion is reversible and zoom stays under the cursor", () => {
  const viewport = { zoom: 2, panX: 50, panY: 30 };
  const canvas = screenToCanvas({ x: 250, y: 130 }, viewport);
  assert.deepEqual(canvasToScreen(canvas, viewport), { x: 250, y: 130 });
  const zoomed = zoomAt(viewport, 4, { x: 250, y: 130 });
  assert.deepEqual(canvasToScreen(canvas, zoomed), { x: 250, y: 130 });
});

test("boundsOfPoints returns a stable axis-aligned rectangle", () => {
  assert.deepEqual(boundsOfPoints([{ x: 8, y: 20 }, { x: -4, y: 5 }, { x: 12, y: 10 }]), {
    x: -4,
    y: 5,
    width: 16,
    height: 15,
  });
});

test("snapping returns adjusted frame and alignment guides", () => {
  const result = snapFrame({ ...frame, x: 104, y: 79 }, { x: [100], y: [80] }, 6);
  assert.equal(result.frame.x, 100);
  assert.equal(result.frame.y, 80);
  assert.deepEqual(result.guides.map((guide) => guide.axis), ["x", "y"]);
});

test("snapping can align an object's center, not only its top-left corner", () => {
  const result = snapFrame(frame, { x: [200], y: [] }, 1);
  assert.equal(result.frame.x, 100);
  assert.equal(result.guides[0]?.value, 200);
});

test("marquee selection returns visible freeform nodes and supports containment", () => {
  const document = createEmptyCanvasDocument({ id: "marquee" });
  const first = createFreeformNode({ id: "first", type: "Shape", frame: { x: 10, y: 10, width: 40, height: 30, rotation: 0, zIndex: 0 } });
  const second = createFreeformNode({ id: "second", type: "Shape", frame: { x: 100, y: 100, width: 40, height: 30, rotation: 0, zIndex: 1 } });
  const hidden = createFreeformNode({ id: "hidden", type: "Shape", frame: { x: 20, y: 20, width: 10, height: 10, rotation: 0, zIndex: 2 } });
  hidden.visible = false;
  document.rootIds.push(first.id, second.id, hidden.id);
  document.nodes[first.id] = first;
  document.nodes[second.id] = second;
  document.nodes[hidden.id] = hidden;
  assert.deepEqual(marqueeSelection(document, { x: 0, y: 0, width: 80, height: 80 }), ["first"]);
  assert.deepEqual(marqueeSelection(document, { x: 0, y: 0, width: 80, height: 80 }, { fullyContained: true }), ["first"]);
});
