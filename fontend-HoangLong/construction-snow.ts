export interface FallingFlake {
  x: number;
  y: number;
  z: number;
  speed: number;
  drift: number;
  seed: number;
}

export type SnowLanding = "beam" | "browser" | "platform" | null;

export function advanceFlake(
  flake: FallingFlake,
  dt: number,
  time: number,
  browserTop: number,
): SnowLanding {
  const previousY = flake.y;
  flake.x += (flake.drift + Math.sin(time * 1.3 + flake.seed) * 0.09) * dt;
  flake.z += Math.cos(time * 0.8 + flake.seed) * 0.018 * dt;
  flake.y -= flake.speed * dt;

  if (previousY >= 5.55 && flake.y < 5.55 && flake.x > -1.65 && flake.x < 4.35 && Math.abs(flake.z + 0.45) < 0.23) return "beam";
  if (previousY >= browserTop && flake.y < browserTop && flake.x > -3.4 && flake.x < 2.7 && Math.abs(flake.z + 0.62) < 0.22) return "browser";
  if (previousY >= 0.04 && flake.y < 0.04 && Math.abs(flake.x) < 4.6 && Math.abs(flake.z) < 1.95) return "platform";
  return null;
}

/**
 * Generates a natural pillowy snow depth profile (0..1) with soft corner taper.
 */
export function createSnowProfile(segments: number, baseFill: number, seed: number): Float32Array {
  const profile = new Float32Array(segments);
  for (let i = 0; i < segments; i++) {
    const u = segments > 1 ? i / (segments - 1) : 0.5;
    // Stronger taper near the outer ends keeps corners light and natural
    const edgeTaper = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.9;
    const drift =
      baseFill +
      0.16 * Math.sin(u * Math.PI * 3.4 + seed) +
      0.09 * Math.cos(u * Math.PI * 7.2 - seed * 1.3);
    profile[i] = Math.max(0.18, Math.min(1, drift)) * Math.max(0.1, edgeTaper);
  }
  return profile;
}

/**
 * Smoothly deposits snow at an index and its immediate neighbors for organic mounds.
 */
export function depositSnowColumn(heights: Float32Array, index: number, amount = 0.16): void {
  const len = heights.length;
  for (let offset = -1; offset <= 1; offset++) {
    const idx = index + offset;
    if (idx < 0 || idx >= len) continue;
    const weight = offset === 0 ? 1 : 0.48;
    heights[idx] = Math.min(1, (heights[idx] ?? 0) + amount * weight);
  }
}

/**
 * Knocks loose a fraction of accumulated snow on interaction, returning indices that shed snow.
 */
export function shedSnowColumns(
  heights: Float32Array,
  fraction = 0.52,
  seed = 0,
): number[] {
  const shedIndices: number[] = [];
  for (let i = 0; i < heights.length; i++) {
    const cur = heights[i] ?? 0;
    if (cur <= 0.08) continue;
    const localJitter = 0.72 + 0.52 * Math.abs(Math.sin(i * 2.13 + seed));
    const removed = Math.min(cur, cur * fraction * localJitter);
    if (removed > 0.06) {
      heights[i] = Math.max(0.04, cur - removed);
      shedIndices.push(i);
    }
  }
  return shedIndices;
}

/**
 * Gradually refills depleted snow columns back toward their natural drift profile.
 */
export function refillSnowColumns(
  heights: Float32Array,
  targets: Float32Array,
  dt: number,
  rate = 0.055,
): boolean {
  let changed = false;
  for (let i = 0; i < heights.length; i++) {
    const cur = heights[i] ?? 0;
    const target = targets[i] ?? 0.65;
    if (cur < target - 0.005) {
      heights[i] = Math.min(target, cur + rate * dt);
      changed = true;
    }
  }
  return changed;
}
