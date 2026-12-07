import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("./construction-snow.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const {
  advanceFlake,
  createSnowProfile,
  depositSnowColumn,
  shedSnowColumns,
  refillSnowColumns,
} = await import(`data:text/javascript,${encodeURIComponent(code)}`);

test("snow moves down and lands on crane beam", () => {
  const flake = { x: 0, y: 5.7, z: -0.45, speed: 1, drift: 0, seed: 0 };
  assert.equal(advanceFlake(flake, 0.2, 0, 4.5), "beam");
  assert.ok(flake.y < 5.7);
});

test("snow lands on browser top only when the frame is open", () => {
  const open = { x: 0, y: 4.7, z: -0.62, speed: 1, drift: 0, seed: 0 };
  assert.equal(advanceFlake(open, 0.3, 0, 4.55), "browser");
  const closed = { ...open, y: 4.7 };
  assert.equal(advanceFlake(closed, 0.3, 0, -Infinity), null);
});

test("3D snow profile sheds on interaction and refills back toward target", () => {
  const target = createSnowProfile(12, 0.72, 1.1);
  const heights = new Float32Array(target);
  const beforeSum = heights.reduce((acc, v) => acc + v, 0);

  const shedIndices = shedSnowColumns(heights, 0.55, 0.4);
  assert.ok(shedIndices.length > 0, "shedding must knock snow off populated columns");
  const afterShedSum = heights.reduce((acc, v) => acc + v, 0);
  assert.ok(afterShedSum < beforeSum, "total snow depth must decrease after shedding");

  depositSnowColumn(heights, 5, 0.15);
  const afterDeposit = heights[5];
  assert.ok(afterDeposit > 0 && afterDeposit <= 1);

  const changed = refillSnowColumns(heights, target, 2.0, 0.12);
  assert.equal(changed, true, "refill must gradually restore depleted snow");
  const afterRefillSum = heights.reduce((acc, v) => acc + v, 0);
  assert.ok(afterRefillSum > afterShedSum, "snow must grow back toward natural drift");
});
