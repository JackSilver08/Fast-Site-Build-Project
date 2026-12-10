"use client";

import { useEffect, useRef, type RefObject } from "react";

export interface SnowLedgeState {
  left: number;
  top: number;
  width: number;
  radius: number;
  maxHeight: number;
  binWidth: number;
  heights: Float32Array;
  targetDrift: Float32Array;
  envelope: Float32Array;
  baseOffsetY: Float32Array;
  startCol: number;
  endCol: number;
  seedOffset: number;
}

export interface ShedSpawnPoint {
  x: number;
  y: number;
  size: number;
}

export interface MagneticDot {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  seed: number;
}

export interface MagneticDotSample {
  targetX: number;
  targetY: number;
  intensity: number;
  radius: number;
  colorStopT: number;
}

export interface AuroraBranch {
  offsetX: number; // normalized shift from cloud anchor
  offsetY: number;
  spanScale: number;
  tiltOffset: number;
  archScale: number;
  curtainHeight: number; // normalized viewport height of upward rays
  phase: number;
}

export interface AuroraCloud {
  phase: "hidden" | "active";
  age: number;
  duration: number;
  waitRemaining: number;
  anchorX: number;
  anchorY: number;
  span: number;
  tilt: number;
  arch: number;
  driftX: number;
  driftY: number;
  waveSeed: number;
  paletteIndex: number;
  peakOpacity: number;
  branches: AuroraBranch[];
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vxBase: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
  depth: number;
}

interface ShedChunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  life: number;
  maxLife: number;
}

interface LandingSpark {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  r: number;
}

interface WinterSnowBackdropProps {
  containerRef: RefObject<HTMLElement | null>;
  enabled?: boolean;
}

const RING_PALETTE: ReadonlyArray<readonly [number, number, number]> = [
  [82, 148, 255],
  [56, 206, 224],
  [148, 102, 248],
  [120, 178, 255],
];
const RESTING_RGB: readonly [number, number, number] = [148, 163, 184];

// Authentic Borealis palettes: crisp emerald lower edge -> teal mid -> mystic violet top
const AURORA_PALETTES: ReadonlyArray<{
  edge: readonly [number, number, number];
  mid: readonly [number, number, number];
  top: readonly [number, number, number];
}> = [
  { edge: [36, 248, 164], mid: [18, 204, 152], top: [138, 46, 212] },
  { edge: [28, 236, 198], mid: [34, 168, 224], top: [122, 58, 228] },
  { edge: [58, 246, 148], mid: [20, 196, 168], top: [156, 48, 192] },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(
    0,
    Math.min(1, (x - edge0) / Math.max(edge1 - edge0, 0.0001))
  );
  return t * t * (3 - 2 * t);
}

