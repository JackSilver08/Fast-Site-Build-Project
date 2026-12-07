export type MeteorPhase = "building" | "complete" | "destruction";
export interface FlyingMeteor { id: number; age: number }
export interface MeteorCycle {
  phase: MeteorPhase;
  buildTime: number;
  waitTime: number;
  destructionTime: number;
  sinceLastImpact: number;
  impacts: number;
  nextId: number;
  active: FlyingMeteor[];
  pending: number[];
}

export const METEOR_WAIT = 30;
export const METEOR_APPROACH = 1.8;
export const METEOR_DEBRIS = 2.4;
export const MAX_FLYING = 3;

export function resetMeteorCycle(complete = false, buildDuration = 52): MeteorCycle {
  return { phase: complete ? "complete" : "building", buildTime: complete ? buildDuration : 0,
    waitTime: 0, destructionTime: 0, sinceLastImpact: 0, impacts: 0, nextId: 1, active: [], pending: [] };
}

export function enqueueMeteor(cycle: MeteorCycle, reduced = false): MeteorCycle {
  const id = cycle.nextId;
  const next: MeteorCycle = { ...cycle, phase: "destruction", waitTime: 0,
    nextId: id + 1, active: [...cycle.active], pending: [...cycle.pending],
    impacts: cycle.impacts + (reduced ? 1 : 0), sinceLastImpact: 0 };
  if (!reduced) {
    if (next.active.length < MAX_FLYING) next.active.push({ id, age: 0 });
    else next.pending.push(id);
  }
  return next;
}

export function advanceMeteorCycle(cycle: MeteorCycle, dt: number, autoActive: boolean, buildDuration = 52, reduced = false): MeteorCycle {
  if (dt <= 0) return cycle;
  if (cycle.phase === "building") {
    if (reduced) return resetMeteorCycle(true, buildDuration);
    const buildTime = Math.min(buildDuration, cycle.buildTime + dt);
    return { ...cycle, phase: buildTime === buildDuration ? "complete" : "building", buildTime, waitTime: 0 };
  }
  if (cycle.phase === "complete") {
    if (!autoActive || reduced) return cycle;
    const waitTime = cycle.waitTime + dt;
    return waitTime >= METEOR_WAIT ? enqueueMeteor(cycle) : { ...cycle, waitTime };
  }
  if (reduced) {
    return cycle.destructionTime + dt >= 0.35 ? resetMeteorCycle(false, buildDuration)
      : { ...cycle, destructionTime: cycle.destructionTime + dt };
  }
  let impacts = cycle.impacts;
  const active: FlyingMeteor[] = [];
  for (const meteor of cycle.active) {
    const age = meteor.age + dt;
    if (age >= METEOR_APPROACH) impacts++;
    else active.push({ id: meteor.id, age });
  }
  const pending = [...cycle.pending];
  while (active.length < MAX_FLYING && pending.length) active.push({ id: pending.shift()!, age: 0 });
  const sinceLastImpact = impacts > cycle.impacts ? 0 : cycle.sinceLastImpact + dt;
  const destructionTime = cycle.destructionTime + dt;
  if (impacts > 0 && !active.length && !pending.length && sinceLastImpact >= METEOR_DEBRIS && destructionTime >= 4.2) {
    return resetMeteorCycle(false, buildDuration);
  }
  return { ...cycle, active, pending, impacts, sinceLastImpact, destructionTime };
}

export function isMeteorTap(dx: number, dy: number, elapsedMs: number): boolean {
  return elapsedMs <= 500 && Math.hypot(dx, dy) <= 6;
}
