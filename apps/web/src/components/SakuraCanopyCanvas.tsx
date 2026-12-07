"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  SAKURA_TEX_HEIGHT,
  SAKURA_TEX_WIDTH,
  sampleSakuraWind,
} from "./sakura-wind";

interface SakuraCanopyCanvasProps {
  containerRef: RefObject<HTMLDivElement | null>;
}

const VERTEX_SHADER_SOURCE = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Elastic cantilever branch deformation + traveling spring gust + blossom micro-flutter + pointer breeze.
// Compatible with both WebGL1 and WebGL2 (GLSL ES 1.00). Expects premultiplied alpha canopy texture.
export const SAKURA_CANOPY_FRAGMENT_SHADER = `
precision highp float;

uniform sampler2D u_canopyTex;
uniform vec2 u_resolution;
uniform vec2 u_texSize;
uniform float u_time;
uniform float u_breeze;
uniform float u_gust;
uniform float u_parallax;
uniform vec2 u_mouseUv;     // normalized texture UV of pointer (-10 when inactive)
uniform vec2 u_mouseVel;    // damped pointer velocity in UV units

void main() {
  // Exact match for CSS background-size: cover; background-position: calc(50% + parallax) center
  float scale = max(u_resolution.x / u_texSize.x, u_resolution.y / u_texSize.y);
  vec2 drawn = u_texSize * scale;
  vec2 fragTopLeft = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y);
  vec2 offset = (u_resolution - drawn) * 0.5 + vec2(u_parallax, 0.0);
  vec2 uv = (fragTopLeft - offset) / drawn;

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float t = u_time;
  float wind = u_breeze + u_gust * 0.92;

  // Regional weights for each distinct cherry blossom bough in login-sakura-canopy.webp
  float wTL = smoothstep(0.60, 0.48, uv.x) * smoothstep(0.46, 0.34, uv.y);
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

  // Interactive cursor breeze: brushing pointer near blossoms gently parts & rustles them
  vec2 fromMouse = uv - u_mouseUv;
  vec2 aspectDelta = vec2(fromMouse.x * (u_texSize.x / u_texSize.y), fromMouse.y);
  float mouseDistSq = dot(aspectDelta, aspectDelta);
  float mouseReach = exp(-mouseDistSq * 22.0) * smoothstep(0.03, 0.35, totalBend);
  disp += u_mouseVel * mouseReach * 0.28;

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
 * Pure WebGL elastic cherry-blossom canopy layer.
 * - Renders login-sakura-canopy.webp with continuous cantilever bending, gust waves & micro-flutter
 * - Keeps a static fallback image underneath until WebGL paints or if WebGL / motion is disabled
 */
export function SakuraCanopyCanvas({ containerRef }: SakuraCanopyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    const stage = containerRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const gl =
      (canvas.getContext("webgl2", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "low-power",
      }) as WebGLRenderingContext | null) ??
      (canvas.getContext("webgl", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "low-power",
      }) as WebGLRenderingContext | null);

    if (!gl) return;

    let program: WebGLProgram | null = null;
    let quadBuffer: WebGLBuffer | null = null;
    let texture: WebGLTexture | null = null;
    let texLoaded = false;
    let contextLost = false;
    let disposed = false;

    let uCanopyTex: WebGLUniformLocation | null = null;
    let uResolution: WebGLUniformLocation | null = null;
    let uTexSize: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uBreeze: WebGLUniformLocation | null = null;
    let uGust: WebGLUniformLocation | null = null;
    let uParallax: WebGLUniformLocation | null = null;
    let uMouseUv: WebGLUniformLocation | null = null;
    let uMouseVel: WebGLUniformLocation | null = null;

    const image = new Image();
    image.decoding = "async";
    image.src = "/images/jetb/login-sakura-canopy.webp";

    const uploadTexture = () => {
      if (!image.complete || image.naturalWidth === 0) return;
      if (texture) gl.deleteTexture(texture);
      texture = gl.createTexture();
      if (!texture) return;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      texLoaded = true;
    };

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

      uCanopyTex = gl.getUniformLocation(program, "u_canopyTex");
      uResolution = gl.getUniformLocation(program, "u_resolution");
      uTexSize = gl.getUniformLocation(program, "u_texSize");
      uTime = gl.getUniformLocation(program, "u_time");
      uBreeze = gl.getUniformLocation(program, "u_breeze");
      uGust = gl.getUniformLocation(program, "u_gust");
      uParallax = gl.getUniformLocation(program, "u_parallax");
      uMouseUv = gl.getUniformLocation(program, "u_mouseUv");
      uMouseVel = gl.getUniformLocation(program, "u_mouseVel");

      gl.clearColor(0, 0, 0, 0);
      return true;
    };

    if (!initPipeline()) return;

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = reducedMotionQuery.matches;
    let cssW = stage.clientWidth || 1;
    let cssH = stage.clientHeight || 1;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    let rafId = 0;
    let lastTs = performance.now();
    let hasPainted = false;

    // Smooth parallax & pointer breeze state
    let targetParallaxPx = 0;
    let currentParallaxPx = 0;
    let mouseUvX = -10;
    let mouseUvY = -10;
    let prevMouseUvX = -10;
    let prevMouseUvY = -10;
    let mouseVelX = 0;
    let mouseVelY = 0;

    const syncSize = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      cssW = rect.width;
      cssH = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const { width, height } = computeCanopyBufferSize(cssW, cssH, dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const drawFrame = (nowMs: number, dt: number) => {
      if (contextLost || !program || !texLoaded || canvas.width < 2 || canvas.height < 2) return;

      const timeSec = nowMs * 0.001;
      const wind = sampleSakuraWind(timeSec);

      // Smoothly damp pointer velocity & parallax
      const lerp = 1 - Math.exp(-7.5 * dt);
      currentParallaxPx += (targetParallaxPx - currentParallaxPx) * lerp;
      const decay = Math.exp(-5.5 * dt);
      mouseVelX *= decay;
      mouseVelY *= decay;

      const bufScaleX = canvas.width / Math.max(cssW, 1);

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (uCanopyTex) gl.uniform1i(uCanopyTex, 0);
      if (uResolution) gl.uniform2f(uResolution, canvas.width, canvas.height);
      if (uTexSize) gl.uniform2f(uTexSize, SAKURA_TEX_WIDTH, SAKURA_TEX_HEIGHT);
      if (uTime) gl.uniform1f(uTime, timeSec);
      if (uBreeze) gl.uniform1f(uBreeze, wind.breeze);
      if (uGust) gl.uniform1f(uGust, wind.gust);
      if (uParallax) gl.uniform1f(uParallax, currentParallaxPx * bufScaleX);
      if (uMouseUv) gl.uniform2f(uMouseUv, mouseUvX, mouseUvY);
      if (uMouseVel) gl.uniform2f(uMouseVel, mouseVelX, mouseVelY);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!hasPainted) {
        hasPainted = true;
        setWebglReady(true);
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
      if (reducedMotion || document.hidden || contextLost || disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      drawFrame(now, dt);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || reducedMotion || document.hidden || contextLost || !texLoaded || disposed) return;
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const onImageReady = () => {
      if (disposed || contextLost) return;
      uploadTexture();
      syncSize();
      drawFrame(performance.now(), 0.016);
      startLoop();
    };

    if (image.complete && image.naturalWidth > 0) {
      onImageReady();
    } else {
      image.addEventListener("load", onImageReady);
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      targetParallaxPx = (x / rect.width - 0.5) * -14;

      const coverScale = Math.max(rect.width / SAKURA_TEX_WIDTH, rect.height / SAKURA_TEX_HEIGHT);
      const drawnW = SAKURA_TEX_WIDTH * coverScale;
      const drawnH = SAKURA_TEX_HEIGHT * coverScale;
      const uvX = (x - (rect.width - drawnW) * 0.5 - currentParallaxPx) / drawnW;
      const uvY = (y - (rect.height - drawnH) * 0.5) / drawnH;

      if (prevMouseUvX > -5) {
        mouseVelX = Math.max(-0.08, Math.min(0.08, mouseVelX + (uvX - prevMouseUvX) * 1.15));
        mouseVelY = Math.max(-0.08, Math.min(0.08, mouseVelY + (uvY - prevMouseUvY) * 1.15));
      }
      prevMouseUvX = uvX;
      prevMouseUvY = uvY;
      mouseUvX = uvX;
      mouseUvY = uvY;
    };

    const handlePointerLeave = () => {
      targetParallaxPx = 0;
      mouseUvX = -10;
      mouseUvY = -10;
      prevMouseUvX = -10;
      prevMouseUvY = -10;
    };

    const handleVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    const handleReducedMotion = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        setWebglReady(false);
      } else if (texLoaded) {
        drawFrame(performance.now(), 0.016);
        startLoop();
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      stopLoop();
      setWebglReady(false);
    };

    const handleContextRestored = () => {
      contextLost = false;
      if (initPipeline()) {
        uploadTexture();
        syncSize();
        drawFrame(performance.now(), 0.016);
        startLoop();
      }
    };

    syncSize();
    const resizeObserver = new ResizeObserver(() => {
      syncSize();
      drawFrame(performance.now(), 0.016);
    });
    resizeObserver.observe(stage);

    stage.addEventListener("pointermove", handlePointerMove, { passive: true });
    stage.addEventListener("pointerleave", handlePointerLeave);
    document.addEventListener("visibilitychange", handleVisibility);
    reducedMotionQuery.addEventListener("change", handleReducedMotion);
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    return () => {
      disposed = true;
      stopLoop();
      image.removeEventListener("load", onImageReady);
      resizeObserver.disconnect();
      stage.removeEventListener("pointermove", handlePointerMove);
      stage.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedMotionQuery.removeEventListener("change", handleReducedMotion);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      if (texture) gl.deleteTexture(texture);
      if (quadBuffer) gl.deleteBuffer(quadBuffer);
      if (program) gl.deleteProgram(program);
    };
  }, [containerRef]);

  return (
    <div aria-hidden="true" className="sakura-canopy-layer">
      {/* Crisp static canopy shown during SSR / reduced-motion / non-WebGL fallback */}
      <img
        src="/images/jetb/login-sakura-canopy.webp"
        alt=""
        className={`sakura-canopy-fallback ${webglReady ? "opacity-0" : "opacity-100"}`}
      />
      <canvas
        ref={canvasRef}
        className={`sakura-canopy-canvas ${webglReady ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}