function hash2D(col: number, row: number, salt: number): number {
  const n = Math.sin(col * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Creates a distinct multi-branch aurora curtain cluster that fades in, ripples,
 * fades completely out, sleeps, and respawns in a new random sky region.
 */
export function createAuroraCloud(
  slotIndex: number,
  initialMode: "mid" | "entering" | "hidden" = "hidden",
  rand: () => number = Math.random
): AuroraCloud {
  // Keep slots well-separated across sky zones so dark starry sky remains visible between branches
  const zones = [
    { x: 0.24, y: 0.19 },
    { x: 0.72, y: 0.2 },
    { x: 0.52, y: 0.34 },
  ];
  const z = zones[slotIndex % zones.length] ?? { x: 0.5, y: 0.22 };
  const anchorX = Math.max(0.14, Math.min(0.86, z.x + (rand() - 0.5) * 0.22));
  const anchorY = Math.max(0.1, Math.min(0.42, z.y + (rand() - 0.5) * 0.14));
  const duration = 13 + rand() * 10;

  // 2 separated branches per aurora cluster (primary arc + forked companion veil)
  const dir = rand() > 0.5 ? 1 : -1;
  const branches: AuroraBranch[] = [
    {
      offsetX: 0,
      offsetY: 0,
      spanScale: 1,
      tiltOffset: 0,
      archScale: 1,
      curtainHeight: 0.15 + rand() * 0.06,
      phase: rand() * Math.PI * 2,
    },
    {
      offsetX: dir * (0.08 + rand() * 0.08),
      offsetY: 0.09 + rand() * 0.06,
      spanScale: 0.68 + rand() * 0.2,
      tiltOffset: dir * (0.08 + rand() * 0.08),
      archScale: -0.75,
      curtainHeight: 0.12 + rand() * 0.05,
      phase: rand() * Math.PI * 2,
    },
  ];

  return {
    phase: initialMode === "hidden" ? "hidden" : "active",
    age:
      initialMode === "mid"
        ? duration * (0.36 + rand() * 0.2)
        : initialMode === "entering"
          ? duration * 0.08
          : 0,
    duration,
    waitRemaining: initialMode === "hidden" ? 2.5 + rand() * 4.5 : 0,
    anchorX,
    anchorY,
    span: 0.34 + rand() * 0.24,
    tilt: -0.26 + rand() * 0.42,
    arch: dir * (0.045 + rand() * 0.055),
    driftX: (rand() - 0.5) * 0.012,
    driftY: (rand() - 0.5) * 0.005,
    waveSeed: rand() * Math.PI * 2,
    paletteIndex: Math.floor(rand() * AURORA_PALETTES.length),
    peakOpacity: 0.58 + rand() * 0.24,
    branches,
  };
}

/**
 * Advances an aurora cloud's stochastic lifecycle, returning current opacity (0..1).
 */
export function advanceAuroraCloud(
  cloud: AuroraCloud,
  dt: number,
  slotIndex: number,
  rand: () => number = Math.random
): number {
  if (cloud.phase === "hidden") {
    cloud.waitRemaining -= dt;
    if (cloud.waitRemaining <= 0) {
      const fresh = createAuroraCloud(slotIndex, "entering", rand);
      fresh.age = 0;
      Object.assign(cloud, fresh);
    }
    return 0;
  }

  cloud.age += dt;
  cloud.anchorX += cloud.driftX * dt;
  cloud.anchorY += cloud.driftY * dt;

  if (cloud.age >= cloud.duration) {
    cloud.phase = "hidden";
    cloud.age = 0;
    cloud.waitRemaining = 2.6 + rand() * 5.2;
    return 0;
  }

  const progress = cloud.age / Math.max(cloud.duration, 0.001);
  return Math.pow(Math.sin(Math.PI * progress), 1.4) * cloud.peakOpacity;
}

/**
 * Draws crisp branching Borealis ribbon curtains with glowing emerald lower arcs
 * and vertical fluted light rays fading upward into violet (zero muddy blobs).
 */
function drawAuroraCloud(
  ctx: CanvasRenderingContext2D,
  cloud: AuroraCloud,
  opacity: number,
  width: number,
  height: number,
  elapsed: number
): void {
  if (opacity <= 0.008) return;
  const pal =
    AURORA_PALETTES[cloud.paletteIndex % AURORA_PALETTES.length] ??
    AURORA_PALETTES[0];
  if (!pal) return;

  ctx.save();
  ctx.globalCompositeOperation = "screen";

  for (let bIdx = 0; bIdx < cloud.branches.length; bIdx++) {
    const br = cloud.branches[bIdx];
    if (!br) continue;

    const cx = (cloud.anchorX + br.offsetX) * width;
    const cy = (cloud.anchorY + br.offsetY) * height;
    const halfSpan = cloud.span * br.spanScale * width * 0.5;
    const tilt = cloud.tilt + br.tiltOffset;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const archPx = cloud.arch * br.archScale * height;
    const rayLen = br.curtainHeight * height;
    const branchFade = bIdx === 0 ? 1 : 0.72;

    const steps = 42;
    const spineX: number[] = [];
    const spineY: number[] = [];

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const c = u * 2 - 1;
      const along = c * halfSpan;
      // Sinuous ribbon curve with crisp undulating folds
      const wave =
        Math.sin(u * Math.PI * 2.3 + elapsed * 0.38 + br.phase) *
          (height * 0.032) +
        Math.cos(u * Math.PI * 4.7 - elapsed * 0.26 + cloud.waveSeed) *
          (height * 0.015);
      const perp = (1 - c * c) * archPx + wave;

      const x = cx + along * cosT - perp * sinT;
      const y = cy + along * sinT + perp * cosT;
      spineX.push(x);
      spineY.push(y);

      const endFade = Math.pow(Math.sin(u * Math.PI), 0.85);
      // Fluted vertical curtain intensity folds
      const fold =
        0.3 +
        0.7 *
          Math.pow(
            0.5 +
              0.5 *
                Math.sin(u * 17.5 + elapsed * 0.7 + br.phase) *
                Math.cos(u * 9.2 - elapsed * 0.45 + cloud.waveSeed),
            1.25
          );
      const localA = opacity * branchFade * endFade * fold;
      if (localA < 0.018) continue;

      const localRayH = rayLen * (0.65 + 0.55 * fold) * (0.45 + 0.55 * endFade);
      const rayGrad = ctx.createLinearGradient(x, y + 4, x - sinT * localRayH * 0.28, y - localRayH);
      rayGrad.addColorStop(0, `rgba(${pal.edge[0]}, ${pal.edge[1]}, ${pal.edge[2]}, 0)`);
      rayGrad.addColorStop(0.11, `rgba(${pal.edge[0]}, ${pal.edge[1]}, ${pal.edge[2]}, ${(localA * 0.62).toFixed(3)})`);
      rayGrad.addColorStop(0.38, `rgba(${pal.mid[0]}, ${pal.mid[1]}, ${pal.mid[2]}, ${(localA * 0.3).toFixed(3)})`);
      rayGrad.addColorStop(0.76, `rgba(${pal.top[0]}, ${pal.top[1]}, ${pal.top[2]}, ${(localA * 0.22).toFixed(3)})`);
      rayGrad.addColorStop(1, `rgba(${pal.top[0]}, ${pal.top[1]}, ${pal.top[2]}, 0)`);

      ctx.strokeStyle = rayGrad;
      ctx.lineWidth = Math.max(4, (halfSpan * 2) / steps * 1.45);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y + 3);
      ctx.lineTo(x - sinT * localRayH * 0.28, y - localRayH);
      ctx.stroke();
    }

    // Crisp luminous lower emerald filament tracing the curtain base
    if (spineX.length > 2) {
      const xStart = spineX[0] ?? 0;
      const xEnd = spineX[spineX.length - 1] ?? width;
      const yStart = spineY[0] ?? cy;
      const yEnd = spineY[spineY.length - 1] ?? cy;
      const spineGrad = ctx.createLinearGradient(xStart, yStart, xEnd, yEnd);
      spineGrad.addColorStop(0, `rgba(${pal.edge[0]}, ${pal.edge[1]}, ${pal.edge[2]}, 0)`);
      spineGrad.addColorStop(0.25, `rgba(${pal.edge[0]}, ${pal.edge[1]}, ${pal.edge[2]}, ${(opacity * branchFade * 0.58).toFixed(3)})`);
      spineGrad.addColorStop(0.65, `rgba(${pal.mid[0]}, ${pal.mid[1]}, ${pal.mid[2]}, ${(opacity * branchFade * 0.45).toFixed(3)})`);
      spineGrad.addColorStop(1, `rgba(${pal.top[0]}, ${pal.top[1]}, ${pal.top[2]}, 0)`);

      ctx.strokeStyle = spineGrad;
      ctx.lineWidth = bIdx === 0 ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.moveTo(spineX[0] ?? 0, spineY[0] ?? 0);
      for (let i = 1; i < spineX.length - 1; i++) {
        const mx = ((spineX[i] ?? 0) + (spineX[i + 1] ?? 0)) * 0.5;
        const my = ((spineY[i] ?? 0) + (spineY[i + 1] ?? 0)) * 0.5;
        ctx.quadraticCurveTo(spineX[i] ?? 0, spineY[i] ?? 0, mx, my);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Generates a staggered (hex-interleaved) micro-dot field that activates around the cursor.
 */
export function createMagneticField(
  width: number,
  height: number
): MagneticDot[] {
  const spacing = width < 640 ? 34 : width < 1024 ? 28 : 24;
  const rowStep = spacing * 0.866;
  const cols = Math.ceil(width / spacing) + 2;
  const rows = Math.ceil(height / rowStep) + 2;
  const dots: MagneticDot[] = [];
  const jitter = spacing * 0.28;

  for (let row = 0; row < rows; row++) {
    const rowOffsetX = row % 2 === 1 ? spacing * 0.5 : 0;
    for (let col = 0; col < cols; col++) {
      const jx = (hash2D(col, row, 1) - 0.5) * 2 * jitter;
      const jy = (hash2D(col, row, 2) - 0.5) * 2 * jitter;
      const baseX = col * spacing + rowOffsetX + jx;
      const baseY = row * rowStep + jy;
      if (baseX < -12 || baseX > width + 12 || baseY < -12 || baseY > height + 12) {
        continue;
      }
      dots.push({
        baseX,
        baseY,
        x: baseX,
        y: baseY,
        seed: hash2D(col, row, 3),
      });
    }
  }
  return dots;
}

export function evaluateMagneticDot(
  dot: MagneticDot,
  fieldX: number,
  fieldY: number,
  ringRadius: number,
  ringWidth: number,
  activeStrength: number,
  time: number
): MagneticDotSample {
  const dx = dot.baseX - fieldX;
  const dy = dot.baseY - fieldY;
  const distSq = dx * dx + dy * dy;
  const maxReach = ringRadius + ringWidth * 1.6;

  if (distSq > maxReach * maxReach || activeStrength <= 0.01) {
    return {
      targetX: dot.baseX,
      targetY: dot.baseY,
      intensity: 0,
      radius: 0.8,
      colorStopT: 0,
    };
  }

  const dist = Math.sqrt(distSq) || 0.001;
  const cos = dx / dist;
  const sin = dy / dist;
  const angle = Math.atan2(dy, dx);

  const localRingR =
    ringRadius +
    Math.sin(angle * 2 + time * 0.9) * 22 +
    Math.cos(angle * 3 - time * 0.65) * 14;

  const delta = (dist - localRingR) / Math.max(ringWidth, 1);
  const ringWave = Math.exp(-(delta * delta) * 1.65);
  const innerSoft = smoothstep(16, 68, dist);
  const intensity = Math.max(
    0,
    Math.min(1, ringWave * innerSoft * activeStrength)
  );

  const push = intensity * (10 + dot.seed * 5);
  const targetX = dot.baseX + cos * push;
  const targetY = dot.baseY + sin * push;

  const radius = 0.8 + intensity * (0.85 + dot.seed * 0.6);
  const rawT = angle / (Math.PI * 2) + 0.5 + time * 0.055;
  const colorStopT = rawT - Math.floor(rawT);

  return {
    targetX,
    targetY,
    intensity,
    radius,
    colorStopT,
  };
}

function sampleRingColor(
  t: number,
  intensity: number,
  alpha: number
): string {
  const count = RING_PALETTE.length;
  const scaled = (((t % 1) + 1) % 1) * count;
  const i0 = Math.floor(scaled) % count;
  const i1 = (i0 + 1) % count;
  const frac = scaled - Math.floor(scaled);

  const c0 = RING_PALETTE[i0] ?? RESTING_RGB;
  const c1 = RING_PALETTE[i1] ?? RESTING_RGB;

  const vividR = c0[0] + (c1[0] - c0[0]) * frac;
  const vividG = c0[1] + (c1[1] - c0[1]) * frac;
  const vividB = c0[2] + (c1[2] - c0[2]) * frac;

  const mix = Math.min(1, Math.pow(intensity, 0.72));
  const r = Math.round(RESTING_RGB[0] + (vividR - RESTING_RGB[0]) * mix);
  const g = Math.round(RESTING_RGB[1] + (vividG - RESTING_RGB[1]) * mix);
  const b = Math.round(RESTING_RGB[2] + (vividB - RESTING_RGB[2]) * mix);

  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

/**
 * Computes vertical offset along a box's rounded top-corner arc at distance `edgeDist`
 * from the left or right edge so snow hugs the real curved border instead of floating in air.
 */
export function cornerArcOffsetY(edgeDist: number, radius: number): number {
  if (radius <= 0 || edgeDist >= radius) return 0;
  const clamped = Math.max(0, edgeDist);
  const dx = radius - clamped;
  return radius - Math.sqrt(Math.max(0, radius * radius - dx * dx));
}

/**
 * Pure 1D fluffy powder-snow heightmap initializer following the exact rounded-corner arc.
 * Steep outer corner slopes hold zero floating snow so flakes glide past naturally.
 */
export function createSnowLedgeState(
  left: number,
  top: number,
  width: number,
  radius: number,
  maxHeight: number,
  seedOffset = 0,
  binWidth = 2
): SnowLedgeState {
  const safeWidth = Math.max(24, width);
  const safeRadius = Math.min(safeWidth * 0.45, Math.max(0, radius));
  const cols = Math.max(4, Math.ceil(safeWidth / binWidth) + 1);
  const heights = new Float32Array(cols);
  const targetDrift = new Float32Array(cols);
  const envelope = new Float32Array(cols);
  const baseOffsetY = new Float32Array(cols);

  const dropOffInset = Math.max(4, safeRadius * 0.42);
  const shoulderEnd = Math.min(
    safeWidth * 0.36,
    Math.max(safeRadius * 1.9, dropOffInset + 32)
  );

  let startCol = cols - 1;
  let endCol = 0;

  for (let i = 0; i < cols; i++) {
    const x = Math.min(safeWidth, i * binWidth);
    const edgeDist = Math.min(x, safeWidth - x);
    baseOffsetY[i] = cornerArcOffsetY(edgeDist, safeRadius);

    if (edgeDist <= dropOffInset) {
      envelope[i] = 0;
      targetDrift[i] = 0;
      heights[i] = 0;
      continue;
    }

    if (i < startCol) startCol = i;
    if (i > endCol) endCol = i;

    // Steeper shoulder taper keeps both outer ends light so snow never piles heavily at corners
    const env = Math.pow(smoothstep(dropOffInset, shoulderEnd, edgeDist), 1.35);
    envelope[i] = env;

    // Fluffy organic snow silhouette: broad natural mounds + crisp fine powder micro-texture
    const u = x / safeWidth;
    const broadMounds =
      0.56 +
      0.17 * Math.sin(u * Math.PI * 3.1 + seedOffset) +
      0.12 * Math.sin(u * Math.PI * 6.7 + seedOffset * 1.8) +
      0.06 * Math.cos(u * Math.PI * 13.4 - seedOffset * 0.6);
    const powderTexture =
      0.045 * Math.sin(u * Math.PI * 29.0 + seedOffset * 2.3) +
      0.03 * Math.cos(u * Math.PI * 47.0 - seedOffset * 1.4);
    const drift =
      Math.max(0.2, Math.min(0.95, broadMounds + powderTexture)) *
      maxHeight *
      env;
    targetDrift[i] = drift;
    // Start at ~62% of full drift so accumulation unfolds visibly over a longer period
    heights[i] = drift * 0.62;
  }

  if (startCol > endCol) {
    startCol = 0;
    endCol = cols - 1;
  }

  return {
    left,
    top,
    width: safeWidth,
    radius: safeRadius,
    maxHeight,
    binWidth,
    heights,
    targetDrift,
    envelope,
    baseOffsetY,
    startCol,
    endCol,
    seedOffset,
  };
}

export function depositSnowOnLedge(
  ledge: SnowLedgeState,
  localX: number,
  amount: number
): void {
  const centerIdx = Math.round(localX / ledge.binWidth);
  const cols = ledge.heights.length;
  if (centerIdx < 0 || centerIdx >= cols) return;

  const spread = 5;
  const sigma2 = 2 * 2.5 * 2.5;

  for (let offset = -spread; offset <= spread; offset++) {
    const idx = centerIdx + offset;
    if (idx < 0 || idx >= cols) continue;
    const envVal = ledge.envelope[idx] ?? 0;
    if (envVal <= 0.001) continue;
    const weight = Math.exp(-(offset * offset) / sigma2);
    const curVal = ledge.heights[idx] ?? 0;
    const cap = ledge.maxHeight * envVal;
    // Quadratic envelope weight keeps outer ends thin so snow settles mainly toward the center
    const next = curVal + amount * weight * envVal * envVal;
    ledge.heights[idx] = next > cap ? cap : next;
  }
}

/**
 * Knocks snow off a ledge around `localX` on active user interaction
 * (mouse swipe, badge click, or form submit), emitting gravity falling chunks.
 */
export function shedSnowOnLedge(
  ledge: SnowLedgeState,
  localX: number,
  radiusPx: number,
  strength = 0.55
): ShedSpawnPoint[] {
  const centerIdx = Math.round(localX / ledge.binWidth);
  const spread = Math.max(2, Math.round(radiusPx / ledge.binWidth));
  const cols = ledge.heights.length;
  const sigma2 = Math.max(1, 2 * (spread * 0.52) * (spread * 0.52));
  const spawns: ShedSpawnPoint[] = [];

  for (let offset = -spread; offset <= spread; offset++) {
    const idx = centerIdx + offset;
    if (idx < 0 || idx >= cols) continue;
    const cur = ledge.heights[idx] ?? 0;
    if (cur <= 0.6) continue;

    const falloff = Math.exp(-(offset * offset) / sigma2);
    const removed = Math.min(cur, cur * strength * falloff);
    if (removed > 0.25) {
      ledge.heights[idx] = Math.max(0, cur - removed);
      if (offset % 3 === 0 && spawns.length < 8) {
        spawns.push({
          x: ledge.left + Math.min(ledge.width, idx * ledge.binWidth),
          y: ledge.top + (ledge.baseOffsetY[idx] ?? 0) - cur * 0.35,
          size: Math.max(1.4, Math.min(3.6, 1.3 + removed * 0.3)),
        });
      }
    }
  }
  return spawns;
}

/**
 * Slowly refills depleted snow columns back toward their natural drift over ~40-60s.
 */
export function refillSnowLedge(ledge: SnowLedgeState, dt: number): void {
  const h = ledge.heights;
  const targets = ledge.targetDrift;
  const rate = ledge.maxHeight > 16 ? 0.18 : 0.11;

  for (let i = 0; i < h.length; i++) {
    const cur = h[i] ?? 0;
    const target = targets[i] ?? 0;
    if (cur < target) {
      const deficitBoost =
        0.5 + ((target - cur) / Math.max(ledge.maxHeight, 1)) * 0.7;
      h[i] = Math.min(target, cur + rate * deficitBoost * dt);
    }
  }
}

/**
 * Conservative angle-of-repose relaxation keeps snow mounds naturally rounded
 * without leaking snow into zero-envelope corner zones.
 */
export function relaxSnowLedge(ledge: SnowLedgeState, dt: number): void {
  const h = ledge.heights;
  const env = ledge.envelope;
  const len = h.length;
  const maxSlope = 0.85;

  for (let i = ledge.startCol; i < ledge.endCol; i++) {
    if ((env[i] ?? 0) <= 0.001 || (env[i + 1] ?? 0) <= 0.001) continue;
    const hi = h[i] ?? 0;
    const hi1 = h[i + 1] ?? 0;
    const diff = hi - hi1;
    if (Math.abs(diff) > maxSlope) {
      const transfer = (diff - Math.sign(diff) * maxSlope) * 0.18;
      h[i] = hi - transfer;
      h[i + 1] = hi1 + transfer;
    }
  }

  for (let i = 0; i < len; i++) {
    const cap = ledge.maxHeight * (env[i] ?? 0);
    let val = h[i] ?? 0;
    if (val > cap * 0.96) {
      val = Math.max(cap * 0.75, val - 0.08 * dt);
    }
    if (val > cap) val = cap;
    if (val < 0) val = 0;
    h[i] = val;
  }
}

function resampleLedgeHeights(
  prev: SnowLedgeState | undefined,
  next: SnowLedgeState
): void {
  if (!prev || prev.heights.length < 2) return;
  const oldH = prev.heights;
  const oldMax = oldH.length - 1;
  const newLen = next.heights.length;
  for (let i = 0; i < newLen; i++) {
    const ratio = newLen > 1 ? i / (newLen - 1) : 0;
    const src = ratio * oldMax;
    const i0 = Math.floor(src);
    const i1 = Math.min(oldMax, i0 + 1);
    const f = src - i0;
    const blended = (oldH[i0] ?? 0) * (1 - f) + (oldH[i1] ?? 0) * f;
    const cap = next.maxHeight * (next.envelope[i] ?? 0);
    next.heights[i] = Math.min(cap, Math.max(0, blended));
  }
}

function createFlake(
  width: number,
  height: number,
  randomY: boolean
): Snowflake {
  const roll = Math.random();
  const depth = roll < 0.35 ? 0 : roll < 0.78 ? 1 : 2;
  const r =
    depth === 0
      ? 0.75 + Math.random() * 0.65
      : depth === 1
        ? 1.15 + Math.random() * 0.8
        : 1.6 + Math.random() * 1.0;
  const vy =
    depth === 0
      ? 14 + Math.random() * 10
      : depth === 1
        ? 22 + Math.random() * 14
        : 32 + Math.random() * 18;
  const alpha =
    depth === 0
      ? 0.18 + Math.random() * 0.18
      : depth === 1
        ? 0.38 + Math.random() * 0.24
        : 0.62 + Math.random() * 0.26;

  // Gently keep most snowfall away from the far outer 6% left/right viewport edges
  const u = Math.random();
  const biasedX = (0.04 + 0.92 * (0.5 + (u - 0.5) * (0.76 + 0.24 * Math.random()))) * width;

  return {
    x: biasedX,
    y: randomY ? Math.random() * height : -4 - Math.random() * 44,
    r,
    vy,
    vxBase: 3 + Math.random() * 6,
    swayAmp: 6 + Math.random() * 10,
    swayFreq: 0.4 + Math.random() * 0.65,
    phase: Math.random() * Math.PI * 2,
    alpha,
    depth,
  };
}

function drawMagneticField(
  ctx: CanvasRenderingContext2D,
  dots: MagneticDot[],
  fieldX: number,
  fieldY: number,
  ringRadius: number,
  ringWidth: number,
  activeStrength: number,
  time: number,
  dt: number
): void {
  const spring = 1 - Math.exp(-8.5 * dt);
  const activeSamples: Array<{ x: number; y: number; sample: MagneticDotSample }> = [];

  // Very subtle resting night-sky micro-dust so aurora & snow stay clean
  ctx.fillStyle = "rgba(148, 178, 210, 0.055)";
  ctx.beginPath();

  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    if (!dot) continue;

    const sample = evaluateMagneticDot(
      dot,
      fieldX,
      fieldY,
      ringRadius,
      ringWidth,
      activeStrength,
      time
    );

    if (sample.intensity < 0.015) {
      if (
        Math.abs(dot.x - dot.baseX) > 0.05 ||
        Math.abs(dot.y - dot.baseY) > 0.05
      ) {
        dot.x += (dot.baseX - dot.x) * spring;
        dot.y += (dot.baseY - dot.y) * spring;
      } else {
        dot.x = dot.baseX;
        dot.y = dot.baseY;
      }

      ctx.moveTo(dot.x + 0.8, dot.y);
      ctx.arc(dot.x, dot.y, 0.8, 0, Math.PI * 2);
      continue;
    }

    dot.x += (sample.targetX - dot.x) * spring;
    dot.y += (sample.targetY - dot.y) * spring;
    activeSamples.push({ x: dot.x, y: dot.y, sample });
  }

  ctx.fill();

  for (let i = 0; i < activeSamples.length; i++) {
    const item = activeSamples[i];
    if (!item) continue;
    const { x, y, sample } = item;
    const alpha = 0.07 + sample.intensity * 0.36;
    ctx.fillStyle = sampleRingColor(sample.colorStopT, sample.intensity, alpha);
    ctx.beginPath();
    ctx.arc(x, y, sample.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Renders soft powdery 3D snow caps matching the reference frosted glass look:
 * hugs exact rounded corners, organic lumpy powder silhouette (no hard stroke outline),
 * soft snow-frost feathering into the card top rim.
 */
function drawSnowLedge(
  ctx: CanvasRenderingContext2D,
  ledge: SnowLedgeState
): void {
  const {
    left,
    top,
    width,
    binWidth,
    heights,
    envelope,
    baseOffsetY,
    startCol,
    endCol,
    maxHeight,
    seedOffset,
  } = ledge;
  const cols = heights.length;
  if (cols < 3 || endCol - startCol < 2) return;

  const isPrimary = maxHeight > 16;
  const maxOverhang = isPrimary ? 5.5 : 2.6;
  const colX = (idx: number) => left + Math.min(width, idx * binWidth);
  const colSurfaceY = (idx: number) => top + (baseOffsetY[idx] ?? 0) + 1.4;

  const buildPath = () => {
    ctx.beginPath();
    const sIdx = Math.max(0, startCol - 1);
    const eIdx = Math.min(cols - 1, endCol + 1);
    ctx.moveTo(colX(sIdx), colSurfaceY(sIdx) + 1);

    for (let i = sIdx; i < eIdx; i++) {
      const x0 = colX(i);
      const y0 = colSurfaceY(i) - (heights[i] ?? 0);
      const x1 = colX(i + 1);
      const y1 = colSurfaceY(i + 1) - (heights[i + 1] ?? 0);
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
    }

    ctx.lineTo(colX(eIdx), colSurfaceY(eIdx) + 1);

    // Soft organic draped lip melting gently into the frosted upper border
    for (let i = eIdx; i >= sIdx; i--) {
      const x = colX(i);
      const u = width > 0 ? (x - left) / width : 0.5;
      const env = envelope[i] ?? 0;
      const fill = Math.min(1, (heights[i] ?? 0) / Math.max(maxHeight * 0.4, 1));
      const waveLip =
        0.55 +
        0.28 * Math.sin(u * Math.PI * (isPrimary ? 10.2 : 5.2) + seedOffset) +
        0.17 * Math.cos(u * Math.PI * 19.6 - seedOffset);
      const dip = maxOverhang * fill * env * waveLip;
      ctx.lineTo(x, colSurfaceY(i) + dip);
    }
    ctx.closePath();
  };

  ctx.save();

  // Pass 1: Soft powdery shadow + main snow body (matte powder gradient, no plastic outline)
  buildPath();
  ctx.shadowColor = "rgba(5, 14, 30, 0.55)";
  ctx.shadowBlur = isPrimary ? 11 : 6;
  ctx.shadowOffsetY = isPrimary ? 4 : 2;
  const bodyGrad = ctx.createLinearGradient(
    0,
    top - maxHeight,
    0,
    top + maxOverhang + 6
  );
  bodyGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
  bodyGrad.addColorStop(0.42, "rgba(236, 246, 255, 0.96)");
  bodyGrad.addColorStop(0.75, "rgba(182, 212, 236, 0.92)");
  bodyGrad.addColorStop(1, "rgba(116, 162, 198, 0.72)");
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Pass 2: Soft powdery volume depth + fine snow-fluff shading clipped inside snow mass
  ctx.shadowColor = "transparent";
  ctx.save();
  buildPath();
  ctx.clip();

  // Broad natural backlit snow clouds inside the ridge (irregular spacing — zero striping)
  const spanCols = Math.max(1, endCol - startCol);
  const puffs = isPrimary ? 9 : 4;
  for (let p = 0; p < puffs; p++) {
    const jitter = (p + 0.28 + 0.44 * hash2D(p, 7, seedOffset)) / puffs;
    const colIdx = Math.min(
      endCol,
      Math.max(startCol, Math.round(startCol + jitter * spanCols))
    );
    const h = heights[colIdx] ?? 0;
    if (h < 2.4) continue;

    const px = colX(colIdx);
    const py = colSurfaceY(colIdx) - h * (0.45 + 0.2 * hash2D(p, 3, seedOffset));
    const rx = (isPrimary ? 24 : 13) + hash2D(p, 9, seedOffset) * (isPrimary ? 20 : 8);
    const ry = Math.max(4, h * 0.72);

    const g = ctx.createRadialGradient(
      px - rx * 0.12,
      py - ry * 0.3,
      ry * 0.08,
      px,
      py + ry * 0.16,
      rx
    );
    g.addColorStop(0, "rgba(255, 255, 255, 0.78)");
    g.addColorStop(0.55, "rgba(220, 238, 252, 0.25)");
    g.addColorStop(1, "rgba(108, 158, 198, 0)");

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep cool-blue underside shadow so snow looks thick and seated onto the frosted rim
  const underGrad = ctx.createLinearGradient(0, top - 2, 0, top + maxOverhang + 9);
  underGrad.addColorStop(0, "rgba(96, 150, 194, 0)");
  underGrad.addColorStop(0.65, "rgba(72, 126, 174, 0.34)");
  underGrad.addColorStop(1, "rgba(42, 86, 132, 0.56)");
  ctx.fillStyle = underGrad;
  ctx.fillRect(left, top - 2, width, maxOverhang + 15);
  ctx.restore();

  ctx.restore();
}

export function WinterSnowBackdrop({
  containerRef,
  enabled = true,
}: WinterSnowBackdropProps) {
  const auroraCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const auroraCanvas = auroraCanvasRef.current;
    const bgCanvas = bgCanvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    if (!container || !auroraCanvas || !bgCanvas || !fgCanvas) return;

    const auroraCtx = auroraCanvas.getContext("2d");
    const bgCtx = bgCanvas.getContext("2d");
    const fgCtx = fgCanvas.getContext("2d");
    if (!auroraCtx || !bgCtx || !fgCtx) return;

    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    let prefersReducedMotion = reducedMotionQuery.matches;

    let width = container.clientWidth;
    let height = container.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Sharper 0.55x resolution preserves crisp branching aurora filaments & vertical rays
    const AURORA_SCALE = 0.55;
    let auroraW = Math.max(64, Math.floor(width * AURORA_SCALE));
    let auroraH = Math.max(64, Math.floor(height * AURORA_SCALE));

    const ledges = new Map<HTMLElement, SnowLedgeState>();
    const auroraClouds: AuroraCloud[] = [
      createAuroraCloud(1, "mid"),
      createAuroraCloud(0, "entering"),
      createAuroraCloud(2, "hidden"),
    ];
    let dots: MagneticDot[] = [];
    let flakes: Snowflake[] = [];
    const shedChunks: ShedChunk[] = [];
    const sparks: LandingSpark[] = [];

    let pointerActive = false;
    let pointerX = width * 0.52;
    let pointerY = height * 0.48;
    let lastPointerX = pointerX;
    let lastPointerY = pointerY;
    let pointerSpeed = 0;
    let fieldX = pointerX;
    let fieldY = pointerY;
    let ringStrength = 0.45;
    let lastSwipeShedAt = 0;

    let windOffset = 0;
    let windTarget = 0;
    let frameCount = 0;
    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    function pushShedChunks(spawns: ShedSpawnPoint[], pushVx = 0): void {
      for (const sp of spawns) {
        if (shedChunks.length >= 90) shedChunks.shift();
        shedChunks.push({
          x: sp.x + (Math.random() - 0.5) * 6,
          y: sp.y + (Math.random() - 0.5) * 3,
          vx: pushVx * 0.15 + (Math.random() - 0.5) * 58,
          vy: -16 + Math.random() * 44,
          r: sp.size,
          alpha: 0.82 + Math.random() * 0.16,
          life: 0,
          maxLife: 1.05 + Math.random() * 0.75,
        });
      }
    }

    function shedEntireLedge(el: HTMLElement, strength = 0.42): void {
      const ledge = ledges.get(el);
      if (!ledge) return;
      const taps = ledge.maxHeight > 16 ? 5 : 3;
      for (let t = 0; t < taps; t++) {
        const localX = ((t + 0.5) / taps) * ledge.width;
        const spawns = shedSnowOnLedge(ledge, localX, ledge.width * 0.16, strength);
        pushShedChunks(spawns, (Math.random() - 0.5) * 54);
      }
    }

    function syncCanvasSize() {
      if (
        !container ||
        !auroraCanvas ||
        !bgCanvas ||
        !fgCanvas ||
        !auroraCtx ||
        !bgCtx ||
        !fgCtx
      ) {
        return;
      }
      width = container.clientWidth;
      height = container.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      auroraW = Math.max(64, Math.floor(width * AURORA_SCALE));
      auroraH = Math.max(64, Math.floor(height * AURORA_SCALE));
      auroraCanvas.width = auroraW;
      auroraCanvas.height = auroraH;
      auroraCanvas.style.width = `${width}px`;
      auroraCanvas.style.height = `${height}px`;

      for (const canvas of [bgCanvas, fgCanvas]) {
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      dots = createMagneticField(width, height);

      if (!pointerActive) {
        fieldX = width * 0.52;
        fieldY = height * 0.48;
      }

      // Calm, realistic snowfall density (not a noisy blizzard)
      const targetCount = width < 640 ? 16 : width < 1024 ? 26 : 38;
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () =>
          createFlake(width, height, true)
        );
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) {
          flakes.push(createFlake(width, height, true));
        }
      } else if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }
    }

    function syncLedges() {
      if (!container) return;
      const rootRect = container.getBoundingClientRect();
      const elements = Array.from(
        container.querySelectorAll<HTMLElement>("[data-snow-ledge]")
      );
      const activeSet = new Set(elements);

      for (const key of ledges.keys()) {
        if (!activeSet.has(key)) ledges.delete(key);
      }

      elements.forEach((el, index) => {
        const rect = el.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 10) {
          ledges.delete(el);
          return;
        }
        const kind = el.dataset.snowLedge;
        const maxHeight = kind === "primary" ? 21 : 11.5;
        const style = window.getComputedStyle(el);
        const radius = parseFloat(style.borderTopLeftRadius) || 14;
        const next = createSnowLedgeState(
          rect.left - rootRect.left,
          rect.top - rootRect.top,
          rect.width,
          radius,
          maxHeight,
          index * 2.17 + 0.6
        );
        resampleLedgeHeights(ledges.get(el), next);
        ledges.set(el, next);
      });
    }

    function syncLedgePositionsOnly() {
      if (!container) return;
      const rootRect = container.getBoundingClientRect();
      for (const [el, ledge] of ledges.entries()) {
        const rect = el.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 10) continue;
        const nextLeft = rect.left - rootRect.left;
        const nextTop = rect.top - rootRect.top;
        if (Math.abs(nextLeft - ledge.left) > 0.5 || Math.abs(nextTop - ledge.top) > 0.5) {
          ledge.left = nextLeft;
          ledge.top = nextTop;
        }
        if (Math.abs(rect.width - ledge.width) > 1.5) {
          syncLedges();
          return;
        }
      }
    }
    function renderStaticFrame() {
      if (!auroraCtx || !bgCtx || !fgCtx) return;
      syncLedgePositionsOnly();
      auroraCtx.clearRect(0, 0, auroraW, auroraH);
      bgCtx.clearRect(0, 0, width, height);
      fgCtx.clearRect(0, 0, width, height);

      const calmCloud = auroraClouds[0];
      if (calmCloud) {
        drawAuroraCloud(auroraCtx, calmCloud, 0.56, auroraW, auroraH, 1.2);
      }
      drawMagneticField(
        bgCtx,
        dots,
        width * 0.54,
        height * 0.48,
        Math.min(width, height) * 0.24,
        84,
        0.32,
        0.6,
        1
      );
      for (const ledge of ledges.values()) {
        drawSnowLedge(fgCtx, ledge);
      }
    }

    function tick(now: number) {
      if (!auroraCtx || !bgCtx || !fgCtx) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;
      frameCount += 1;

      windOffset += (windTarget - windOffset) * Math.min(1, dt * 2.2);
      windTarget *= Math.pow(0.25, dt);
      pointerSpeed *= Math.pow(0.08, dt);

      // 1. Branching aurora curtains (every 2nd frame for low CPU)
      if (frameCount % 2 === 1) {
        auroraCtx.clearRect(0, 0, auroraW, auroraH);
        for (let c = 0; c < auroraClouds.length; c++) {
          const cloud = auroraClouds[c];
          if (!cloud) continue;
          const opacity = advanceAuroraCloud(cloud, dt * 2, c);
          if (opacity > 0.008) {
            drawAuroraCloud(auroraCtx, cloud, opacity, auroraW, auroraH, elapsed);
          }
        }
      }

      // 2. Cursor-reactive micro-dot field
      const idleX = width * (0.52 + Math.sin(elapsed * 0.32) * 0.14);
      const idleY = height * (0.48 + Math.cos(elapsed * 0.24) * 0.11);
      const targetX = pointerActive ? pointerX : idleX;
      const targetY = pointerActive ? pointerY : idleY;
      const followEase = 1 - Math.exp(-(pointerActive ? 5.6 : 1.8) * dt);

      fieldX += (targetX - fieldX) * followEase;
      fieldY += (targetY - fieldY) * followEase;

      const targetStrength = pointerActive ? 0.85 : 0.35;
      ringStrength +=
        (targetStrength - ringStrength) * (1 - Math.exp(-3.4 * dt));

      const baseRadius = Math.min(width, height) * (width < 640 ? 0.28 : 0.21);
      const speedExpand = Math.min(68, pointerSpeed * 0.065);
      const breathe = Math.sin(elapsed * 1.15) * 12;
      const ringRadius = Math.max(105, baseRadius + speedExpand + breathe);
      const ringWidth = width < 640 ? 64 : 84;

      bgCtx.clearRect(0, 0, width, height);
      fgCtx.clearRect(0, 0, width, height);

      drawMagneticField(
        bgCtx,
        dots,
        fieldX,
        fieldY,
        ringRadius,
        ringWidth,
        ringStrength,
        elapsed,
        dt
      );

      // 3. Calm falling snowflakes + ledge collisions
      const ledgeList = Array.from(ledges.values());

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!f) continue;
        const prevY = f.y;
        const sway = Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp;
        const vx = f.vxBase + sway + windOffset * (0.45 + f.depth * 0.3);

        f.x += vx * dt;
        f.y += f.vy * dt;

        if (f.x > width + 10) f.x = -8;
        if (f.x < -10) f.x = width + 8;

        let landed = false;
        if (f.depth >= 1) {
          for (let l = 0; l < ledgeList.length; l++) {
            const ledge = ledgeList[l];
            if (!ledge) continue;
            const localX = f.x - ledge.left;
            const col = Math.round(localX / ledge.binWidth);
            if (col >= ledge.startCol && col <= ledge.endCol) {
              const surfaceY =
                ledge.top +
                (ledge.baseOffsetY[col] ?? 0) +
                1.4 -
                (ledge.heights[col] ?? 0);
              if (prevY <= surfaceY + 4 && f.y >= surfaceY) {
                depositSnowOnLedge(
                  ledge,
                  localX,
                  f.r * (ledge.maxHeight > 16 ? 0.14 : 0.09)
                );
                if (sparks.length < 18) {
                  sparks.push({
                    x: f.x,
                    y: surfaceY,
                    life: 0,
                    maxLife: 0.24,
                    r: f.r * 1.1,
                  });
                }
                flakes[i] = createFlake(width, height, false);
                landed = true;
                break;
              }
            }
          }
        }

        if (landed) continue;

        if (f.y > height + 8) {
          flakes[i] = createFlake(width, height, false);
          continue;
        }

        bgCtx.beginPath();
        bgCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        bgCtx.fillStyle = `rgba(241, 248, 255, ${f.alpha.toFixed(3)})`;
        bgCtx.fill();
      }

      // Keep snowbanks tightly locked to DOM ledges even if sibling layout shifts
      if (frameCount % 10 === 0) {
        syncLedgePositionsOnly();
      }

      // 4. Organic refill, gentle relaxation (zero auto-leaking), and fluffy snow rendering
      const shouldRelax = frameCount % 3 === 0;
      for (let l = 0; l < ledgeList.length; l++) {
        const ledge = ledgeList[l];
        if (!ledge) continue;
        refillSnowLedge(ledge, dt);
        if (shouldRelax) relaxSnowLedge(ledge, dt * 3);
        drawSnowLedge(fgCtx, ledge);
      }

      // 5. Gravity-driven falling snow clumps (only emitted on user interaction!)
      for (let s = shedChunks.length - 1; s >= 0; s--) {
        const ch = shedChunks[s];
        if (!ch) continue;
        ch.life += dt;
        ch.vy += 460 * dt;
        ch.vx *= Math.pow(0.55, dt);
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;

        if (ch.life >= ch.maxLife || ch.y > height + 16) {
          shedChunks.splice(s, 1);
          continue;
        }
        const fade = Math.max(0, 1 - Math.pow(ch.life / ch.maxLife, 1.8));
        fgCtx.beginPath();
        fgCtx.arc(ch.x, ch.y, ch.r, 0, Math.PI * 2);
        fgCtx.fillStyle = `rgba(242, 249, 255, ${(ch.alpha * fade).toFixed(3)})`;
        fgCtx.fill();
      }

      // 6. Subtle snow landing sparkles
      for (let s = sparks.length - 1; s >= 0; s--) {
        const sp = sparks[s];
        if (!sp) continue;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(s, 1);
          continue;
        }
        const t = sp.life / sp.maxLife;
        fgCtx.beginPath();
        fgCtx.arc(sp.x, sp.y - t * 2.2, sp.r * (1 + t * 0.6), 0, Math.PI * 2);
        fgCtx.fillStyle = `rgba(255, 255, 255, ${((1 - t) * 0.42).toFixed(3)})`;
        fgCtx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    }

    syncCanvasSize();
    syncLedges();
    void document.fonts?.ready.then(() => {
      syncLedges();
      if (!enabled || prefersReducedMotion) renderStaticFrame();
    });

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
      syncLedges();
      if (!enabled || prefersReducedMotion) {
        renderStaticFrame();
      }
    });
    resizeObserver.observe(container);
    const observedParents = new Set<Element>();
    container
      .querySelectorAll<HTMLElement>("[data-snow-ledge]")
      .forEach((el) => {
        resizeObserver.observe(el);
        const parent = el.offsetParent;
        if (parent && parent !== container && !observedParents.has(parent)) {
          observedParents.add(parent);
          resizeObserver.observe(parent);
        }
      });

    const handleResize = () => {
      syncCanvasSize();
      syncLedges();
      if (!enabled || prefersReducedMotion) {
        renderStaticFrame();
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (width <= 0 || e.pointerType === "touch") return;
      const rootRect = container.getBoundingClientRect();
      const nx = e.clientX - rootRect.left;
      const ny = e.clientY - rootRect.top;
      const moveVx = nx - lastPointerX;
      const moveDist = Math.hypot(moveVx, ny - lastPointerY);
      pointerSpeed = Math.min(1200, pointerSpeed * 0.55 + moveDist * 14);
      lastPointerX = nx;
      lastPointerY = ny;
      pointerX = nx;
      pointerY = ny;
      pointerActive = true;

      const norm = (nx / width - 0.5) * 2;
      windTarget = norm * 14;

      if (enabled && !prefersReducedMotion && moveDist > 2.5) {
        const nowMs = performance.now();
        if (nowMs - lastSwipeShedAt > 48) {
          for (const ledge of ledges.values()) {
            const localX = nx - ledge.left;
            const inX = localX >= -6 && localX <= ledge.width + 6;
            const inY =
              ny >= ledge.top - ledge.maxHeight - 10 && ny <= ledge.top + 16;
            if (inX && inY) {
              lastSwipeShedAt = nowMs;
              const strength = Math.min(0.6, 0.24 + moveDist * 0.014);
              const spawns = shedSnowOnLedge(
                ledge,
                Math.max(0, Math.min(ledge.width, localX)),
                ledge.maxHeight > 16 ? 26 : 18,
                strength
              );
              pushShedChunks(spawns, moveVx * 8);
              break;
            }
          }
        }
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!enabled || prefersReducedMotion) return;
      const target = e.target as HTMLElement | null;
      const badgeEl = target?.closest<HTMLElement>("[data-snow-ledge='badge']");
      if (badgeEl) {
        shedEntireLedge(badgeEl, 0.58);
      }
    };

    const handleCustomShed = (event: Event) => {
      if (!enabled || prefersReducedMotion) return;
      const custom = event as CustomEvent<{ kind?: string; strength?: number }>;
      const kind = custom.detail?.kind ?? "primary";
      const strength =
        custom.detail?.strength ?? (kind === "primary" ? 0.36 : 0.55);
      for (const el of ledges.keys()) {
        if (el.dataset.snowLedge === kind) {
          shedEntireLedge(el, strength);
        }
      }
    };

    const handleCustomBurst = (event: Event) => {
      if (!enabled || prefersReducedMotion) return;
      const custom = event as CustomEvent<{
        clientX: number;
        clientY: number;
        vx?: number;
        vy?: number;
        count?: number;
        spreadX?: number;
      }>;
      const d = custom.detail;
      if (!d) return;
      const rootRect = container.getBoundingClientRect();
      const baseX = d.clientX - rootRect.left;
      const baseY = d.clientY - rootRect.top;
      const count = Math.min(18, Math.max(2, d.count ?? 8));
      const spreadX = d.spreadX ?? 34;
      const baseVx = d.vx ?? 0;
      const baseVy = d.vy ?? -10;

      for (let i = 0; i < count; i++) {
        if (shedChunks.length >= 110) shedChunks.shift();
        shedChunks.push({
          x: baseX + (Math.random() - 0.5) * spreadX,
          y: baseY + (Math.random() - 0.5) * 6,
          vx: baseVx + (Math.random() - 0.5) * 75,
          vy: baseVy - 14 + Math.random() * 48,
          r: 1.4 + Math.random() * 2.1,
          alpha: 0.8 + Math.random() * 0.18,
          life: 0,
          maxLife: 0.95 + Math.random() * 0.75,
        });
      }
    };

    const handlePointerLeave = () => {
      pointerActive = false;
    };

    const handleVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (enabled && !prefersReducedMotion && !rafId) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleReducedMotion = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (!enabled || prefersReducedMotion) {
        renderStaticFrame();
      } else {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    container.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("winter:shed", handleCustomShed);
    window.addEventListener("winter:burst", handleCustomBurst);
    document.addEventListener("pointerleave", handlePointerLeave);
    document.addEventListener("visibilitychange", handleVisibility);
    reducedMotionQuery.addEventListener("change", handleReducedMotion);

    if (!enabled || prefersReducedMotion) {
      renderStaticFrame();
    } else {
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("winter:shed", handleCustomShed);
      window.removeEventListener("winter:burst", handleCustomBurst);
      document.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedMotionQuery.removeEventListener("change", handleReducedMotion);
    };
  }, [containerRef, enabled]);

  return (
    <>
      <canvas
        ref={auroraCanvasRef}
        aria-hidden="true"
        className="winter-aurora-canvas pointer-events-none absolute inset-0 z-0"
      />
      <canvas
        ref={bgCanvasRef}
        aria-hidden="true"
        className="winter-snow-canvas pointer-events-none absolute inset-0 z-0"
      />
      <canvas
        ref={fgCanvasRef}
        aria-hidden="true"
        className="winter-snow-canvas pointer-events-none absolute inset-0 z-30"
      />
    </>
  );
}

