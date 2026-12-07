"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { Code2, Layers, Sparkles } from "lucide-react";
import { cornerArcOffsetY } from "./WinterSnowBackdrop";

export interface OrbitPoint {
  x: number;
  y: number;
  depth: number; // 0 (back/top) -> 1 (front/bottom)
  scale: number;
  opacity: number;
  zIndex: number;
}

export interface BadgeMotionState {
  offsetX: number;
  offsetY: number;
  velX: number;
  velY: number;
  dragging: boolean;
  dragPointerId: number | null;
  lastClientX: number;
  lastClientY: number;
  lastMoveTs: number;
  dragVx: number;
  dragVy: number;
  snowFill: number; // 0..1 attached snow cap fullness
  snowLean: number; // -1..1 inertial wind lean
  lastShedAt: number;
}

interface OrbitFeatureBadgesProps {
  enabled?: boolean;
  snowEnabled?: boolean;
}

const BADGE_ITEMS = [
  {
    id: "ai-auto-build",
    label: "AI Auto-Build",
    iconBg: "bg-[#4f75ff]/22 text-[#9ab8ff]",
    Icon: Sparkles,
    staticPos: { rx: 0.14, ry: 0.08 },
  },
  {
    id: "visual-dnd",
    label: "Kéo thả trực quan",
    iconBg: "bg-sky-400/20 text-sky-300",
    Icon: Layers,
    staticPos: { rx: 0.18, ry: 0.94 },
  },
  {
    id: "static-export",
    label: "Export ZIP HTML/CSS/JS",
    iconBg: "bg-emerald-400/20 text-emerald-300",
    Icon: Code2,
    staticPos: { rx: 0.82, ry: 0.94 },
  },
] as const;

const BASE_ANGULAR_SPEED = 0.24; // ~26s per calm orbit

/**
 * Computes 2.5D elliptical orbit coordinates, perspective depth, scale, opacity, and z-index.
 * Top arc passes behind the 3D scene (z-5), side & lower arcs float cleanly in front (z-20).
 */
export function computeOrbitPoint(
  angle: number,
  containerWidth: number,
  containerHeight: number
): OrbitPoint {
  const cx = containerWidth * 0.5;
  // Balanced vertical orbit wrapping cleanly around the 3D diorama
  const topY = 34;
  const bottomY = Math.max(topY + 200, containerHeight - 44);
  const cy = (topY + bottomY) * 0.5;
  const rx = Math.max(120, containerWidth * 0.43);
  const ry = (bottomY - topY) * 0.5;

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const x = cx + cosA * rx;
  const y = cy + sinA * ry;

  const depth = (sinA + 1) * 0.5; // 0 at top/back, 1 at bottom/front
  const scale = 0.88 + depth * 0.14;
  const opacity = 0.78 + depth * 0.22;
  const zIndex = sinA < -0.32 ? 5 : 20;

  return { x, y, depth, scale, opacity, zIndex };
}

/**
 * Advances a released badge's damped spring offset back to (0, 0) on its live orbit slot.
 */
export function stepBadgeSpring(state: BadgeMotionState, dt: number): void {
  if (state.dragging) return;
  const stiffness = 24;
  const damping = 7.4;

  const ax = -stiffness * state.offsetX - damping * state.velX;
  const ay = -stiffness * state.offsetY - damping * state.velY;

  state.velX += ax * dt;
  state.velY += ay * dt;
  state.offsetX += state.velX * dt;
  state.offsetY += state.velY * dt;

  if (
    Math.abs(state.offsetX) < 0.15 &&
    Math.abs(state.offsetY) < 0.15 &&
    Math.abs(state.velX) < 0.4 &&
    Math.abs(state.velY) < 0.4
  ) {
    state.offsetX = 0;
    state.offsetY = 0;
    state.velX = 0;
    state.velY = 0;
  }
}

/**
 * Converts a drag release velocity into a bounded angular impulse along the orbit tangent.
 */
export function computeOrbitImpulse(
  relX: number,
  relY: number,
  vx: number,
  vy: number
): number {
  const r2 = Math.max(12000, relX * relX + relY * relY);
  const rawOmega = (relX * vy - relY * vx) / r2;
  return Math.max(-1.15, Math.min(1.15, rawOmega * 0.65));
}

/**
 * Draws a zero-lag, curved-corner powder snow cap directly on a badge's attached mini canvas.
 */
