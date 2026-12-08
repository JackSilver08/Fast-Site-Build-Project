import assert from "node:assert/strict";
import test from "node:test";
import { mergeResponsiveOverride, resolveResponsiveFrame } from "../src/index.ts";

test("responsive frame overrides preserve the base frame", () => {
  const base = { x: 100, y: 40, width: 500, height: 240, rotation: 0, zIndex: 1 };
  const overrides = mergeResponsiveOverride(undefined, "mobile", { x: 16, width: 320, height: 180 });
  assert.deepEqual(resolveResponsiveFrame(base, "desktop", overrides), base);
  assert.deepEqual(resolveResponsiveFrame(base, "mobile", overrides), { ...base, x: 16, width: 320, height: 180 });
});
