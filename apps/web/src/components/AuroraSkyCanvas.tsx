"use client";

import { useEffect, useRef, useState } from "react";

export type AuroraVariant = "hero" | "sidebar";

interface AuroraSkyCanvasProps {
  variant: AuroraVariant;
  className?: string;
}

const VERTEX_SHADER_SOURCE = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Volumetric perspective-projected Aurora Borealis + luminous high-altitude clouds + starfield.
// Compatible with both WebGL1 and WebGL2 (GLSL ES 1.00).
export const FRAGMENT_SHADER_SOURCE = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_variant; // 0.0 = hero, 1.0 = sidebar

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float tri(float x) {
  return clamp(abs(fract(x) - 0.5), 0.01, 0.49);
}

vec2 tri2(vec2 p) {
  return vec2(tri(p.x) + tri(p.y), tri(p.y + tri(p.x)));
}

// Fast smooth triangular fBm tuned for silken aurora curtains & luminous atmospheric clouds
float auroraNoise(vec2 p, float spd, float t) {
  float z = 1.8;
  float z2 = 2.5;
  float rz = 0.0;
  p *= rot2(p.x * 0.06);
  vec2 bp = p;
  for (int i = 0; i < 5; i++) {
    vec2 dg = tri2(bp * 1.85) * 0.75;
    dg *= rot2(t * spd);
    p -= dg / z2;

    bp *= 1.3;
    z2 *= 0.45;
    z *= 0.42;
    p *= 1.21 + (rz - 1.0) * 0.02;

    rz += tri(p.x + tri(p.y)) * z;
    p *= -mat2(0.95534, 0.29552, -0.29552, 0.95534);
  }
  return clamp(1.0 / pow(rz * 29.0, 1.3), 0.0, 0.55);
}

// Soft low-frequency luminous cloud veil ("may da quang") floating behind the sharp curtains
float cloudVeil(vec2 p, float t) {
  float v = 0.0;
  float amp = 0.55;
  mat2 m = rot2(0.45);
  for (int i = 0; i < 4; i++) {
    vec2 q = p + vec2(t * 0.035, -t * 0.018);
    v += (tri(q.x + tri(q.y * 1.15)) * 2.0) * amp;
    p = m * p * 1.92 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return smoothstep(0.32, 0.92, v);
}

// Evaluate raymarched 3D aurora curtains for a given 3D view ray
vec4 renderAurora(vec3 ro, vec3 rd, float t, float dither, float variant) {
  vec4 col = vec4(0.0);
  vec4 avgCol = vec4(0.0);

  // Subtle horizontal & diagonal ribbon sweep tailored to hero vs sidebar
  float ribbonSpeed = variant < 0.5 ? 0.17 : 0.15;
  float shimmerSpeed = variant < 0.5 ? 0.34 : 0.30;

  // March 28 perspective altitude layers to build crisp vertical magnetic-field light rays
  for (int i = 0; i < 28; i++) {
    float fi = float(i);
    float of = 0.006 * dither * smoothstep(0.0, 14.0, fi);
    float pt = (0.82 + pow(fi, 1.42) * 0.0022 - ro.y) / (rd.y * 2.0 + 0.42);
    pt -= of;

    vec3 bpos = ro + pt * rd;
    vec2 p = bpos.zx;

    // Gentle large-scale wind undulation across the sky dome
    float waveShift = sin(p.y * 0.45 + t * 0.22) * 0.26 + cos(p.x * 0.35 - t * 0.16) * 0.18;
    p.x += waveShift;
    p.y -= t * 0.045;

    float rzt = auroraNoise(p, ribbonSpeed, t);

    // Secondary traveling luminous ripple along the curtain folds
    float ripple = 0.72 + 0.28 * sin(p.x * 3.8 + p.y * 2.1 - t * shimmerSpeed * 2.6 + fi * 0.14);
    rzt *= ripple;

    // Altitude-dependent physical emission palette:
    // Lower edge (fi=0..8): vivid emerald-mint / cyan (#1cf2b2 -> #16c2b6)
    // Mid altitude (fi=8..18): aurora turquoise -> deep cobalt (#1698e0 -> #2660f2)
    // Upper wisps (fi=18..27): mystic indigo-violet fading cleanly into midnight sky
    float alt = fi / 27.0;
    vec3 cLower = vec3(0.11, 0.95, 0.68);
    vec3 cMid = vec3(0.09, 0.58, 0.88);
    vec3 cUpper = vec3(0.32, 0.28, 0.86);

    vec3 bandColor = mix(cLower, cMid, smoothstep(0.06, 0.52, alt));
    bandColor = mix(bandColor, cUpper, smoothstep(0.45, 0.96, alt));
    // Add subtle spectral color drift over time so light feels alive
    bandColor *= 0.88 + 0.16 * sin(vec3(0.0, 1.4, 2.7) + alt * 2.6 + p.x * 0.35 + t * 0.18);

    vec4 col2 = vec4(bandColor * rzt, rzt);
    avgCol = mix(avgCol, col2, 0.52);

    // Exponential upward fade creates authentic sharp lower curtain rim + feathery rising pillars
    float layerWeight = exp2(-fi * 0.068 - 2.38) * smoothstep(0.0, 4.5, fi);
    col += avgCol * layerWeight;
  }

  col *= clamp(rd.y * 14.0 + 0.42, 0.0, 1.0);
  return col * 1.95;
}

// Multi-layer crisp starfield with restrained, natural Arctic scintillation
vec3 renderStars(vec2 uv, float t, float density) {
  vec3 stars = vec3(0.0);

  // Layer 1: fine distant star dust
  vec2 g1 = uv * 95.0 * density;
  vec2 id1 = floor(g1);
  vec2 f1 = fract(g1) - 0.5;
  float n1 = hash21(id1);
  if (n1 > 0.915) {
    vec2 jitter = (vec2(hash21(id1 + 11.7), hash21(id1 + 37.3)) - 0.5) * 0.68;
    float d = length(f1 - jitter);
    float core = smoothstep(0.12, 0.0, d);
    float twinkle = 0.68 + 0.32 * sin(t * (1.2 + n1 * 2.8) + n1 * 62.83);
    vec3 tint = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.97, 0.92), fract(n1 * 43.1));
    stars += tint * core * twinkle * 0.55;
  }

  // Layer 2: crisp medium-bright navigation stars
  vec2 g2 = uv * 42.0 * density;
  vec2 id2 = floor(g2);
  vec2 f2 = fract(g2) - 0.5;
  float n2 = hash21(id2 + 91.2);
  if (n2 > 0.955) {
    vec2 jitter = (vec2(hash21(id2 + 23.1), hash21(id2 + 64.9)) - 0.5) * 0.65;
    float d = length(f2 - jitter);
    float core = smoothstep(0.095, 0.0, d);
    float halo = smoothstep(0.24, 0.0, d) * 0.25;
    float twinkle = 0.62 + 0.38 * sin(t * (0.9 + n2 * 2.2) + n2 * 41.0);
    vec3 tint = mix(vec3(0.68, 0.86, 1.0), vec3(0.95, 0.98, 1.0), fract(n2 * 19.7));
    stars += tint * (core + halo) * twinkle * 0.85;
  }

  return stars;
}

