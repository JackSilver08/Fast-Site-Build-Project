import assert from "node:assert/strict";
import test from "node:test";
import { layoutFlowChildren } from "../src/index.ts";

const children = [
  { id: "a", width: 100, height: 40 },
  { id: "b", width: 80, height: 60 },
];

test("stack layout positions children vertically with padding and gap", () => {
  const result = layoutFlowChildren({ display: "stack", gap: 20, padding: 10, align: "start", justify: "start" }, children, 400);
  assert.deepEqual(result.map((item) => [item.x, item.y, item.height]), [[10, 10, 40], [10, 70, 60]]);
});

test("row layout distributes flexible children", () => {
  const result = layoutFlowChildren({ display: "row", gap: 10, padding: 10, align: "start", justify: "start" }, [
    { ...children[0], grow: 1 },
    { ...children[1], grow: 1 },
  ], 400);
  assert.equal(result[0]?.width, 195);
  assert.equal(result[1]?.width, 175);
});

test("grid layout creates stable columns", () => {
  const result = layoutFlowChildren({ display: "grid", columns: 2, gap: 20, padding: 10, align: "start", justify: "start" }, [
    ...children,
    { id: "c", width: 50, height: 30 },
  ], 400);
  assert.equal(result[0]?.x, 10);
  assert.equal(result[1]?.x, 210);
  assert.equal(result[2]?.y, 90);
});
