import assert from "node:assert/strict";
import test from "node:test";
import { createCanvasRenderPlan, createEmptyCanvasDocument, createFreeformNode } from "../src/index.ts";

test("render plan preserves tree, visibility and z-order without mutating document", () => {
  const document = createEmptyCanvasDocument({ id: "page" });
  const back = createFreeformNode({ id: "back", type: "Shape", frame: { x: 0, y: 0, width: 100, height: 100, rotation: 0, zIndex: 1 } });
  const front = createFreeformNode({ id: "front", type: "Shape", frame: { x: 0, y: 0, width: 100, height: 100, rotation: 0, zIndex: 3 }, responsive: { mobile: { width: 80 } } });
  front.visible = false;
  document.rootIds.push("front", "back");
  document.nodes.front = front;
  document.nodes.back = back;
  const plan = createCanvasRenderPlan(document, "mobile");
  assert.deepEqual(plan.children.map((node) => node.id), ["back", "front"]);
  assert.equal(plan.children[1]?.visible, false);
  assert.equal(plan.children[1]?.layout.mode === "freeform" ? plan.children[1].layout.frame.width : 0, 80);
  assert.equal(document.nodes.front?.layout.mode === "freeform" ? document.nodes.front.layout.frame.width : 0, 100);
});