void main() {
  vec2 fragCoord = gl_FragCoord.xy;
  vec2 uv = fragCoord / u_resolution;
  vec2 p = (fragCoord - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);
  float dither = hash21(fragCoord);

  // Calibrated JetB Midnight Winter deep night sky base
  vec3 skyZenith = vec3(0.016, 0.055, 0.114);
  vec3 skyMid = vec3(0.027, 0.094, 0.165);
  vec3 skyHorizon = vec3(0.036, 0.122, 0.208);

  if (u_variant < 0.5) {
    // ==================== HERO VARIANT ====================
    // Wide open Arctic sky: sweeping diagonal double aurora curtains across center-right,
    // calm deep starlit sky on the left for razor-sharp headline legibility.
    vec3 sky = mix(skyHorizon, skyMid, smoothstep(0.0, 0.55, uv.y));
    sky = mix(sky, skyZenith, smoothstep(0.48, 1.0, uv.y));

    // Perspective ray directed slightly right & upward so aurora arcs sweep gracefully behind the 3D scene
    vec2 q = vec2((uv.x - 0.58) * (u_resolution.x / max(u_resolution.y, 1.0)), uv.y - 0.14);
    vec3 rd = normalize(vec3(q.x * 0.82, max(q.y * 0.92 + 0.12, 0.03), 1.18));
    rd.xz *= rot2(-0.24);
    rd.xy *= rot2(0.11);

    vec3 ro = vec3(0.0, 0.0, -6.5);
    vec4 aur = renderAurora(ro, rd, u_time, dither, 0.0);

    // Secondary soft drifting luminous cloud glow ("may da quang") for deep atmospheric volume
    float veil = cloudVeil(q * vec2(1.15, 1.85) + vec2(0.2, 0.1), u_time);
    vec3 veilColor = mix(vec3(0.05, 0.36, 0.44), vec3(0.09, 0.24, 0.56), uv.x) * veil * 0.26;
    float veilMask = smoothstep(0.18, 0.72, uv.x) * smoothstep(0.02, 0.42, uv.y) * smoothstep(1.02, 0.52, uv.y);

    // Gentle right-biased spatial framing matching the JetB hero composition
    float heroFocus = smoothstep(0.08, 0.62, uv.x) * smoothstep(0.0, 0.24, uv.y);
    vec3 auroraLight = aur.rgb * (0.28 + 0.92 * heroFocus) + veilColor * veilMask;

    // Crisp starfield subtly attenuated where bright curtains shine
    vec2 starUv = vec2(uv.x * (u_resolution.x / max(u_resolution.y, 1.0)), uv.y);
    vec3 stars = renderStars(starUv, u_time, 1.05);
    float starAtten = clamp(1.0 - aur.a * 1.15, 0.25, 1.0);
    float starFadeBottom = smoothstep(0.02, 0.32, uv.y);

    vec3 color = sky + stars * starAtten * starFadeBottom;
    // Screen-like additive atmospheric blend prevents harsh clipping
    color = color + auroraLight * (1.0 - color * 0.32);

    // Subtle filmic tone compression to keep highlights luminous & natural
    color = color / (1.0 + color * 0.24);
    gl_FragColor = vec4(color, 1.0);
  } else {
    // ==================== SIDEBAR VARIANT ====================
    // Tall portrait Arctic sky behind static snowy alpine peaks + synced shimmering lake reflection!
    // Mountain ridge sits roughly at uv.y = 0.40..0.52 (from bottom); lake sits at uv.y = 0.0..0.24.
    vec3 sky = mix(skyHorizon, skyMid, smoothstep(0.28, 0.64, uv.y));
    sky = mix(sky, skyZenith, smoothstep(0.60, 1.0, uv.y));

    float horizonY = 0.34;
    bool isLake = uv.y < 0.26;

    // Sample aurora sky above the mountains (and mirror vertically for the misty lake below)
    float sampleY = isLake
      ? horizonY + (0.26 - uv.y) * 1.45
      : uv.y;

    float waterRipple = 0.0;
    if (isLake) {
      float depthT = clamp((0.26 - uv.y) / 0.26, 0.0, 1.0);
      waterRipple =
        sin(uv.y * 120.0 - u_time * 1.45 + sin(uv.x * 14.0 + u_time * 0.6)) * 0.022 * (0.35 + depthT) +
        cos(uv.y * 65.0 + u_time * 0.95) * 0.012;
    }

    vec2 q = vec2((uv.x - 0.5 + waterRipple) * 0.72, max(sampleY - 0.32, 0.04));
    vec3 rd = normalize(vec3(q.x * 0.95, q.y * 1.08 + 0.06, 1.12));
    rd.xz *= rot2(0.18);
    rd.xy *= rot2(-0.08);

    vec3 ro = vec3(0.0, 0.0, -5.8);
    vec4 aur = renderAurora(ro, rd, u_time + 4.2, dither, 1.0);

    // Soft glowing cloud haze right above the ridge
    float veil = cloudVeil(q * vec2(1.5, 2.2), u_time + 2.0);
    vec3 veilGlow = vec3(0.05, 0.38, 0.42) * veil * 0.22 * smoothstep(0.34, 0.56, sampleY) * smoothstep(0.86, 0.56, sampleY);

    vec3 color;
    if (isLake) {
      // Dark glacial lake surface with soft, horizontally-rippled aurora reflection synced to the sky
      vec3 lakeBase = mix(vec3(0.024, 0.074, 0.140), vec3(0.032, 0.100, 0.178), uv.y / 0.26);
      float reflectBand = smoothstep(0.02, 0.13, uv.y) * smoothstep(0.26, 0.15, uv.y);
      float centerFocus = smoothstep(0.0, 0.42, uv.x) * smoothstep(1.0, 0.52, uv.x);
      float shimmerBars = 0.78 + 0.22 * sin(uv.y * 95.0 - u_time * 1.2 + uv.x * 6.0);
      vec3 refl = (aur.rgb * 0.62 + veilGlow * 0.65) * reflectBand * (0.38 + 0.62 * centerFocus) * shimmerBars;
      color = lakeBase + refl;
    } else {
      // Sky behind peaks: brightest between uv.y = 0.42..0.72, calmly darkening into top nav area
      float navCalm = smoothstep(0.94, 0.60, uv.y);
      vec2 starUv = vec2(uv.x * 0.56, uv.y);
      vec3 stars = renderStars(starUv, u_time + 3.0, 1.25) * smoothstep(0.42, 0.68, uv.y) * navCalm;
      float starAtten = clamp(1.0 - aur.a * 1.1, 0.3, 1.0);

      vec3 auroraSky = (aur.rgb * 1.18 + veilGlow) * navCalm;
      color = sky + stars * starAtten;
      color = color + auroraSky * (1.0 - color * 0.3);
    }

    color = color / (1.0 + color * 0.22);
    gl_FragColor = vec4(color, 1.0);
  }
}
`;

export interface BufferSize {
  width: number;
  height: number;
}

/**
 * Computes capped internal WebGL framebuffer size for smooth 60fps aurora rendering
 * without over-shading Retina/4K displays.
 */
export function computeAuroraBufferSize(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  variant: AuroraVariant
): BufferSize {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  const clampedDpr = Math.min(Math.max(dpr || 1, 1), 1.5);
  const qualityScale = variant === "hero" ? 0.65 : 0.75;
  const maxWidth = variant === "hero" ? 1120 : 360;
  const maxHeight = variant === "hero" ? 420 : 720;

  return {
    width: Math.max(64, Math.min(maxWidth, Math.round(safeW * clampedDpr * qualityScale))),
    height: Math.max(64, Math.min(maxHeight, Math.round(safeH * clampedDpr * qualityScale))),
  };
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

/**
 * Pure WebGL procedural Aurora Borealis & luminous sky canvas.
 * - Zero external dependencies (no Three.js on the dashboard)
 * - Auto-pauses when tab is hidden or element leaves viewport
 * - Respects prefers-reduced-motion (renders one calm frame, no loop)
 * - Gracefully stays transparent so static .webp fallback shows if WebGL is unavailable
 */
export function AuroraSkyCanvas({ variant, className = "" }: AuroraSkyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const contextOptions: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    };

    const gl =
      (canvas.getContext("webgl2", contextOptions) as WebGLRenderingContext | null) ??
      (canvas.getContext("webgl", contextOptions) as WebGLRenderingContext | null);

    if (!gl) return;

    let program: WebGLProgram | null = null;
    let quadBuffer: WebGLBuffer | null = null;
    let uResolution: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uVariant: WebGLUniformLocation | null = null;
    let contextLost = false;

    const initPipeline = (): boolean => {
      program = createProgram(gl);
      if (!program) return false;

      quadBuffer = gl.createBuffer();
      if (!quadBuffer) return false;

      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );

      const posLoc = gl.getAttribLocation(program, "a_pos");
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      uResolution = gl.getUniformLocation(program, "u_resolution");
      uTime = gl.getUniformLocation(program, "u_time");
      uVariant = gl.getUniformLocation(program, "u_variant");
      return true;
    };

    if (!initPipeline()) return;

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = reducedMotionQuery.matches;
    let isVisible = true;
    let rafId = 0;
    let elapsed = variant === "hero" ? 6.5 : 11.2;
    let lastTs = performance.now();
    let hasPaintedFirstFrame = false;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const { width, height } = computeAuroraBufferSize(
        rect.width,
        rect.height,
        window.devicePixelRatio || 1,
        variant
      );
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const drawFrame = (timeSec: number) => {
      if (contextLost || !program || canvas.width < 2 || canvas.height < 2) return;
      gl.useProgram(program);
      if (uResolution) gl.uniform2f(uResolution, canvas.width, canvas.height);
      if (uTime) gl.uniform1f(uTime, timeSec);
      if (uVariant) gl.uniform1f(uVariant, variant === "hero" ? 0.0 : 1.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!hasPaintedFirstFrame) {
        hasPaintedFirstFrame = true;
        setReady(true);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (reducedMotion || document.hidden || !isVisible || contextLost) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;
      drawFrame(elapsed);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || reducedMotion || document.hidden || !isVisible || contextLost) return;
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    syncSize();
    drawFrame(elapsed);
    if (!reducedMotion) {
      startLoop();
    }

    const resizeObserver = new ResizeObserver(() => {
      syncSize();
      drawFrame(elapsed);
    });
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(canvas);

    const handleVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    const handleReducedMotion = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        drawFrame(elapsed);
      } else {
        startLoop();
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      stopLoop();
      setReady(false);
    };

    const handleContextRestored = () => {
      contextLost = false;
      if (initPipeline()) {
        syncSize();
        drawFrame(elapsed);
        startLoop();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    reducedMotionQuery.addEventListener("change", handleReducedMotion);
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedMotionQuery.removeEventListener("change", handleReducedMotion);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      if (quadBuffer) gl.deleteBuffer(quadBuffer);
      if (program) gl.deleteProgram(program);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full transition-opacity duration-500 ${
        ready ? "opacity-100" : "opacity-0"
      } ${className}`}
    />
  );
}
