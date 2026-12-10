"use client";

import type { RefObject } from "react";

interface SakuraCanopyCanvasProps {
  containerRef?: RefObject<HTMLDivElement | null>;
  align?: "center" | "top";
  textureSrc?: string;
}

const VERTEX_SHADER_SOURCE = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Elastic cantilever branch deformation + traveling spring gust + blossom micro-flutter.
// Compatible with both WebGL1 and WebGL2 (GLSL ES 1.00). Expects premultiplied alpha canopy texture.
export const SAKURA_CANOPY_FRAGMENT_SHADER = `
precision highp float;

uniform sampler2D u_canopyTex;
uniform vec2 u_resolution;
uniform vec2 u_texSize;
uniform float u_time;
uniform float u_breeze;
uniform float u_gust;
uniform float u_alignTop;

void main() {
  // Exact match for CSS background-size: cover with optional top anchoring (u_alignTop = 1.0)
  float scale = max(u_resolution.x / u_texSize.x, u_resolution.y / u_texSize.y);
  vec2 drawn = u_texSize * scale;
  vec2 fragTopLeft = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y);
  vec2 offset = vec2(
    (u_resolution.x - drawn.x) * 0.5,
    mix((u_resolution.y - drawn.y) * 0.5, 0.0, u_alignTop)
  );
  vec2 uv = (fragTopLeft - offset) / drawn;

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float t = u_time;
  float wind = u_breeze + u_gust * 0.92;

  // Regional weights for each distinct cherry blossom bough (widened TL covers top-center Hero branch too)
  float wTL = smoothstep(0.72, 0.54, uv.x) * smoothstep(0.46, 0.34, uv.y);
  float wTR = smoothstep(0.54, 0.66, uv.x) * smoothstep(0.35, 0.24, uv.y);
  float wMR = smoothstep(0.74, 0.84, uv.x) * smoothstep(0.24, 0.34, uv.y) * smoothstep(0.60, 0.50, uv.y);
  float wBR = smoothstep(0.76, 0.85, uv.x) * smoothstep(0.50, 0.60, uv.y);

  // Soft out-of-focus bokeh twig tucked beneath the top-left main trunk sways slower & out of phase
  float bokehZone = smoothstep(0.14, 0.21, uv.y) * smoothstep(0.22, 0.11, uv.x) * wTL;

  // Cantilever lever arms measured from each branch's woody root at the viewport edge
  float dTL = length(vec2(uv.x * 1.15, uv.y * 1.55));
  float bendTL = pow(clamp(dTL, 0.0, 1.0), 1.42);

  float dTR = length(vec2((1.0 - uv.x) * 1.42, uv.y * 1.55));
  float bendTR = pow(clamp(dTR, 0.0, 1.0), 1.38);

  float dMR = length(vec2((1.0 - uv.x) * 2.35, (uv.y - 0.41) * 1.25));
  float bendMR = pow(clamp(dMR, 0.0, 1.0), 1.32);

  float dBR = length(vec2((1.0 - uv.x) * 2.45, (uv.y - 0.68) * 1.25));
  float bendBR = pow(clamp(dBR, 0.0, 1.0), 1.32);

  // Traveling wind-gust wave sweeps left-to-right across the canopy
  float wavePhase = uv.x * 3.4 + uv.y * 2.1;

  // Primary + secondary harmonic sway per cluster (distinct resonant frequencies for organic life)
  float swayTL = (sin(t * 0.78 - wavePhase * 0.45) * 0.62 + sin(t * 1.48 - wavePhase * 0.85 + 0.7) * 0.38)
                 + wind * 0.88;
  float swayBokeh = (sin(t * 0.52 + 1.9) * 0.7 + cos(t * 0.96 - 0.4) * 0.3) + wind * 0.48;
  float effSwayTL = mix(swayTL, swayBokeh, bokehZone);

  float swayTR = (sin(t * 0.92 - wavePhase * 0.55 + 1.1) * 0.58 + sin(t * 1.72 - wavePhase + 2.1) * 0.42)
                 + wind * 0.84;
  float swayMR = (sin(t * 1.08 - wavePhase * 0.6 + 2.4) * 0.56 + cos(t * 1.95 + 0.5) * 0.44)
                 + wind * 0.76;
  float swayBR = (sin(t * 1.18 - wavePhase * 0.65 + 3.6) * 0.55 + sin(t * 2.15 - 0.8) * 0.45)
                 + wind * 0.72;

  // Elastic cantilever arc displacement (x sway + subtle coupled vertical droop/lift)
  vec2 disp = vec2(0.0);
  disp += wTL * bendTL * vec2(
    effSwayTL * 0.017,
    effSwayTL * 0.012 + cos(t * 1.12 - uv.x * 4.2) * 0.0045
  );
  disp += wTR * bendTR * vec2(
    swayTR * 0.018,
    -swayTR * 0.010 + sin(t * 1.24 + uv.y * 5.0) * 0.0052
  );
  disp += wMR * bendMR * vec2(
    swayMR * 0.016,
    swayMR * 0.014 + cos(t * 1.42 + uv.y * 6.5) * 0.0055
  );
  disp += wBR * bendBR * vec2(
    swayBR * 0.015,
    swayBR * 0.015 + sin(t * 1.56 - uv.y * 6.0) * 0.0052
  );

  // Delicate high-frequency blossom cluster micro-flutter amplified during gusts
  float totalBend = clamp(wTL * bendTL + wTR * bendTR + wMR * bendMR + wBR * bendBR, 0.0, 1.0);
  float flutterAmp = (0.0014 + u_gust * 0.0028) * smoothstep(0.08, 0.55, totalBend);
  vec2 flutter = vec2(
    sin(uv.x * 36.0 + uv.y * 19.0 + t * 3.6) * cos(uv.y * 27.0 - t * 2.4),
    cos(uv.x * 29.0 - uv.y * 33.0 + t * 3.1) * sin(uv.x * 22.0 + t * 2.7)
  ) * flutterAmp;
  disp += flutter;

  // Pin woody roots flush to viewport borders so no edge gap can ever open
  float pinX = smoothstep(0.0, 0.032, uv.x) * smoothstep(1.0, 0.968, uv.x);
  float pinY = smoothstep(0.0, 0.032, uv.y);
  disp.x *= pinX;
  disp.y *= pinY;

  // Inverse UV sample (subtract forward displacement so the branch moves in the direction of disp)
  vec2 sampleUv = clamp(uv - disp, vec2(0.0005), vec2(0.9995));
  vec4 tex = texture2D(u_canopyTex, sampleUv);

  // Subtle sunlit breeze shimmer on petals during wind gusts
  float sunGlint = 1.0 + u_gust * 0.035 * smoothstep(0.15, 0.65, totalBend);
  gl_FragColor = vec4(tex.rgb * sunGlint, tex.a);
}
`;

export function computeCanopyBufferSize(
  cssWidth: number,
  cssHeight: number,
  dpr: number
): { width: number; height: number } {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  const clampedDpr = Math.min(Math.max(dpr || 1, 1), 1.75);
  return {
    width: Math.max(64, Math.min(2048, Math.round(safeW * clampedDpr))),
    height: Math.max(64, Math.min(1280, Math.round(safeH * clampedDpr))),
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
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, SAKURA_CANOPY_FRAGMENT_SHADER);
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
 * Static crisp cherry-blossom canopy layer shared by Login/Register and Home Hero.
 * Trees remain completely still (no branch sway or WebGL deformation); petals are handled separately.
 */
export function SakuraCanopyCanvas({
  align = "center",
  textureSrc = "/images/jetb/login-sakura-canopy.webp",
}: SakuraCanopyCanvasProps) {
  const alignTop = align === "top";

  return (
    <div aria-hidden="true" className="sakura-canopy-layer">
      <img
        src={textureSrc}
        alt=""
        className={`sakura-canopy-fallback opacity-100${
          alignTop ? " !object-top" : ""
        }`}
      />
    </div>
  );
}