export interface IceCrackSegment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  width: number;
  alpha: number;
}

/**
 * Generates deterministic branched jagged glacial fracture paths from perimeter stress origins.
 */
export function generateIceCrackSegments(
  width: number,
  height: number
): IceCrackSegment[] {
  const segments: IceCrackSegment[] = [];
  let state = 48271;
  const nextRand = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };

  const growCrack = (
    x: number,
    y: number,
    angle: number,
    length: number,
    lineWidth: number,
    depth: number,
    alpha: number
  ) => {
    if (depth <= 0 || length < 5 || lineWidth < 0.28) return;
    const steps = Math.max(2, Math.min(6, Math.round(length / 9)));
    const stepLen = length / steps;
    let cx = x;
    let cy = y;
    let curAngle = angle;

    for (let s = 0; s < steps; s++) {
      curAngle += (nextRand() - 0.5) * 0.52;
      const nx = cx + Math.cos(curAngle) * stepLen;
      const ny = cy + Math.sin(curAngle) * stepLen;
      const t = 1 - s / steps;
      segments.push({
        x0: cx,
        y0: cy,
        x1: nx,
        y1: ny,
        width: lineWidth * (0.45 + 0.55 * t),
        alpha: alpha * (0.32 + 0.68 * t),
      });

      // Spawn sharp angled sub-fractures at crystal fork junctions
      if (depth > 1 && s > 0 && nextRand() < 0.52) {
        const side = nextRand() > 0.5 ? 1 : -1;
        growCrack(
          nx,
          ny,
          curAngle + side * (0.42 + nextRand() * 0.58),
          length * (0.42 + nextRand() * 0.28),
          lineWidth * 0.64,
          depth - 1,
          alpha * 0.78
        );
      }

      cx = nx;
      cy = ny;
    }
  };

  // Perimeter stress origins: densest in frozen top corners, lighter on sides and bottom corners
  const origins: Array<{
    x: number;
    y: number;
    angle: number;
    len: number;
    w: number;
    depth: number;
    a: number;
  }> = [
    // Top-left frozen corner block
    { x: 6, y: 12, angle: 0.68, len: 52, w: 1.25, depth: 3, a: 0.85 },
    { x: 24, y: 3, angle: 1.12, len: 42, w: 1.05, depth: 3, a: 0.78 },
    { x: 3, y: 34, angle: 0.28, len: 38, w: 0.95, depth: 2, a: 0.72 },
    { x: 52, y: 2, angle: 1.38, len: 28, w: 0.8, depth: 2, a: 0.62 },
    // Top-right frozen corner block
    { x: width - 6, y: 12, angle: Math.PI - 0.68, len: 54, w: 1.25, depth: 3, a: 0.85 },
    { x: width - 26, y: 3, angle: Math.PI - 1.08, len: 44, w: 1.05, depth: 3, a: 0.78 },
    { x: width - 3, y: 36, angle: Math.PI - 0.3, len: 38, w: 0.95, depth: 2, a: 0.72 },
    { x: width - 56, y: 2, angle: Math.PI - 1.35, len: 28, w: 0.8, depth: 2, a: 0.62 },
    // Upper edge frost fractures
    { x: width * 0.34, y: 2, angle: 1.48, len: 22, w: 0.75, depth: 2, a: 0.52 },
    { x: width * 0.66, y: 2, angle: 1.66, len: 24, w: 0.75, depth: 2, a: 0.52 },
    // Left & right side ice crust fractures
    { x: 2, y: height * 0.34, angle: 0.18, len: 26, w: 0.8, depth: 2, a: 0.58 },
    { x: 2, y: height * 0.68, angle: -0.22, len: 24, w: 0.75, depth: 2, a: 0.52 },
    { x: width - 2, y: height * 0.38, angle: Math.PI - 0.2, len: 26, w: 0.8, depth: 2, a: 0.58 },
    { x: width - 2, y: height * 0.7, angle: Math.PI + 0.18, len: 24, w: 0.75, depth: 2, a: 0.52 },
    // Bottom-left & bottom-right ice corners
    { x: 8, y: height - 10, angle: -0.68, len: 40, w: 1.05, depth: 3, a: 0.72 },
    { x: 30, y: height - 2, angle: -1.18, len: 28, w: 0.8, depth: 2, a: 0.6 },
    { x: width - 8, y: height - 10, angle: -Math.PI + 0.68, len: 42, w: 1.05, depth: 3, a: 0.72 },
    { x: width - 32, y: height - 2, angle: -Math.PI + 1.16, len: 28, w: 0.8, depth: 2, a: 0.6 },
  ];

  for (const o of origins) {
    growCrack(o.x, o.y, o.angle, o.len, o.w, o.depth, o.a);
  }

  return segments;
}

