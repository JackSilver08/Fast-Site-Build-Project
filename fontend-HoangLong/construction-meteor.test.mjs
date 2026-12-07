import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("./construction-meteor.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { advanceMeteorCycle, enqueueMeteor, isMeteorTap, resetMeteorCycle } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

const advance = (cycle, seconds, auto = false, reduced = false) => advanceMeteorCycle(cycle, seconds, auto, 52, reduced);

test("click at start, on ladder, while carrying, or after completion freezes build time", () => {
  for (const at of [0, 12.5, 27, 52]) {
    const cycle = enqueueMeteor(advance(resetMeteorCycle(), at));
    assert.equal(cycle.phase, "destruction");
    assert.equal(cycle.buildTime, at);
    assert.equal(advance(cycle, 0.5).buildTime, at);
    assert.equal(cycle.active.length, 1);
  }
});

test("five rapid clicks create five unique meteors, with overflow queued and drained", () => {
  let cycle = resetMeteorCycle();
  for (let i = 0; i < 5; i++) cycle = enqueueMeteor(cycle);
  assert.equal(cycle.active.length, 3);
  assert.equal(cycle.pending.length, 2);
  assert.deepEqual([...cycle.active.map((x) => x.id), ...cycle.pending], [1, 2, 3, 4, 5]);
  cycle = advance(cycle, 1.8);
  assert.equal(cycle.impacts, 3);
  assert.deepEqual(cycle.active.map((x) => x.id), [4, 5]);
  cycle = advance(cycle, 1.8);
  assert.equal(cycle.impacts, 5);
  assert.equal(cycle.phase, "destruction");
  cycle = advance(cycle, 2.4);
  assert.equal(cycle.phase, "building");
});

test("repeat impact keeps original escape clock, and reset discards every flight and queue", () => {
  let cycle = enqueueMeteor(resetMeteorCycle());
  cycle = advance(cycle, 1.8);
  const escapeTime = cycle.destructionTime;
  cycle = enqueueMeteor(cycle);
  cycle = advance(cycle, 0.5);
  assert.ok(cycle.destructionTime > escapeTime);
  assert.equal(cycle.impacts, 1);
  for (let i = 0; i < 5; i++) cycle = enqueueMeteor(cycle);
  assert.ok(cycle.pending.length > 0);
  cycle = resetMeteorCycle();
  assert.equal(cycle.active.length, 0);
  assert.equal(cycle.pending.length, 0);
  assert.equal(cycle.impacts, 0);
});

test("auto trigger waits 30 active seconds; paused time does not count", () => {
  let cycle = advance(resetMeteorCycle(), 52, true);
  assert.equal(cycle.phase, "complete");
  cycle = advance(cycle, 29.9, true);
  assert.equal(advance(cycle, 20, false).waitTime, 29.9);
  cycle = advance(cycle, 0.1, true);
  assert.equal(cycle.phase, "destruction");
  assert.equal(cycle.active.length, 1);
});

test("reduced motion skips flight and auto loop, but counts each manual activation", () => {
  let cycle = resetMeteorCycle(true);
  assert.equal(advance(cycle, 60, true, true).phase, "complete");
  cycle = enqueueMeteor(cycle, true);
  cycle = enqueueMeteor(cycle, true);
  assert.equal(cycle.impacts, 2);
  assert.equal(cycle.active.length, 0);
  cycle = advance(cycle, 0.35, false, true);
  assert.equal(cycle.phase, "building");
  assert.equal(advance(cycle, 0.016, false, true).phase, "complete");
});

test("short tap accepted; drag and hold ignored", () => {
  assert.equal(isMeteorTap(3, 4, 400), true);
  assert.equal(isMeteorTap(7, 0, 200), false);
  assert.equal(isMeteorTap(0, 0, 501), false);
});