function drawBadgeSnowCap(
  canvas: HTMLCanvasElement,
  badgeWidth: number,
  fill: number,
  lean: number,
  seed: number
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || badgeWidth < 30) return;

  const capH = 18;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.floor(badgeWidth * dpr);
  const targetH = Math.floor(capH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, badgeWidth, capH);

  const clampedFill = Math.max(0, Math.min(1, fill));
  if (clampedFill < 0.04) return;

  const radius = 16;
  const inset = Math.max(4, radius * 0.42);
  const shoulder = Math.min(badgeWidth * 0.34, Math.max(radius * 1.75, inset + 20));
  const maxH = 10.5 * clampedFill;
  const baseLine = capH - 2.5;
  const step = 3;

  const xs: number[] = [];
  const topYs: number[] = [];
  const botYs: number[] = [];

  for (let x = inset; x <= badgeWidth - inset; x += step) {
    const edgeDist = Math.min(x, badgeWidth - x);
    const t = Math.max(0, Math.min(1, (edgeDist - inset) / Math.max(1, shoulder - inset)));
    const env = Math.pow(t * t * (3 - 2 * t), 1.35);
    const arcY = cornerArcOffsetY(edgeDist, radius);

    // Subtle inertial wind shift leans the snow crest slightly opposite the travel direction
    const u = Math.max(0, Math.min(1, (x + lean * 8) / badgeWidth));
    const mound =
      0.56 +
      0.22 * Math.sin(u * Math.PI * 3.1 + seed) +
      0.14 * Math.cos(u * Math.PI * 6.8 - seed * 1.4) +
      0.06 * Math.sin(u * Math.PI * 15.2 + seed);
    const h = Math.max(0, mound * maxH * env);

    xs.push(x);
    topYs.push(baseLine + arcY - h);
    botYs.push(baseLine + arcY + 1.8 * env * clampedFill);
  }

  if (xs.length < 3) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(xs[0] ?? 0, botYs[0] ?? baseLine);
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i] ?? 0;
    const y0 = topYs[i] ?? baseLine;
    const x1 = xs[i + 1] ?? 0;
    const y1 = topYs[i + 1] ?? baseLine;
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
  }
  const last = xs.length - 1;
  ctx.lineTo(xs[last] ?? badgeWidth, botYs[last] ?? baseLine);
  for (let i = last; i >= 0; i--) {
    ctx.lineTo(xs[i] ?? 0, botYs[i] ?? baseLine);
  }
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, baseLine - maxH, 0, capH);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
  grad.addColorStop(0.5, "rgba(232, 244, 255, 0.96)");
  grad.addColorStop(0.85, "rgba(176, 208, 234, 0.9)");
  grad.addColorStop(1, "rgba(110, 158, 196, 0.72)");

  ctx.shadowColor = "rgba(4, 12, 26, 0.48)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1.5;
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