/**
 * Static HiDPI Canvas overlay (draws once per mount/resize — zero per-frame CPU cost)
 * rendering solid faceted glacial ice crust, paired 3D cleavage cracks, and hoarfrost shards
 * strictly along the auth card's frozen perimeter & corners (no milky light glow).
 */
export function FrostedIceFrame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (w < 40 || h < 40) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      let seed = 918273;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      // 1. Faceted frozen ice blocks & crystalline shards along the outer rim (thickest in corners)
      const drawIceShard = (cx: number, cy: number, rx: number, ry: number, rot: number, alpha: number) => {
        const sides = 4 + Math.floor(rand() * 3);
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
          const a = rot + (i / sides) * Math.PI * 2 + (rand() - 0.5) * 0.45;
          const rScale = 0.62 + rand() * 0.55;
          const px = cx + Math.cos(a) * rx * rScale;
          const py = cy + Math.sin(a) * ry * rScale;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        // Mix translucent glacial teal, pale ice, and dark refractive crystal facets
        const tone = rand();
        if (tone < 0.35) {
          ctx.fillStyle = `rgba(186, 232, 255, ${(alpha * 0.42).toFixed(3)})`;
        } else if (tone < 0.72) {
          ctx.fillStyle = `rgba(92, 168, 218, ${(alpha * 0.38).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(12, 34, 62, ${(alpha * 0.55).toFixed(3)})`;
        }
        ctx.fill();

        // Crisp bevel facet edge
        ctx.strokeStyle =
          tone < 0.55
            ? `rgba(220, 245, 255, ${(alpha * 0.46).toFixed(3)})`
            : `rgba(6, 18, 36, ${(alpha * 0.52).toFixed(3)})`;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      };

      // Heavy frozen ice clusters at the 4 corners (strongest at top-left & top-right under snow)
      const corners = [
        { x: 0, y: 0, count: 28, spreadX: 66, spreadY: 54, strength: 0.72 },
        { x: w, y: 0, count: 28, spreadX: 66, spreadY: 54, strength: 0.72 },
        { x: 0, y: h, count: 16, spreadX: 48, spreadY: 42, strength: 0.48 },
        { x: w, y: h, count: 16, spreadX: 48, spreadY: 42, strength: 0.48 },
      ];
      for (const c of corners) {
        const dirX = c.x === 0 ? 1 : -1;
        const dirY = c.y === 0 ? 1 : -1;
        for (let i = 0; i < c.count; i++) {
          const distT = Math.pow(rand(), 1.65);
          const sx = c.x + dirX * distT * c.spreadX;
          const sy = c.y + dirY * Math.pow(rand(), 1.55) * c.spreadY;
          const fade = (1 - distT * 0.8) * c.strength;
          drawIceShard(sx, sy, 5 + rand() * 11, 4 + rand() * 9, rand() * Math.PI, fade);
        }
      }

      // Narrow encrusted ice facets along top, bottom, left, right borders
      for (let x = 22; x < w - 22; x += 14) {
        drawIceShard(x + (rand() - 0.5) * 6, 3 + rand() * 9, 6 + rand() * 7, 3 + rand() * 4, rand() * Math.PI, 0.46);
        drawIceShard(x + (rand() - 0.5) * 6, h - 2 - rand() * 6, 5 + rand() * 6, 2.5 + rand() * 3.5, rand() * Math.PI, 0.28);
      }
      for (let y = 28; y < h - 28; y += 16) {
        drawIceShard(3 + rand() * 7, y + (rand() - 0.5) * 6, 3.5 + rand() * 4.5, 6 + rand() * 7, rand() * Math.PI, 0.34);
        drawIceShard(w - 3 - rand() * 7, y + (rand() - 0.5) * 6, 3.5 + rand() * 4.5, 6 + rand() * 7, rand() * Math.PI, 0.34);
      }

      // 2. Paired 3D cracked-ice fracture lines (dark cleavage shadow + bright ice refraction)
      const cracks = generateIceCrackSegments(w, h);
      ctx.lineCap = "round";

      // Dark fissure depth shadow pass
      for (let i = 0; i < cracks.length; i++) {
        const seg = cracks[i];
        if (!seg) continue;
        ctx.strokeStyle = `rgba(3, 10, 24, ${(seg.alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = seg.width * 1.35;
        ctx.beginPath();
        ctx.moveTo(seg.x0 + 0.9, seg.y0 + 1.0);
        ctx.lineTo(seg.x1 + 0.9, seg.y1 + 1.0);
        ctx.stroke();
      }

      // Crisp bright refracted ice-cleavage pass
      for (let i = 0; i < cracks.length; i++) {
        const seg = cracks[i];
        if (!seg) continue;
        ctx.strokeStyle = `rgba(220, 245, 255, ${(seg.alpha * 0.78).toFixed(3)})`;
        ctx.lineWidth = seg.width;
        ctx.beginPath();
        ctx.moveTo(seg.x0, seg.y0);
        ctx.lineTo(seg.x1, seg.y1);
        ctx.stroke();
      }

      // 3. Rough crystalline hoarfrost granules encrusted strictly along the outer 0-12px ice rim
      const rimGranules = 220;
      for (let i = 0; i < rimGranules; i++) {
        const edge = i % 4;
        let gx = 0;
        let gy = 0;
        if (edge === 0) {
          gx = rand() * w;
          gy = Math.pow(rand(), 1.9) * 14;
        } else if (edge === 1) {
          gx = rand() * w;
          gy = h - Math.pow(rand(), 2.1) * 10;
        } else if (edge === 2) {
          gx = Math.pow(rand(), 2.0) * 13;
          gy = rand() * h;
        } else {
          gx = w - Math.pow(rand(), 2.0) * 13;
          gy = rand() * h;
        }
        const cornerBoost =
          (gx < 68 || gx > w - 68) && (gy < 62 || gy > h - 48) ? 1.35 : 0.75;
        const size = (0.65 + rand() * 1.45) * cornerBoost;
        ctx.fillStyle =
          rand() > 0.35
            ? `rgba(232, 248, 255, ${(0.22 + rand() * 0.44).toFixed(3)})`
            : `rgba(128, 204, 244, ${(0.2 + rand() * 0.34).toFixed(3)})`;
        ctx.fillRect(gx, gy, size, size);
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="winter-ice-frame pointer-events-none absolute inset-0 z-[2] h-full w-full"
    />
  );
}
