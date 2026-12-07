import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const rawSource = readFileSync(
  new URL("./AuroraSkyCanvas.tsx", import.meta.url),
  "utf8"
);

// Strip the React hook import & component body so we can execute the pure exports in Node without JSX/DOM
const pureSource = rawSource
  .replace(/^"use client";\s*/, "")
  .replace(/^import\s+.*from\s+"react";\s*/m, "")
  .split("export function AuroraSkyCanvas")[0];

const code = ts.transpileModule(pureSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;

const { computeAuroraBufferSize, FRAGMENT_SHADER_SOURCE } = await import(
  `data:text/javascript,${encodeURIComponent(code)}`
);

test("computeAuroraBufferSize enforces minimum and maximum GPU caps", () => {
  const tiny = computeAuroraBufferSize(0, 0, 1, "hero");
  assert.deepEqual(tiny, { width: 64, height: 64 });

  const hero4k = computeAuroraBufferSize(3840, 1080, 3, "hero");
  assert.ok(hero4k.width <= 1120 && hero4k.height <= 420);

  const sidebarRetina = computeAuroraBufferSize(268, 1080, 2, "sidebar");
  assert.ok(sidebarRetina.width >= 64 && sidebarRetina.width <= 360);
  assert.ok(sidebarRetina.height >= 64 && sidebarRetina.height <= 720);
});

test("fragment shader declares required uniforms and avoids WebGL2-only syntax", () => {
  assert.match(FRAGMENT_SHADER_SOURCE, /uniform vec2 u_resolution;/);
  assert.match(FRAGMENT_SHADER_SOURCE, /uniform float u_time;/);
  assert.match(FRAGMENT_SHADER_SOURCE, /uniform float u_variant;/);
  assert.match(FRAGMENT_SHADER_SOURCE, /gl_FragColor\s*=/);
  assert.doesNotMatch(FRAGMENT_SHADER_SOURCE, /#version 300 es/);
});
