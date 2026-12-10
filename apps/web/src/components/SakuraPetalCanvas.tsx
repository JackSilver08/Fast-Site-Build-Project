"use client";

import { useEffect, useRef, type RefObject } from "react";
import {
  HERO_CANOPY_SPAWN_ZONES,
  mapCoverUvToViewport,
  SAKURA_CANOPY_SPAWN_ZONES,
  sampleSakuraWind,
} from "./sakura-wind";

type Petal = {
  x: number;
  y: number;
  size: number;
  depth: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  phase: number;
  flip: number;
  burst: boolean;
  age: number;
};

interface SakuraPetalCanvasProps {
  containerRef: RefObject<HTMLDivElement | null>;
  density?: "full" | "subtle";
  allowBurst?: boolean;
  align?: "center" | "top";
}

export function SakuraPetalCanvas({
  containerRef,
  density = "full",
  allowBurst = true,
  align = "center",
}: SakuraPetalCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const stage = containerRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!stage || !canvas || !ctx) return;

    const isSubtle = density === "subtle";
    const alignTop = align === "top";
    const spawnZones = alignTop ? HERO_CANOPY_SPAWN_ZONES : SAKURA_CANOPY_SPAWN_ZONES;
    const depthCounts = isSubtle ? [5, 9, 2] : [8, 15, 3];
    const gustCap = isSubtle ? 22 : 44;
    const gustCooldownBase = isSubtle ? 1.1 : 0.55;
    const opacityScale = isSubtle ? 0.92 : 1;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const petals: Petal[] = [];
    const pointer = { x: -1000, y: -1000, velocity: 0 };
    let width = 0, height = 0, frame = 0, last = 0, gustShedCooldown = 0;

    const spawnFromCanopy = (preferredDepth?: number) => {
      const candidates =
        preferredDepth === undefined
          ? spawnZones
          : spawnZones.filter((z) => z.depth === preferredDepth);
      const pool = candidates.length > 0 ? candidates : spawnZones;
      const zone = pool[Math.floor(Math.random() * pool.length)]!;
      const u = Math.max(0.01, Math.min(0.99, zone.u + (Math.random() - 0.5) * 2 * zone.radius));
      const v = Math.max(0.01, Math.min(0.95, zone.v + (Math.random() - 0.5) * 2 * zone.radius));
      return {
        ...mapCoverUvToViewport(u, v, width, height, 0, undefined, undefined, alignTop),
        depth: zone.depth,
      };
    };

    const makePetal = (depth: number, burst = false, fromCanopy = false): Petal => {
      const origin = fromCanopy ? spawnFromCanopy(depth) : null;
      return {
        x: origin ? origin.x : Math.random() * width,
        y: origin ? origin.y : burst ? 0 : Math.random() * height,
        size: ([5, 10, 21][depth] ?? 10) + Math.random() * ([3, 5, 7][depth] ?? 5),
        depth,
        vx: 8 + Math.random() * 14 + depth * 6,
        vy: 22 + Math.random() * 22 + depth * 13,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 2.1,
        phase: Math.random() * Math.PI * 2,
        flip: Math.random() * Math.PI * 2,
        burst,
        age: 0,
      };
    };

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (p: Petal) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(p.flip)));
      ctx.globalAlpha = (p.depth === 0 ? 0.48 : p.depth === 2 ? 0.38 : 0.82) * opacityScale;
      if (p.depth === 2) ctx.filter = "blur(2.5px)";
      const s = p.size;
      const fill = ctx.createLinearGradient(-s, -s, s, s);
      fill.addColorStop(0, "#fff8fc");
      fill.addColorStop(0.55, "#ffc8de");
      fill.addColorStop(1, "#e985ac");
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 0.9, s * 0.25, -s * 0.78, -s * 0.75, -s * 0.16, -s * 0.95);
      ctx.lineTo(0, -s * 0.68);
      ctx.lineTo(s * 0.16, -s * 0.95);
      ctx.bezierCurveTo(s * 0.78, -s * 0.75, s * 0.9, s * 0.25, 0, s * 0.85);
      ctx.fill();
      ctx.restore();
    };

    const animate = (now: number) => {
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, width, height);
      if (!motion.matches && !document.hidden) {
        const wind = sampleSakuraWind(now * 0.001);
        pointer.velocity *= 0.9;

        // Shake loose a petal directly from the swaying blossoms when a spring wind gust swells
        gustShedCooldown = Math.max(0, gustShedCooldown - dt);
        if (wind.gust > 0.42 && gustShedCooldown <= 0 && petals.length < gustCap) {
          const origin = spawnFromCanopy();
          const p = makePetal(origin.depth, true, false);
          p.x = origin.x;
          p.y = origin.y;
          p.vx = 28 + wind.total * 34 + Math.random() * 24;
          p.vy = 14 + Math.random() * 18;
          petals.push(p);
          gustShedCooldown = gustCooldownBase + Math.random() * 0.55;
        }

        for (let i = petals.length - 1; i >= 0; i--) {
          const p = petals[i]!;
          p.age += dt;
          p.phase += dt * (1.9 + wind.gust * 1.1);
          p.angle += (p.spin + wind.gust * 0.75) * dt;
          p.flip += dt * (2.6 + wind.gust * 1.4);
          if (p.burst) { p.vy += 48 * dt; p.vx *= 1 - dt * 0.45; }
          const dx = p.x - pointer.x, dy = p.y - pointer.y;
          const distance = Math.hypot(dx, dy);
          const breeze = distance > 1 && distance < 125 ? (1 - distance / 125) * 85 : 0;
          const windPushX = wind.total * (20 + p.depth * 14);
          const windLiftY = -wind.gust * (5 + p.depth * 3) * Math.sin(p.phase * 0.8);
          p.x += (p.vx + windPushX + Math.sin(p.phase) * (8 + p.depth * 5) + (dx / (distance || 1)) * breeze + pointer.velocity * 0.1) * dt;
          p.y += (p.vy + windLiftY + (dy / (distance || 1)) * breeze * 0.35) * dt;
          draw(p);
          if (p.y > height + 40 || p.x > width + 80 || p.x < -80 || (p.burst && p.age > 6.5)) {
            if (p.burst) petals.splice(i, 1);
            else {
              const fromBranch = Math.random() < 0.8;
              Object.assign(
                p,
                makePetal(p.depth, false, fromBranch),
                fromBranch ? {} : { y: -30 }
              );
            }
          }
        }
      }
      frame = !motion.matches && !document.hidden ? requestAnimationFrame(animate) : 0;
    };

    const resume = () => {
      if (motion.matches || document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        ctx.clearRect(0, 0, width, height);
      } else if (!frame) {
        last = 0;
        frame = requestAnimationFrame(animate);
      }
    };

    const move = (event: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      const x = event.clientX - rect.left;
      pointer.velocity = Math.max(-130, Math.min(130, (x - pointer.x) * 4));
      pointer.x = x;
      pointer.y = event.clientY - rect.top;
    };
    const leave = () => {
      pointer.x = -1000;
      pointer.y = -1000;
      pointer.velocity = 0;
    };
    const burst = (event: MouseEvent) => {
      if (motion.matches || (event.target instanceof Element && event.target.closest("button, input, a, form, .winter-auth-card, .construction-shell"))) return;
      const rect = stage.getBoundingClientRect();
      for (let i = 0; i < 10; i++) {
        const p = makePetal(1, true);
        p.x = event.clientX - rect.left + (Math.random() - 0.5) * 20;
        p.y = event.clientY - rect.top + (Math.random() - 0.5) * 20;
        p.vx = (Math.random() - 0.5) * 190;
        p.vy = -50 - Math.random() * 80;
        petals.push(p);
      }
      if (petals.length > 60) petals.splice(0, petals.length - 60);
      console.assert(petals.length <= 60, "Sakura particle cap exceeded");
    };

    resize();
    for (const [depth, count] of depthCounts.entries()) for (let i = 0; i < count; i++) petals.push(makePetal(depth));
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerleave", leave);
    if (allowBurst) stage.addEventListener("click", burst);
    motion.addEventListener("change", resume);
    document.addEventListener("visibilitychange", resume);
    resume();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", leave);
      if (allowBurst) stage.removeEventListener("click", burst);
      motion.removeEventListener("change", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [containerRef, density, allowBurst, align]);

  return <canvas ref={canvasRef} className="sakura-petals" aria-hidden="true" />;
}
