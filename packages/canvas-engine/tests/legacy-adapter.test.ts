import assert from "node:assert/strict";
import test from "node:test";
import { canvasDocumentToLegacyPuck, legacyPuckToCanvasDocument } from "../src/index.ts";

test("legacy Puck data migrates into a valid flow/freeform document tree", () => {
  const document = legacyPuckToCanvasDocument({
    content: [{
      type: "FreeformFrame",
      props: {
        id: "canvas",
        items: [{ type: "ShapeBlock", props: { id: "shape", frame: { x: 20, y: 30, w: 100, h: 80 } } }],
      },
    }],
  }, { id: "page" });
  assert.deepEqual(document.rootIds, ["canvas"]);
  assert.deepEqual(document.nodes.canvas?.childIds, ["shape"]);
  assert.equal(document.nodes.shape?.layout.mode, "freeform");
  assert.equal(document.nodes.shape?.parentId, "canvas");
  const roundTrip = canvasDocumentToLegacyPuck(document);
  assert.equal(roundTrip.content?.[0]?.type, "FreeformFrame");
  assert.equal(roundTrip.content?.[0]?.props?.items?.[0]?.type, "ShapeBlock");
  assert.deepEqual(roundTrip.content?.[0]?.props?.items?.[0]?.props?.frame, {
    x: 20,
    y: 30,
    w: 100,
    h: 80,
    rotate: 0,
  });
});
