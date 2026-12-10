export const SAKURA_TEX_WIDTH = 1672;
export const SAKURA_TEX_HEIGHT = 941;

export interface SakuraWindSample {
  /** Base continuous spring breeze (-0.35..0.55) */
  breeze: number;
  /** Smooth intermittent wind-gust surge (0..1) */
  gust: number;
  /** Combined directional wind intensity (-0.3..1.4) */
  total: number;
}

export interface CanopySpawnZone {
  /** Normalized texture U (0 = left, 1 = right) */
  u: number;
  /** Normalized texture V (0 = top, 1 = bottom) */
  v: number;
  /** Spread radius in normalized texture units */
  radius: number;
  /** Depth bucket matching SakuraPetalCanvas (0 = far bokeh, 1 = crisp mid, 2 = near) */
  depth: 0 | 1 | 2;
}

/** Exact blossom cluster anchors in login-sakura-canopy.webp so petals detach from real flowers. */
export const SAKURA_CANOPY_SPAWN_ZONES: readonly CanopySpawnZone[] = [
  // Top-left primary bough
  { u: 0.13, v: 0.09, radius: 0.055, depth: 1 },
  { u: 0.22, v: 0.12, radius: 0.05, depth: 1 },
  { u: 0.35, v: 0.07, radius: 0.045, depth: 1 },
  { u: 0.46, v: 0.04, radius: 0.035, depth: 0 },
  // Top-left soft bokeh sub-branch
  { u: 0.07, v: 0.24, radius: 0.04, depth: 0 },
  // Top-right bough
  { u: 0.78, v: 0.16, radius: 0.045, depth: 1 },
  { u: 0.89, v: 0.1, radius: 0.055, depth: 1 },
  { u: 0.96, v: 0.13, radius: 0.04, depth: 2 },
  // Mid & lower right clusters
  { u: 0.93, v: 0.43, radius: 0.045, depth: 1 },
  { u: 0.95, v: 0.56, radius: 0.04, depth: 1 },
  { u: 0.94, v: 0.72, radius: 0.04, depth: 1 },
];

/** Extended spawn anchors matching hero-sakura-canopy.webp (includes top-center hanging bough). */
export const HERO_CANOPY_SPAWN_ZONES: readonly CanopySpawnZone[] = [
  ...SAKURA_CANOPY_SPAWN_ZONES.slice(0, 8),
  { u: 0.54, v: 0.08, radius: 0.045, depth: 1 },
  { u: 0.65, v: 0.06, radius: 0.04, depth: 0 },
];

/**
 * Deterministic organic spring-wind field shared by both the WebGL canopy shader
 * and the 2D falling-petal simulation so branches sway and petals drift together.
 */
export function sampleSakuraWind(timeSec: number): SakuraWindSample {
  const breeze =
    0.16 +
    0.22 * Math.sin(timeSec * 0.52) +
    0.13 * Math.sin(timeSec * 0.97 + 1.4) +
    0.06 * Math.cos(timeSec * 1.73 - 0.6);

  // Two non-harmonic gust envelopes create natural calm pauses followed by breezy swells
  const g1 = Math.pow(Math.max(0, Math.sin(timeSec * 0.34 + 0.5)), 4);
  const g2 = Math.pow(Math.max(0, Math.sin(timeSec * 0.21 + 2.7)), 6);
  const gust = Math.min(1, g1 * 0.78 + g2 * 0.65);

  return {
    breeze,
    gust,
    total: breeze + gust * 0.88,
  };
}

/**
 * Maps a normalized texture coordinate (u, v in [0, 1], top-left origin) to viewport CSS pixels
 * matching CSS `background-size: cover; background-position: center` with optional horizontal parallax.
 */
export function mapCoverUvToViewport(
  u: number,
  v: number,
  viewW: number,
  viewH: number,
  parallaxPx = 0,
  texW = SAKURA_TEX_WIDTH,
  texH = SAKURA_TEX_HEIGHT,
  alignTop = false
): { x: number; y: number } {
  const safeW = Math.max(1, viewW);
  const safeH = Math.max(1, viewH);
  const scale = Math.max(safeW / texW, safeH / texH);
  const drawnW = texW * scale;
  const drawnH = texH * scale;
  const offsetX = (safeW - drawnW) * 0.5 + parallaxPx;
  const offsetY = alignTop ? 0 : (safeH - drawnH) * 0.5;
  return {
    x: offsetX + u * drawnW,
    y: offsetY + v * drawnH,
  };
}
