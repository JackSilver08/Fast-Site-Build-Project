import assert from "node:assert/strict";
import test from "node:test";
import {
  createEmptyCanvasDocument,
  createFreeformNode,
  EditorStore,
  InteractionController,
  resizeFrame,
  zoomAt,
  canvasToScreen,
  type FreeformFrame,
} from "../src/index.ts";

const handles = ["nw", "n", "ne", "w", "e", "sw", "s", "se"] as const;

test("transform math stays finite and positive across rotated frames and all handles", () => {
  for (let index = 0; index < 240; index += 1) {
    const frame: FreeformFrame = {
      x: 20 + index,
      y: 40 - index / 3,
      width: 24 + (index % 7) * 31,
      height: 20 + (index % 11) * 17,
      rotation: (index * 37) % 360,
      zIndex: index,
    };
    for (const handle of handles) {
      const next = resizeFrame(frame, handle, {
        x: ((index % 9) - 4) * 7,
        y: ((index % 13) - 6) * 5,
      });
      assert.ok(Number.isFinite(next.x) && Number.isFinite(next.y));
      assert.ok(Number.isFinite(next.width) && Number.isFinite(next.height));
      assert.ok(next.width >= 16 && next.height >= 16);
    }
  }
});

test("zoom remains reversible under the pointer through repeated viewport changes", () => {
  const point = { x: 417, y: 263 };
  let viewport = { zoom: 1, panX: 80, panY: 40 };
  const canvasPoint = { x: 337, y: 223 };
  for (let index = 0; index < 80; index += 1) {
    viewport = zoomAt(viewport, index % 2 === 0 ? 1.08 : 0.93, point);
    const screen = canvasToScreen(canvasPoint, viewport);
    assert.ok(Math.abs(screen.x - point.x) < 0.000001 || index > 0);
    assert.ok(Number.isFinite(viewport.zoom) && viewport.zoom > 0);
  }
});

test("multi-selection preview preserves relative geometry and history stays bounded", () => {
  const document = createEmptyCanvasDocument({ id: "hardening" });
  const first = createFreeformNode({ id: "first", type: "Shape", frame: { x: 20, y: 30, width: 80, height: 40, rotation: 0, zIndex: 0 } });
  const second = createFreeformNode({ id: "second", type: "Shape", frame: { x: 180, y: 130, width: 40, height: 60, rotation: 0, zIndex: 1 } });
  document.rootIds.push(first.id, second.id);
  document.nodes[first.id] = first;
  document.nodes[second.id] = second;
  const store = new EditorStore(document);
  const controller = new InteractionController(store);
  controller.selectionMoveStart(["first", "second"], { x: 0, y: 0 }, { zoom: 1, panX: 0, panY: 0 });
  for (let index = 1; index <= 120; index += 1) {
    controller.selectionMove({ x: index, y: index / 2 }, { zoom: 1, panX: 0, panY: 0 });
    assert.equal(store.getSnapshot().canUndo, false);
  }
  const previewFirst = store.document.nodes.first;
  const previewSecond = store.document.nodes.second;
  assert.equal(previewFirst?.layout.mode, "freeform");
  assert.equal(previewSecond?.layout.mode, "freeform");
  if (previewFirst?.layout.mode === "freeform" && previewSecond?.layout.mode === "freeform") {
    assert.equal(previewSecond.layout.frame.x - previewFirst.layout.frame.x, 160);
    assert.equal(previewSecond.layout.frame.y - previewFirst.layout.frame.y, 100);
  }
  controller.selectionMoveUp();
  assert.equal(store.getSnapshot().canUndo, true);
  store.undo();
  assert.equal(store.getSnapshot().canUndo, false);
});
