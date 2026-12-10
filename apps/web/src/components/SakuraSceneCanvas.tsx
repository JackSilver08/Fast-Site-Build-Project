"use client";

import { useEffect, useRef } from "react";
import { sampleSakuraWind } from "./sakura-wind";
import {
  buildSakuraSpriteAtlas,
  createSakuraTreeState,
  isPointOverCanopy,
  renderFallingParticles,
  renderProceduralTree,
  shakeTreeAtPoint,
  stepTreePhysics,
  type SakuraSceneVariant,
  type SakuraSpriteAtlas,
  type SakuraTreeState,
} from "./sakura-tree-engine";
import {
  createBirdFlockState,
  renderBirdFlocks,
  spawnStartledBirds,
  stepBirdFlocks,
  type BirdFlockState,
} from "./sakura-bird-flock";

interface SakuraSceneCanvasProps {
  variant: SakuraSceneVariant;
  petalsEnabled?: boolean;
  birdsEnabled?: boolean;
  interactive?: boolean;
  className?: string;
}

const INTERACTIVE_UI_SELECTOR =
  "button, a, input, textarea, select, label, form, [role='button'], [role='tab'], [role='dialog'], .winter-auth-card, .construction-shell, article";

/**
 * Unified 2D Canvas engine rendering:
 * 1. Animated pastel-plum swallow flocks soaring across the sky
 * 2. Procedural botanical cherry-blossom trees (woody Bézier branches + blossoms & spring leaves)
 * 3. Directional wind-driven branch sway, hover breeze, click-to-shake detachment & natural regrowth
 * Keeps `pointer-events: none` on the canvas so UI buttons/inputs underneath are never blocked.
 */
export function SakuraSceneCanvas({
  variant,
  petalsEnabled = true,
  birdsEnabled = true,
  interactive = true,
  className = "",
}: SakuraSceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const petalsEnabledRef = useRef(petalsEnabled);
  const birdsEnabledRef = useRef(birdsEnabled);

  useEffect(() => {
    petalsEnabledRef.current = petalsEnabled;
  }, [petalsEnabled]);

  useEffect(() => {
    birdsEnabledRef.current = birdsEnabled;
  }, [birdsEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const atlas: SakuraSpriteAtlas = buildSakuraSpriteAtlas();

    let width = 0;
    let height = 0;
    let dpr = 1;
    let treeState: SakuraTreeState | null = null;
    let birdState: BirdFlockState | null = null;
    let rafId = 0;
    let lastMs = 0;
    let disposed = false;

    const pointer = { x: -1000, y: -1000, vx: 0 };

    const drawStaticOrLiveFrame = (nowMs: number, step: boolean) => {
      if (!treeState || !birdState || width < 2 || height < 2) return;
      const dt = step ? Math.min((nowMs - (lastMs || nowMs)) / 1000, 0.05) : 0;
      lastMs = nowMs;
      const timeSec = nowMs * 0.001;
      const wind = sampleSakuraWind(timeSec);

      if (step) {
        pointer.vx *= 0.88;
        stepTreePhysics(treeState, dt, timeSec, {
          pointer,
          petalsEnabled: petalsEnabledRef.current,
        });
        if (birdsEnabledRef.current) {
          stepBirdFlocks(birdState, dt);
        }
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Distant & mid-sky swallow flocks behind the tree canopy
      if (!motionQuery.matches && birdsEnabledRef.current) {
        renderBirdFlocks(ctx, birdState);
      }

      // 2. Pure-code botanical cherry-blossom branches, buds, and multi-perspective blooms
      renderProceduralTree(
        ctx,
        treeState,
        atlas,
        step ? timeSec : 0,
        step ? wind.gust : 0
      );

      // 3. Detached falling petals, blossoms & leaves drifting in the wind
      if (step && (petalsEnabledRef.current || treeState.particles.length > 0)) {
        renderFallingParticles(ctx, treeState, atlas);
      }
    };

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const nextW = Math.round(rect.width);
      const nextH = Math.round(rect.height);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.75);

      const dimsChanged =
        Math.abs(nextW - width) > 2 || Math.abs(nextH - height) > 2;
      width = nextW;
      height = nextH;
      dpr = nextDpr;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (!treeState || dimsChanged) {
        const prevParticles = treeState?.particles ?? [];
        treeState = createSakuraTreeState(variant, width, height);
        if (prevParticles.length > 0) {
          treeState.particles = prevParticles.slice(-treeState.particleCap);
        }
      }
      if (!birdState || dimsChanged) {
        birdState = createBirdFlockState(variant, width, height);
      }

      // Always paint synchronously on mount/resize so there is zero blank-canvas frame
      drawStaticOrLiveFrame(performance.now(), false);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed || document.hidden || motionQuery.matches) return;
      drawStaticOrLiveFrame(now, true);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (disposed || rafId || document.hidden) return;
      if (motionQuery.matches) {
        drawStaticOrLiveFrame(performance.now(), false);
        return;
      }
      lastMs = 0;
      rafId = requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    const handleMotionChange = () => {
      if (motionQuery.matches) {
        stopLoop();
        drawStaticOrLiveFrame(performance.now(), false);
      } else {
        startLoop();
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!interactive || motionQuery.matches || !treeState) return;
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      if (lx < -40 || ly < -40 || lx > rect.width + 40 || ly > rect.height + 40) {
        pointer.x = -1000;
        pointer.y = -1000;
        pointer.vx = 0;
        return;
      }
      pointer.vx = Math.max(-140, Math.min(140, (lx - pointer.x) * 3.5));
      pointer.x = lx;
      pointer.y = ly;
    };

    const handlePointerLeave = () => {
      pointer.x = -1000;
      pointer.y = -1000;
      pointer.vx = 0;
    };

    const handleClick = (e: MouseEvent) => {
      if (!interactive || motionQuery.matches || !treeState || !birdState) return;
      if (e.target instanceof Element && e.target.closest(INTERACTIVE_UI_SELECTOR)) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      if (lx < 0 || ly < 0 || lx > rect.width || ly > rect.height) return;

      const hit = shakeTreeAtPoint(treeState, lx, ly, variant === "sidebar" ? 68 : 82);
      if (hit.hit && birdsEnabledRef.current) {
        spawnStartledBirds(birdState, hit.originX, hit.originY);
      } else if (!hit.hit && variant === "auth" && petalsEnabledRef.current) {
        // On Login open sky clicks, still allow gentle petal scatter if user clicks open backdrop
        if (!isPointOverCanopy(treeState, lx, ly)) {
          shakeTreeAtPoint(treeState, lx, ly, 160);
        }
      }
    };

    syncSize();
    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(canvas);

    document.addEventListener("visibilitychange", handleVisibility);
    motionQuery.addEventListener("change", handleMotionChange);
    if (interactive) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      document.addEventListener("mouseleave", handlePointerLeave);
      window.addEventListener("click", handleClick);
    }

    startLoop();

    return () => {
      disposed = true;
      stopLoop();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      motionQuery.removeEventListener("change", handleMotionChange);
      if (interactive) {
        window.removeEventListener("pointermove", handlePointerMove);
        document.removeEventListener("mouseleave", handlePointerLeave);
        window.removeEventListener("click", handleClick);
      }
    };
  }, [variant, interactive]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-sakura-scene={variant}
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`.trim()}
    />
  );
}
