import type { SakuraSceneVariant } from "./sakura-tree-engine";

export interface Bird {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  /** 0 = distant horizon flock, 1 = mid-sky swallows */
  depth: 0 | 1;
  flapPhase: number;
  flapSpeed: number;
  glideTimer: number;
  isGliding: boolean;
  arcAmp: number;
  arcFreq: number;
  arcPhase: number;
  age: number;
  maxAge: number;
  startled: boolean;
}

export interface BirdFlockState {
  variant: SakuraSceneVariant;
  width: number;
  height: number;
  birds: Bird[];
  nextFlockTimer: number;
  startleCooldown: number;
  flockSeq: number;
}

export function createBirdFlockState(
  variant: SakuraSceneVariant,
  width: number,
  height: number
): BirdFlockState {
  const safeW = Math.max(120, width);
  const safeH = Math.max(120, height);
  const state: BirdFlockState = {
    variant,
    width: safeW,
    height: safeH,
    birds: [],
    nextFlockTimer: variant === "sidebar" ? Infinity : 12.5,
    startleCooldown: 0,
    flockSeq: 0,
  };

  // Pre-seed a calm welcoming swallow flock already soaring in the open pastel sky on mount
  if (variant !== "sidebar") {
    const seedX = variant === "hero" ? safeW * 0.56 : safeW * 0.46;
    const seedY = variant === "hero" ? safeH * 0.24 : safeH * 0.22;
    const offsets: Array<[number, number, number, 0 | 1]> = [
      [0, 0, 12.5, 1],
      [-28, -11, 11.2, 1],
      [-24, 14, 10.6, 1],
      [-56, -20, 9.8, 1],
      [-52, 22, 8.2, 0],
      [-80, 4, 7.2, 0],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oy, size, depth] = offsets[i]!;
      state.birds.push({
        x: seedX + ox,
        y: seedY + oy,
        vx: (depth === 0 ? 44 : 62) + (i % 3) * 4,
        vy: -5 - (i % 2) * 3,
        size,
        depth,
        flapPhase: i * 1.1,
        flapSpeed: depth === 0 ? 7.6 : 6.8,
        glideTimer: 0.8 + (i % 3) * 0.45,
        isGliding: i % 3 === 0,
        arcAmp: depth === 0 ? 5 : 9,
        arcFreq: 0.52,
        arcPhase: i * 0.8,
        age: 0.8,
        maxAge: 24,
        startled: false,
      });
    }
  }

  return state;
}

export function spawnFlock(
  state: BirdFlockState,
  rand: () => number = Math.random
): void {
  if (state.variant === "sidebar") return;
  state.flockSeq += 1;
  const fromLeft = state.flockSeq % 2 === 1;
  const depth: 0 | 1 = rand() < 0.45 ? 0 : 1;
  const count =
    state.variant === "auth"
      ? depth === 0
        ? 6 + Math.floor(rand() * 4)
        : 4 + Math.floor(rand() * 3)
      : depth === 0
        ? 5 + Math.floor(rand() * 3)
        : 3 + Math.floor(rand() * 3);

  const startX = fromLeft ? -48 : state.width + 48;
  const baseY =
    state.variant === "hero"
      ? state.height * (0.16 + rand() * 0.24)
      : state.height * (0.14 + rand() * 0.34);

  const baseSpeed = (depth === 0 ? 46 : 74) + rand() * 22;
  const dir = fromLeft ? 1 : -1;
  const climbVy = -6 - rand() * 9;

  for (let i = 0; i < count; i++) {
    // Organic loose V / echelon spacing so birds move together without robotic rigidity
    const rank = Math.floor((i + 1) / 2);
    const wingSide = i % 2 === 0 ? -1 : 1;
    const lagX = -dir * (rank * (depth === 0 ? 18 : 28) + rand() * 14);
    const offsetY = wingSide * rank * (depth === 0 ? 8 : 13) + (rand() - 0.5) * 14;
    const size =
      depth === 0 ? 5.5 + rand() * 2.8 : 9.5 + rand() * 4.2;

    state.birds.push({
      x: startX + lagX,
      y: baseY + offsetY,
      vx: dir * (baseSpeed + (rand() - 0.5) * 9),
      vy: climbVy + (rand() - 0.5) * 6,
      size,
      depth,
      flapPhase: rand() * Math.PI * 2,
      flapSpeed: (depth === 0 ? 7.8 : 6.8) + rand() * 2.0,
      glideTimer: 0.9 + rand() * 1.6,
      isGliding: rand() < 0.25,
      arcAmp: (depth === 0 ? 6 : 11) + rand() * 6,
      arcFreq: 0.45 + rand() * 0.3,
      arcPhase: rand() * Math.PI * 2,
      age: 0,
      maxAge: 28,
      startled: false,
    });
  }

  // Hard cap keeps sky calm even across rapid tab restores
  if (state.birds.length > 18) {
    state.birds.splice(0, state.birds.length - 18);
  }
}

