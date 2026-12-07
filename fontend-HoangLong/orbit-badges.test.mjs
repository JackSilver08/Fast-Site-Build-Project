import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("./OrbitFeatureBadges.tsx", import.meta.url), "utf8");
const pureSlice = [
  source.slice(source.indexOf("export interface OrbitPoint"), source.indexOf("interface OrbitFeatureBadgesProps")),
  source.slice(source.indexOf("export function computeOrbitPoint"), source.indexOf("/**\n * Draws a zero-lag")),
].join("\n");
const code = ts.transpileModule(pureSlice, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { computeOrbitPoint, stepBadgeSpring, computeOrbitImpulse } = await import(
  `data:text/javascript,${encodeURIComponent(code)}`
);

test("computeOrbitPoint places top arc behind 3D scene and bottom arc in front above toolbar", () => {
  const top = computeOrbitPoint(-Math.PI / 2, 600, 600);
  const bottom = computeOrbitPoint(Math.PI / 2, 600, 600);
  assert.equal(top.zIndex, 5);
  assert.equal(bottom.zIndex, 20);
  assert.ok(bottom.scale > top.scale && bottom.opacity > top.opacity);
  assert.ok(bottom.y > top.y);
  assert.ok(bottom.y + 22 <= 600 - 123, "lowest badge edge must stay above the toolbar band");
});

test("stepBadgeSpring returns displaced badge smoothly to orbit slot", () => {
  const st = { offsetX: 120, offsetY: -80, velX: 40, velY: -30, dragging: false };
  for (let i = 0; i < 240; i++) stepBadgeSpring(st, 1 / 60);
  assert.equal(st.offsetX, 0);
  assert.equal(st.offsetY, 0);
});

test("computeOrbitImpulse respects tangential direction and clamps bounds", () => {
  const cw = computeOrbitImpulse(0, -180, 600, 0);
  const ccw = computeOrbitImpulse(0, -180, -600, 0);
  assert.ok(cw > 0 && ccw < 0);
  assert.ok(Math.abs(computeOrbitImpulse(0, -180, 99999, 0)) <= 1.15);
});
