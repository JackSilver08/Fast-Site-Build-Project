import assert from "node:assert/strict";
import test from "node:test";
import { commitPuckFrame, createPuckFrameAction, previewPuckFrame } from "./canvas-puck-adapter.ts";

function apiMock() {
  const actions: unknown[] = [];
  const api = {
    actions,
    getItemById: () => ({ type: "ShapeBlock", props: { id: "shape", label: "demo" } }),
    getSelectorForId: () => ({ index: 2, zone: "canvas:items" }),
    dispatch: (action: unknown) => actions.push(action),
  };
  return api;
}

test("Puck frame adapter preserves item props and selector while separating preview history", () => {
  const api = apiMock();
  const frame = { x: 10, y: 20, w: 100, h: 80, rotate: 0 };
  const preview = createPuckFrameAction(api, "shape", frame, { recordHistory: false });
  assert.equal(preview?.type, "replace");
  assert.equal(preview?.recordHistory, false);
  if (preview?.type === "replace") {
    assert.equal(preview.destinationZone, "canvas:items");
    assert.equal(preview.destinationIndex, 2);
    assert.deepEqual(preview.data.props, { id: "shape", label: "demo", frame });
  }
  previewPuckFrame(api, "shape", frame);
  commitPuckFrame(api, "shape", { ...frame, x: 30 });
  assert.equal(api.actions.length, 2);
  assert.equal((api.actions[1] as { recordHistory?: boolean }).recordHistory, true);
});