/** Spawns 1–2 delicate swallows bursting into flight from a clicked cherry blossom branch. */
export function spawnStartledBirds(
  state: BirdFlockState,
  originX: number,
  originY: number,
  rand: () => number = Math.random
): number {
  if (state.variant === "sidebar" || state.startleCooldown > 0) return 0;
  state.startleCooldown = 3.6;

  const count = rand() < 0.55 ? 2 : 1;
  const flyRight = originX < state.width * 0.55;
  const dir = flyRight ? 1 : -1;

  for (let i = 0; i < count; i++) {
    state.birds.push({
      x: originX + (rand() - 0.5) * 26,
      y: originY + (rand() - 0.5) * 16,
      vx: dir * (92 + rand() * 34),
      vy: -34 - rand() * 26,
      size: 9.5 + rand() * 3.0,
      depth: 1,
      flapPhase: rand() * Math.PI * 2,
      flapSpeed: 10.5 + rand() * 2.5,
      glideTimer: 1.4 + rand() * 0.8,
      isGliding: false,
      arcAmp: 9 + rand() * 5,
      arcFreq: 0.6 + rand() * 0.25,
      arcPhase: rand() * Math.PI * 2,
      age: 0,
      maxAge: 18,
      startled: true,
    });
  }

  if (state.birds.length > 20) {
    state.birds.splice(0, state.birds.length - 20);
  }
  return count;
}

export function stepBirdFlocks(
  state: BirdFlockState,
  dt: number,
  rand: () => number = Math.random
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  if (state.variant === "sidebar") return;

  state.startleCooldown = Math.max(0, state.startleCooldown - safeDt);
  state.nextFlockTimer -= safeDt;
  if (state.nextFlockTimer <= 0) {
    spawnFlock(state, rand);
    state.nextFlockTimer =
      (state.variant === "auth" ? 13 : 16) + rand() * 9;
  }

  for (let i = state.birds.length - 1; i >= 0; i--) {
    const b = state.birds[i]!;
    b.age += safeDt;

    // Alternate rhythmic wing-flapping with graceful wind-soaring glides
    b.glideTimer -= safeDt;
    if (b.glideTimer <= 0) {
      b.isGliding = !b.isGliding;
      b.glideTimer = b.isGliding
        ? 0.65 + rand() * 0.95
        : 1.2 + rand() * 1.4;
    }

    if (b.isGliding) {
      // Ease wings gently toward a poised soaring arch
      b.flapPhase += (0.35 - Math.sin(b.flapPhase)) * safeDt * 4.5;
    } else {
      b.flapPhase += b.flapSpeed * safeDt;
    }

    // Startled birds level out from steep takeoff into a graceful skyward glide
    if (b.startled) {
      b.vy += (-10 - b.vy) * safeDt * 1.15;
    }

    const waveVy =
      Math.cos(b.age * b.arcFreq + b.arcPhase) * b.arcAmp;
    b.x += b.vx * safeDt;
    b.y += (b.vy + waveVy) * safeDt;

    const outOfBounds =
      b.x < -120 ||
      b.x > state.width + 120 ||
      b.y < -90 ||
      b.y > state.height + 90 ||
      b.age > b.maxAge;

    if (outOfBounds) {
      state.birds.splice(i, 1);
    }
  }
}

export function renderBirdFlocks(
  ctx: CanvasRenderingContext2D,
  state: BirdFlockState
): void {
  for (const b of state.birds) {
    const wingBeat = b.isGliding ? 0.34 : Math.sin(b.flapPhase);
    const facing = b.vx >= 0 ? 1 : -1;
    const pitch = Math.max(-0.35, Math.min(0.35, Math.atan2(b.vy, Math.abs(b.vx)) * 0.55));
    const fadeIn = Math.min(1, b.age / 0.55);
    const baseAlpha = (b.depth === 0 ? 0.44 : 0.68) * fadeIn;

    // Soft pastel plum-mauve bird silhouettes harmonizing with Sakura sky (never harsh black)
    const color =
      b.depth === 0
        ? `rgba(130, 84, 118, ${baseAlpha.toFixed(3)})`
        : `rgba(98, 48, 80, ${baseAlpha.toFixed(3)})`;

    const s = b.size;
    const wingLift = wingBeat * s * 0.72;
    const wingArch = -s * 0.28 + wingBeat * s * 0.34;

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(facing, 1);
    ctx.rotate(pitch);

    // Sleek swallow body + subtle forked tail
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(s * 0.52, -s * 0.04);
    ctx.quadraticCurveTo(0, -s * 0.16, -s * 0.62, s * 0.06);
    ctx.lineTo(-s * 0.88, s * 0.18);
    ctx.lineTo(-s * 0.56, s * 0.09);
    ctx.lineTo(-s * 0.84, -s * 0.03);
    ctx.quadraticCurveTo(-s * 0.1, s * 0.14, s * 0.52, -s * 0.04);
    ctx.closePath();
    ctx.fill();

    // Sweeping front & back Bézier swallow wings
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Near wing
    ctx.lineWidth = Math.max(1.15, s * 0.17);
    ctx.beginPath();
    ctx.moveTo(s * 0.08, -s * 0.02);
    ctx.quadraticCurveTo(-s * 0.18, wingArch - s * 0.22, -s * 0.72, -wingLift);
    ctx.stroke();

    // Far wing (slightly elevated & softer for perspective depth)
    ctx.lineWidth = Math.max(0.95, s * 0.13);
    ctx.beginPath();
    ctx.moveTo(s * 0.14, -s * 0.06);
    ctx.quadraticCurveTo(s * 0.04, wingArch - s * 0.32, -s * 0.42, -wingLift * 0.86 - s * 0.14);
    ctx.stroke();

    ctx.restore();
  }
}
