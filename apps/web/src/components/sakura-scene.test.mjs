import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

function loadTsModule(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

const windSource = loadTsModule("./sakura-wind.ts");
const treeSource = loadTsModule("./sakura-tree-engine.ts").replace(
  /import\s+\{\s*sampleSakuraWind\s*\}\s+from\s+"\.\/sakura-wind";/,
  windSource
);
const treeCode = ts.transpileModule(treeSource, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

const {
  createSakuraTreeState,
  stepTreePhysics,
  shakeTreeAtPoint,
  isPointOverCanopy,
} = await import(`data:text/javascript,${encodeURIComponent(treeCode)}`);

const birdSource = loadTsModule("./sakura-bird-flock.ts").replace(
  /import\s+type\s+\{[^}]+\}\s+from\s+"\.\/sakura-tree-engine";/,
  ""
);
const birdCode = ts.transpileModule(birdSource, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

const {
  createBirdFlockState,
  spawnFlock,
  spawnStartledBirds,
  stepBirdFlocks,
} = await import(`data:text/javascript,${encodeURIComponent(birdCode)}`);

test("createSakuraTreeState builds deterministic multi-segment gnarled branches, layered clusters, and mixed perspectives", () => {
  for (const variant of ["auth", "hero", "sidebar"]) {
    const a = createSakuraTreeState(variant, 1280, 720);
    const b = createSakuraTreeState(variant, 1280, 720);
    assert.equal(a.segments.length, b.segments.length);
    assert.equal(a.blooms.length, b.blooms.length);
    assert.ok(a.segments.length >= 12, `${variant} should build gnarled multi-segment limbs`);
    assert.ok(a.segments.some((s) => s.order === 0 && !s.isFar), `${variant} needs foreground main limb`);
    assert.ok(a.segments.some((s) => s.order === 1 && !s.isFar), `${variant} needs asymmetric sub-branches`);
    assert.ok(a.segments.some((s) => s.isFar), `${variant} needs far pale background boughs`);

    const layers = new Set(a.blooms.map((bl) => bl.layer));
    assert.ok(layers.has("back") && layers.has("mid") && layers.has("front"), `${variant} must interleave back/mid/front depth layers`);

    const kinds = new Set(a.blooms.map((bl) => bl.kind));
    assert.ok(
      [...kinds].some((k) => k.startsWith("front_")),
      `${variant} needs front-facing blossoms`
    );
    assert.ok(
      [...kinds].some((k) => k.startsWith("angled_") || k === "cup_half"),
      `${variant} needs angled/cup blossoms`
    );
    assert.ok(
      [...kinds].some((k) => k.startsWith("bud_")),
      `${variant} needs oval/pointed rose buds`
    );
  }
});

test("stepTreePhysics keeps branch wind bending bounded and coordinates finite", () => {
  const state = createSakuraTreeState("hero", 1200, 460);
  for (let i = 0; i < 180; i++) {
    stepTreePhysics(state, 1 / 60, i / 60, { petalsEnabled: true });
  }
  for (const s of state.segments) {
    assert.ok(Number.isFinite(s.deltaAngle) && Math.abs(s.deltaAngle) <= 0.3);
    assert.ok(Number.isFinite(s.x0) && Number.isFinite(s.y0) && Number.isFinite(s.x1) && Number.isFinite(s.y1));
  }
  for (const bl of state.blooms) {
    assert.ok(Number.isFinite(bl.ax) && Number.isFinite(bl.ay) && Number.isFinite(bl.wx) && Number.isFinite(bl.wy));
  }
});

test("shakeTreeAtPoint detaches clustered blooms, imparts recoil, spawns falling petals, and regrows cleanly", () => {
  const state = createSakuraTreeState("auth", 1440, 900);
  const target = state.blooms.find((b) => b.layer === "front" || b.layer === "mid");
  assert.ok(target, "expected an interactive foreground bloom");

  assert.equal(isPointOverCanopy(state, target.wx, target.wy), true);
  assert.equal(isPointOverCanopy(state, 720, 480, 40), false);

  const particlesBefore = state.particles.length;
  const result = shakeTreeAtPoint(state, target.wx, target.wy, 86);

  assert.equal(result.hit, true);
  assert.ok(result.detachedCount >= 1, "should detach blossoms near clicked point");
  assert.ok(state.particles.length > particlesBefore, "should spawn falling petals");
  assert.ok(state.particles.some((p) => p.fromInteraction));

  const parentSeg = state.segments.find((s) => s.id === target.segmentId);
  assert.ok(parentSeg && Math.abs(parentSeg.omega) > 0.2, "should impart elastic recoil to hit segment");

  // Fast-forward regrowth timer and confirm detached blossoms regrow smoothly
  const detached = state.blooms.filter((b) => b.detached);
  assert.ok(detached.length >= 1);
  for (const b of detached) {
    b.regrowTimer = 0.02;
  }
  for (let i = 0; i < 60; i++) {
    stepTreePhysics(state, 0.04, i * 0.04, { petalsEnabled: false });
  }
  for (const b of detached) {
    assert.equal(b.detached, false);
    assert.ok(b.bloomScale > 0.8, "regrown blossom should scale back up");
  }
});

test("bird flock engine pre-seeds welcoming flock and handles startled branch takeoff", () => {
  const state = createBirdFlockState("hero", 1200, 460);
  assert.ok(state.birds.length >= 4, "should pre-seed welcoming swallow flock");

  spawnFlock(state, () => 0.4);
  const startled = spawnStartledBirds(state, 200, 120, () => 0.3);
  assert.ok(startled >= 1);
  assert.equal(spawnStartledBirds(state, 200, 120, () => 0.3), 0);

  for (let i = 0; i < 60; i++) {
    stepBirdFlocks(state, 0.05, () => 0.5);
  }
  for (const b of state.birds) {
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.flapPhase));
  }
});
