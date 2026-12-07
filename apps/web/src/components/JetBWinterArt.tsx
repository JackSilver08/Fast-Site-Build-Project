"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AuroraSkyCanvas } from "./AuroraSkyCanvas";

/**
 * Multi-layered Arctic Aurora Borealis sky reserved strictly for the Home hero backdrop:
 * - Static high-detail aurora sky asset (SSR first-paint & non-WebGL fallback)
 * - Live WebGL volumetric 3D aurora curtains, luminous clouds & twinkling starfield
 * - Protective atmospheric vignette so left typography and lower project cards remain high-contrast
 */
export function HeroAuroraSky() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-[440px] overflow-hidden select-none lg:h-[480px]"
    >
      {/* Layer 1: Static fallback Borealis sky (visible before WebGL mount or if WebGL is unavailable) */}
      <div className="jetb-aurora-photo-mask absolute inset-0">
        <Image
          src="/images/jetb/hero-aurora-sky.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[62%_20%] opacity-90"
        />
      </div>

      {/* Layer 2: Real-time WebGL volumetric aurora curtains, luminous cloud veil & twinkling stars */}
      <div className="absolute inset-0">
        <AuroraSkyCanvas variant="hero" />
      </div>

      {/* Layer 3: Protective dark atmospheric vignette over left headline/form & bottom transition */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(90deg, rgba(7,24,42,0.84) 0%, rgba(7,24,42,0.44) 38%, rgba(7,24,42,0.06) 66%, rgba(7,24,42,0.16) 100%), linear-gradient(180deg, rgba(7,24,42,0.18) 0%, rgba(7,24,42,0) 32%, rgba(7,24,42,0.68) 82%, #07182a 100%)",
        }}
      />
    </div>
  );
}

/**
 * Photorealistic snow-capped alpine range with live WebGL aurora sky behind the peaks
 * and synced shimmering reflection on the glacial lake below.
 * Top 34% stays dark and calm for navigation readability; bottom dissolves cleanly into the user card.
 */
export function SidebarMountainBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Layer 1: Static composite fallback (SSR & non-WebGL) */}
      <div className="jetb-sidebar-mountain-mask absolute inset-0">
        <Image
          src="/images/jetb/sidebar-alpine-range.webp"
          alt=""
          fill
          priority
          sizes="270px"
          className="object-cover object-bottom opacity-90"
        />
      </div>

      {/* Layer 2: Live WebGL Arctic sky behind the peaks + synced glacial lake reflection below */}
      <div className="absolute inset-0">
        <AuroraSkyCanvas variant="sidebar" />
      </div>

      {/* Layer 3: Stationary snow-capped alpine mountain foreground (transparent sky & misty lake edge) */}
      <div className="absolute inset-0">
        <Image
          src="/images/jetb/sidebar-alpine-mountains.webp"
          alt=""
          fill
          priority
          sizes="270px"
          className="object-cover object-bottom"
        />
      </div>

      {/* Layer 4: Clean readability gradients for top menu links and bottom account card */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(180deg, #091930 0%, rgba(9,25,48,0.92) 26%, rgba(9,25,48,0.14) 46%, rgba(7,23,45,0.06) 78%, rgba(7,23,45,0.82) 92%, #07172d 100%)",
        }}
      />
    </div>
  );
}

/**
 * Isolated 3D frosted-glass browser + golden lattice tower crane + sculpted glacier ice centerpiece.
 * Supports subtle damped desktop mouse parallax; automatically disabled for touch & prefers-reduced-motion.
 */
export function HeroWinterConstructionArt() {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointerQuery = window.matchMedia("(pointer: fine)");
    if (reducedQuery.matches || !finePointerQuery.matches) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || document.hidden) return;
      const el = frameRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      // Normalize pointer relative to viewport around the hero scene with tiny ±7px / ±4px amplitude
      const nx = Math.max(-1, Math.min(1, (e.clientX - (rect.left + rect.width * 0.5)) / 520));
      const ny = Math.max(-1, Math.min(1, (e.clientY - (rect.top + rect.height * 0.5)) / 360));
      setOffset({ x: nx * 7, y: ny * 4 });
    };

    const handlePointerLeave = () => setOffset({ x: 0, y: 0 });

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
    };
  }, []);

  return (
    <div
      ref={frameRef}
      aria-hidden="true"
      className="pointer-events-none relative -my-2 hidden w-full max-w-[390px] select-none justify-self-end lg:block xl:max-w-[445px]"
    >
      {/* Unified ice-lake reflection glow & grounded contact shadow directly under the glacier crystals */}
      <div
        className="absolute inset-x-[7%] -bottom-2 h-11 rounded-full"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 68% 58% at 50% 45%, rgba(92, 178, 255, 0.34), rgba(24, 96, 176, 0.16) 56%, transparent 78%)",
        }}
      />
      <div
        className="absolute inset-x-[12%] bottom-1 h-4 rounded-full bg-[#020a16]/75 blur-md"
      />

      {/* Crisp RGBA 3D render with tiny mouse-only parallax (zero idle wobble) */}
      <div
        className="relative transition-transform duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none"
        style={{
          transform: `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)`,
        }}
      >
        <Image
          src="/images/jetb/hero-construction-3d.webp"
          alt=""
          width={1120}
          height={783}
          priority
          sizes="(min-width: 1536px) 445px, (min-width: 1024px) 390px, 100vw"
          className="h-auto w-full drop-shadow-[0_22px_38px_rgba(3,12,28,0.72)]"
        />
      </div>
    </div>
  );
}