export function OrbitFeatureBadges({ enabled = true, snowEnabled = true }: OrbitFeatureBadgesProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const badgeElsRef = useRef<Array<HTMLButtonElement | null>>([null, null, null]);
  const capElsRef = useRef<Array<HTMLCanvasElement | null>>([null, null, null]);
  const hoveredRef = useRef(false);
  const statesRef = useRef<BadgeMotionState[]>(
    BADGE_ITEMS.map(() => ({
      offsetX: 0,
      offsetY: 0,
      velX: 0,
      velY: 0,
      dragging: false,
      dragPointerId: null,
      lastClientX: 0,
      lastClientY: 0,
      lastMoveTs: 0,
      dragVx: 0,
      dragVy: 0,
      snowFill: 0.72,
      snowLean: 0,
      lastShedAt: 0,
    }))
  );
  const orbitRef = useRef({
    angle: -2.18, // Starts with AI Auto-Build near top-left, matching initial visual balance
    angularSpeed: BASE_ANGULAR_SPEED,
  });

  function emitSnowBurst(
    badgeIndex: number,
    vx: number,
    vy: number,
    strength: number
  ) {
    const el = badgeElsRef.current[badgeIndex];
    const st = statesRef.current[badgeIndex];
    if (!snowEnabled || !el || !st || st.snowFill < 0.08) return;

    const removed = Math.min(st.snowFill, st.snowFill * strength);
    st.snowFill = Math.max(0.05, st.snowFill - removed);

    const rect = el.getBoundingClientRect();
    window.dispatchEvent(
      new CustomEvent("winter:burst", {
        detail: {
          clientX: rect.left + rect.width * 0.5,
          clientY: rect.top + 2,
          vx: -vx * 0.32,
          vy: Math.min(40, -vy * 0.16),
          count: Math.max(4, Math.round(removed * 18)),
          spreadX: rect.width * 0.72,
        },
      })
    );
  }

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = reducedQuery.matches;
    let rafId = 0;
    let lastTs = performance.now();
    let frame = 0;

    const applyStaticLayout = () => {
      const w = layer.clientWidth;
      const h = layer.clientHeight;
      if (w < 100 || h < 100) return;

      BADGE_ITEMS.forEach((item, idx) => {
        const el = badgeElsRef.current[idx];
        const cap = capElsRef.current[idx];
        const st = statesRef.current[idx];
        if (!el || !st) return;

        const px = item.staticPos.rx * w;
        const py = item.staticPos.ry * h;
        st.offsetX = 0;
        st.offsetY = 0;
        st.velX = 0;
        st.velY = 0;
        st.dragging = false;
        st.dragPointerId = null;
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(1)`;
        el.style.opacity = "1";
        el.style.zIndex = "20";

        if (cap) {
          drawBadgeSnowCap(cap, el.offsetWidth || 160, st.snowFill, 0, idx * 2.1 + 0.7);
        }
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      frame += 1;

      const w = layer.clientWidth;
      const h = layer.clientHeight;
      if (w >= 100 && h >= 100) {
        const anyDragging = statesRef.current.some((s) => s.dragging);
        const targetSpeed = anyDragging
          ? BASE_ANGULAR_SPEED * 0.4
          : hoveredRef.current
            ? BASE_ANGULAR_SPEED * 0.16
            : BASE_ANGULAR_SPEED;

        // Smoothly damp any throw impulse back toward target orbital speed
        orbitRef.current.angularSpeed +=
          (targetSpeed - orbitRef.current.angularSpeed) * (1 - Math.exp(-2.1 * dt));
        orbitRef.current.angle += orbitRef.current.angularSpeed * dt;

        BADGE_ITEMS.forEach((_, idx) => {
          const el = badgeElsRef.current[idx];
          const cap = capElsRef.current[idx];
          const st = statesRef.current[idx];
          if (!el || !st) return;

          const angle = orbitRef.current.angle + (idx * Math.PI * 2) / 3;
          const pt = computeOrbitPoint(angle, w, h);

          stepBadgeSpring(st, dt);

          // Tangential orbital velocity for subtle snow wind-lean
          const orbitVx = -Math.sin(angle) * (w * 0.43) * orbitRef.current.angularSpeed;
          const activeVx = st.dragging ? st.dragVx : orbitVx + st.velX;
          const targetLean = Math.max(-1, Math.min(1, -activeVx / 260));
          st.snowLean += (targetLean - st.snowLean) * Math.min(1, dt * 6);

          // Slow natural refill over ~40s when not dragging fast
          if (!st.dragging && st.snowFill < 0.92) {
            st.snowFill = Math.min(0.92, st.snowFill + 0.022 * dt);
          }

          const finalX = pt.x + st.offsetX;
          const finalY = pt.y + st.offsetY;
          const scale = st.dragging ? 1.07 : pt.scale;
          const opacity = st.dragging ? 1 : pt.opacity;
          const zIndex = st.dragging ? 30 : pt.zIndex;

          el.style.transform = `translate3d(${finalX.toFixed(1)}px, ${finalY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
          el.style.opacity = opacity.toFixed(3);
          el.style.zIndex = String(zIndex);

          // Redraw mini snow cap on initial frames, every 4th frame, or continuously while dragging
          if (cap && (frame <= 3 || st.dragging || frame % 4 === idx % 4)) {
            drawBadgeSnowCap(
              cap,
              el.offsetWidth || 160,
              st.snowFill,
              st.snowLean,
              idx * 2.1 + 0.7
            );
          }
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (enabled && !reducedMotion && !rafId) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleReduced = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (!enabled || reducedMotion) {
        applyStaticLayout();
      } else {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const observer = new ResizeObserver(() => {
      if (!enabled || reducedMotion) applyStaticLayout();
    });
    observer.observe(layer);
    document.addEventListener("visibilitychange", handleVisibility);
    reducedQuery.addEventListener("change", handleReduced);

    if (!enabled || reducedMotion) {
      applyStaticLayout();
    } else {
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedQuery.removeEventListener("change", handleReduced);
    };
  }, [enabled]);

  function handlePointerDown(
    idx: number,
    e: ReactPointerEvent<HTMLButtonElement>
  ) {
    if (!enabled) return;
    e.stopPropagation();
    const st = statesRef.current[idx];
    if (!st) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events without an active pointer ID do not support capture
    }

    st.dragging = true;
    st.dragPointerId = e.pointerId;
    st.lastClientX = e.clientX;
    st.lastClientY = e.clientY;
    st.lastMoveTs = performance.now();
    st.dragVx = 0;
    st.dragVy = 0;
    st.velX = 0;
    st.velY = 0;
  }

  function handlePointerMove(
    idx: number,
    e: ReactPointerEvent<HTMLButtonElement>
  ) {
    const st = statesRef.current[idx];
    const layer = layerRef.current;
    if (!st || !st.dragging || st.dragPointerId !== e.pointerId || !layer) return;

    e.stopPropagation();
    const now = performance.now();
    const dt = Math.max(0.004, (now - st.lastMoveTs) / 1000);
    const dx = e.clientX - st.lastClientX;
    const dy = e.clientY - st.lastClientY;

    st.dragVx = st.dragVx * 0.45 + (dx / dt) * 0.55;
    st.dragVy = st.dragVy * 0.45 + (dy / dt) * 0.55;
    st.lastClientX = e.clientX;
    st.lastClientY = e.clientY;
    st.lastMoveTs = now;

    // Clamp drag range smoothly around the construction showcase area
    const maxOffset = Math.max(220, layer.clientWidth * 0.48);
    st.offsetX = Math.max(-maxOffset, Math.min(maxOffset, st.offsetX + dx));
    st.offsetY = Math.max(-maxOffset, Math.min(maxOffset, st.offsetY + dy));

    // Fast dragging shakes snow chunks off the badge opposite to motion
    const speed = Math.hypot(st.dragVx, st.dragVy);
    if (speed > 260 && now - st.lastShedAt > 120) {
      st.lastShedAt = now;
      emitSnowBurst(idx, st.dragVx, st.dragVy, Math.min(0.45, speed / 1400));
    }
  }

  function handlePointerUp(
    idx: number,
    e: ReactPointerEvent<HTMLButtonElement>
  ) {
    const st = statesRef.current[idx];
    const layer = layerRef.current;
    if (!st || !st.dragging || st.dragPointerId !== e.pointerId) return;

    e.stopPropagation();
    st.dragging = false;
    st.dragPointerId = null;

    // Carry bounded throw momentum into spring return + transfer spin impulse to orbit ring
    st.velX = Math.max(-520, Math.min(520, st.dragVx * 0.45));
    st.velY = Math.max(-520, Math.min(520, st.dragVy * 0.45));

    const speed = Math.hypot(st.dragVx, st.dragVy);
    if (speed < 45) {
      // Short click/tap shakes snow off the badge nicely
      emitSnowBurst(idx, 0, -25, 0.48);
    } else if (layer) {
      const w = layer.clientWidth;
      const h = layer.clientHeight;
      const angle = orbitRef.current.angle + (idx * Math.PI * 2) / 3;
      const pt = computeOrbitPoint(angle, w, h);
      const orbitCenterY = (34 + Math.max(234, h - 44)) * 0.5;
      const relX = pt.x + st.offsetX - w * 0.5;
      const relY = pt.y + st.offsetY - orbitCenterY;
      const impulse = computeOrbitImpulse(relX, relY, st.dragVx, st.dragVy);
      orbitRef.current.angularSpeed = Math.max(
        -1.35,
        Math.min(1.55, orbitRef.current.angularSpeed + impulse)
      );
      emitSnowBurst(idx, st.dragVx, st.dragVy, 0.35);
    }
  }

  return (
    <div
      ref={layerRef}
      className="pointer-events-none absolute inset-0 hidden sm:block"
      aria-label="Các tính năng nổi bật xoay quanh công trình"
    >
      {BADGE_ITEMS.map(({ id, label, iconBg, Icon }, idx) => (
        <button
          key={id}
          ref={(el) => {
            badgeElsRef.current[idx] = el;
          }}
          type="button"
          onPointerEnter={() => {
            hoveredRef.current = true;
          }}
          onPointerLeave={() => {
            hoveredRef.current = false;
          }}
          onPointerDown={(e) => handlePointerDown(idx, e)}
          onPointerMove={(e) => handlePointerMove(idx, e)}
          onPointerUp={(e) => handlePointerUp(idx, e)}
          onPointerCancel={(e) => handlePointerUp(idx, e)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              emitSnowBurst(idx, 0, -30, 0.5);
              orbitRef.current.angularSpeed = Math.min(
                1.35,
                orbitRef.current.angularSpeed + 0.55
              );
            }
          }}
          aria-label={`${label} — kéo để di chuyển${snowEnabled ? " hoặc bấm để rung tuyết" : ""}`}
          className="winter-orbit-badge pointer-events-auto absolute left-0 top-0 flex cursor-grab touch-none select-none items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold text-slate-100 backdrop-blur-md transition-colors hover:border-sky-200/50 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7da3ff]"
          style={{ willChange: "transform, opacity" }}
        >
          <canvas
            ref={(el) => {
              capElsRef.current[idx] = el;
            }}
            aria-hidden="true"
            className="pointer-events-none absolute -top-[16px] left-0 h-[18px] w-full"
          />
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-lg ${iconBg}`}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="whitespace-nowrap">{label}</span>
        </button>
      ))}
    </div>
  );
}
