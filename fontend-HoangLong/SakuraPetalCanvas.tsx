"use client";

import { useEffect, useRef, type RefObject } from "react";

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

export function SakuraPetalCanvas({ containerRef }: { containerRef: RefObject<HTMLDivElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const stage = containerRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!stage || !canvas || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const petals: Petal[] = [];
    const pointer = { x: -1000, y: -1000, velocity: 0 };
    let width = 0, height = 0, frame = 0, last = 0;

    const makePetal = (depth: number, burst = false): Petal => ({
      x: Math.random() * width,
      y: burst ? 0 : Math.random() * height,
      size: ([5, 10, 21][depth] ?? 10) + Math.random() * ([3, 5, 7][depth] ?? 5),
      depth,
      vx: 10 + Math.random() * 18 + depth * 7,
      vy: 24 + Math.random() * 25 + depth * 15,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.8,
      phase: Math.random() * Math.PI * 2,
      flip: Math.random() * Math.PI * 2,
      burst,
      age: 0,
    });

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
      ctx.globalAlpha = p.depth === 0 ? 0.48 : p.depth === 2 ? 0.38 : 0.82;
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
        pointer.velocity *= 0.9;
        for (let i = petals.length - 1; i >= 0; i--) {
          const p = petals[i]!;
          p.age += dt;
          p.phase += dt * 2;
          p.angle += p.spin * dt;
          p.flip += dt * 2.7;
          if (p.burst) { p.vy += 135 * dt; p.vx *= 1 - dt * 0.6; }
          const dx = p.x - pointer.x, dy = p.y - pointer.y;
          const distance = Math.hypot(dx, dy);
          const breeze = distance > 1 && distance < 125 ? (1 - distance / 125) * 85 : 0;
          p.x += (p.vx + Math.sin(p.phase) * (8 + p.depth * 5) + (dx / (distance || 1)) * breeze + pointer.velocity * 0.1) * dt;
          p.y += (p.vy + (dy / (distance || 1)) * breeze * 0.35) * dt;
          draw(p);
          if (p.y > height + 40 || p.x > width + 80 || p.x < -80 || (p.burst && p.age > 3)) {
            if (p.burst) petals.splice(i, 1);
            else Object.assign(p, makePetal(p.depth), { y: -30 });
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
      stage.style.setProperty("--sakura-parallax", `${((x / width) - 0.5) * -14}px`);
    };
    const leave = () => { pointer.x = -1000; pointer.y = -1000; pointer.velocity = 0; stage.style.removeProperty("--sakura-parallax"); };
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
    for (const [depth, count] of [8, 15, 3].entries()) for (let i = 0; i < count; i++) petals.push(makePetal(depth));
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerleave", leave);
    stage.addEventListener("click", burst);
    motion.addEventListener("change", resume);
    document.addEventListener("visibilitychange", resume);
    resume();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", leave);
      stage.removeEventListener("click", burst);
      motion.removeEventListener("change", resume);
      document.removeEventListener("visibilitychange", resume);
      stage.style.removeProperty("--sakura-parallax");
    };
  }, [containerRef]);

  return <canvas ref={canvasRef} className="sakura-petals" aria-hidden="true" />;
}
