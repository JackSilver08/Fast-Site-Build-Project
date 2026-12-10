import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const windSource = readFileSync(new URL("./sakura-wind.ts", import.meta.url), "utf8");
const windCode = ts.transpileModule(windSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;
const {
  sampleSakuraWind,
  mapCoverUvToViewport,
  SAKURA_CANOPY_SPAWN_ZONES,
} = await import(`data:text/javascript,${encodeURIComponent(windCode)}`);

const canopyRaw = readFileSync(
  new URL("./SakuraCanopyCanvas.tsx", import.meta.url),
  "utf8"
);
const canopyPure = canopyRaw
  .replace(/^"use client";\s*/, "")
  .replace(/^import\s+[\s\S]*?from\s+"react";\s*/m, "")
  .replace(/^import\s+[\s\S]*?from\s+"\.\/sakura-wind";\s*/m, "")
  .split("export function SakuraCanopyCanvas")[0];
const canopyCode = ts.transpileModule(canopyPure, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;
const { computeCanopyBufferSize, SAKURA_CANOPY_FRAGMENT_SHADER } = await import(
  `data:text/javascript,${encodeURIComponent(canopyCode)}`
);

test("sampleSakuraWind produces bounded smooth gusts and breeze", () => {
  let maxGust = 0;
  let minGust = 1;
  for (let t = 0; t < 40; t += 0.25) {
    const s = sampleSakuraWind(t);
    assert.ok(Number.isFinite(s.breeze) && Number.isFinite(s.gust) && Number.isFinite(s.total));
    assert.ok(s.gust >= 0 && s.gust <= 1);
    maxGust = Math.max(maxGust, s.gust);
    minGust = Math.min(minGust, s.gust);
  }
  assert.ok(maxGust > 0.65, "expected meaningful wind gust peaks");
  assert.ok(minGust < 0.05, "expected calm troughs between gusts");
});

test("mapCoverUvToViewport centers texture cover crop accurately", () => {
  const center = mapCoverUvToViewport(0.5, 0.5, 1440, 900, 0);
  assert.equal(Math.round(center.x), 720);
  assert.equal(Math.round(center.y), 450);

  const shifted = mapCoverUvToViewport(0.5, 0.5, 1440, 900, -10);
  assert.equal(Math.round(shifted.x), 710);

  const heroTop = mapCoverUvToViewport(0.2, 0.0, 1200, 440, 0, undefined, undefined, true);
  assert.equal(heroTop.y, 0);
  assert.ok(SAKURA_CANOPY_SPAWN_ZONES.length >= 8);
});

test("computeCanopyBufferSize caps high-DPI buffers and shader is WebGL1/2 compatible", () => {
  assert.deepEqual(computeCanopyBufferSize(0, 0, 1), { width: 64, height: 64 });
  const big = computeCanopyBufferSize(3840, 2160, 3);
  assert.ok(big.width <= 2048 && big.height <= 1280);

  assert.match(SAKURA_CANOPY_FRAGMENT_SHADER, /uniform sampler2D u_canopyTex;/);
  assert.match(SAKURA_CANOPY_FRAGMENT_SHADER, /uniform float u_gust;/);
  assert.match(SAKURA_CANOPY_FRAGMENT_SHADER, /gl_FragColor\s*=/);
  assert.doesNotMatch(SAKURA_CANOPY_FRAGMENT_SHADER, /#version 300 es/);
  assert.doesNotMatch(SAKURA_CANOPY_FRAGMENT_SHADER, /u_mouseUv|u_mouseVel|u_parallax/);
});
