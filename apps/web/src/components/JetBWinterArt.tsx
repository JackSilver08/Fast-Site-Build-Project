"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { JetBTheme } from "@/lib/studio-helpers";
import { AuroraSkyCanvas } from "./AuroraSkyCanvas";
import { SakuraSceneCanvas } from "./SakuraSceneCanvas";

interface HeroSkyProps {
  theme?: JetBTheme;
  leavingTheme?: JetBTheme | null;
  transitionPulse?: { id: number; to: JetBTheme } | null;
}

/**
 * Dual-theme atmospheric Home hero backdrop:
 * - Winter: Arctic Aurora Borealis (static fallback + live WebGL curtains + dark vignette)
 * - Sakura: Pastel spring sky + WebGL swaying cherry-blossom canopy + subtle Hero-only petals
 * Unmounts the inactive theme's WebGL canvas cleanly after the 860ms twilight crossfade.
 */
export function HeroAuroraSky({
  theme = "winter",
  leavingTheme = null,
  transitionPulse = null,
}: HeroSkyProps) {
  const isSakura = theme === "sakura";
  const showWinter = !isSakura || leavingTheme === "winter";
  const showSakura = isSakura || leavingTheme === "sakura";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-[440px] overflow-hidden select-none lg:h-[480px]"
    >
      {/* Winter Arctic Borealis sky layer */}
      {showWinter && (
        <div
          className={`jetb-theme-layer absolute inset-0 ${
            isSakura ? "opacity-0" : "opacity-100"
          }`}
        >
          <div className="jetb-aurora-photo-mask absolute inset-0">
            <Image
              src="/images/jetb/hero-aurora-sky.webp"
              alt=""
              fill
              priority={!isSakura}
              sizes="100vw"
              className="object-cover object-[62%_20%] opacity-90"
            />
          </div>
          <div className="absolute inset-0">
            <AuroraSkyCanvas variant="hero" />
          </div>
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(90deg, rgba(7,24,42,0.84) 0%, rgba(7,24,42,0.44) 38%, rgba(7,24,42,0.06) 66%, rgba(7,24,42,0.16) 100%), linear-gradient(180deg, rgba(7,24,42,0.18) 0%, rgba(7,24,42,0) 32%, rgba(7,24,42,0.68) 82%, #07182a 100%)",
            }}
          />
        </div>
      )}

      {/* Sakura Blossom pastel sky + distant cherry-blossom hills + top-anchored WebGL canopy */}
      {showSakura && (
        <div
          className={`jetb-theme-layer absolute inset-0 ${
            isSakura ? "opacity-100 scale-100" : "opacity-0 scale-[1.015]"
          }`}
        >
          <Image
            src="/images/jetb/login-sakura-sky.webp"
            alt=""
            fill
            priority={isSakura}
            sizes="100vw"
            className="object-cover object-bottom opacity-95"
          />
          {/* Pastel lavender-blue upper-right sky atmosphere + warm blush left wash */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(ellipse 56% 62% at 72% 28%, rgba(214, 212, 248, 0.44), transparent 72%), radial-gradient(ellipse 52% 48% at 62% 74%, rgba(246, 186, 218, 0.28), transparent 70%), linear-gradient(104deg, rgba(255, 246, 251, 0.72) 0%, rgba(252, 238, 246, 0.26) 44%, rgba(232, 228, 250, 0.22) 76%, rgba(250, 244, 247, 0.36) 100%)",
            }}
          />
          {/* Procedural animated cherry-blossom canopy + directional wind + click-to-drop + swallow flocks */}
          <div className="jetb-hero-canopy-mask absolute inset-x-0 top-[56px] bottom-0 z-[2]">
            <SakuraSceneCanvas
              variant="hero"
              petalsEnabled
              birdsEnabled
              interactive
            />
          </div>
          {/* Protective left readability veil + seamless bottom melt into #faf4f7 */}
          <div
            className="absolute inset-0 z-[1]"
            style={{
              backgroundImage:
                "radial-gradient(ellipse 52% 48% at 24% 52%, rgba(255,248,252,0.52) 0%, rgba(255,248,252,0.22) 55%, rgba(255,248,252,0) 100%), linear-gradient(180deg, rgba(255,250,253,0.06) 0%, rgba(255,250,253,0) 62%, rgba(250,244,247,0.8) 88%, #faf4f7 100%)",
            }}
          />
        </div>
      )}

      {/* Brief Dawn / Dusk twilight bloom during theme switch */}
      {transitionPulse && (
        <div
          key={transitionPulse.id}
          className={`auth-twilight-wash pointer-events-none absolute inset-0 z-[4] ${
            transitionPulse.to === "sakura" ? "is-dawn" : "is-dusk"
          }`}
        />
      )}
    </div>
  );
}

interface SidebarBackdropProps {
  theme?: JetBTheme;
  leavingTheme?: JetBTheme | null;
}

/**
 * Dual-theme Sidebar scenic backdrop:
 * - Winter: Snow-capped alpine range with live WebGL aurora sky & lake shimmer
 * - Sakura: Soft misty lavender-pink hills & cherry-blossom bough (static WebP, zero extra WebGL context)
 */
export function SidebarMountainBackdrop({
  theme = "winter",
  leavingTheme = null,
}: SidebarBackdropProps) {
  const isSakura = theme === "sakura";
  const showWinter = !isSakura || leavingTheme === "winter";
  const showSakura = isSakura || leavingTheme === "sakura";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {showWinter && (
        <div
          className={`jetb-theme-layer absolute inset-0 ${
            isSakura ? "opacity-0" : "opacity-100"
          }`}
        >
          <div className="jetb-sidebar-mountain-mask absolute inset-0">
            <Image
              src="/images/jetb/sidebar-alpine-range.webp"
              alt=""
              fill
              priority={!isSakura}
              sizes="270px"
              className="object-cover object-bottom opacity-90"
            />
          </div>
          <div className="absolute inset-0">
            <AuroraSkyCanvas variant="sidebar" />
          </div>
          <div className="absolute inset-0">
            <Image
              src="/images/jetb/sidebar-alpine-mountains.webp"
              alt=""
              fill
              priority={!isSakura}
              sizes="270px"
              className="object-cover object-bottom"
            />
          </div>
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(180deg, #091930 0%, rgba(9,25,48,0.92) 26%, rgba(9,25,48,0.14) 46%, rgba(7,23,45,0.06) 78%, rgba(7,23,45,0.82) 92%, #07172d 100%)",
            }}
          />
        </div>
      )}

      {showSakura && (
        <div
          className={`jetb-theme-layer absolute inset-0 ${
            isSakura ? "opacity-100" : "opacity-0"
          }`}
        >
          <Image
            src="/images/jetb/sidebar-sakura-mountains.webp"
            alt=""
            fill
            priority={isSakura}
            sizes="270px"
            className="object-cover object-bottom"
          />
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(180deg, rgba(252,243,247,0.88) 0%, rgba(252,243,247,0.34) 30%, rgba(252,243,247,0) 45%, rgba(249,235,243,0) 85%, rgba(249,235,243,0.46) 96%, #f9ebf3 100%)",
            }}
          />
          {/* Code-drawn blooming cherry blossom tree curving over the misty hills (wind + click to shake petals) */}
          <SakuraSceneCanvas
            variant="sidebar"
            petalsEnabled
            birdsEnabled={false}
            interactive
            className="z-[1]"
          />
        </div>
      )}
    </div>
  );
}

/**
 * Isolated 3D frosted-glass browser + golden lattice tower crane centerpiece.
 * Crossfades in-place between Ice-Blue Glacier (Winter) and Rose-Quartz Sakura (Light)
 * with subtle damped desktop mouse parallax; automatically disabled for touch & reduced motion.
 */
export function HeroWinterConstructionArt({
  theme = "winter",
}: {
  theme?: JetBTheme;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const isSakura = theme === "sakura";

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
      {/* Unified crystal reflection glow & grounded contact shadow */}
      <div
        className={`jetb-theme-layer absolute inset-x-[7%] -bottom-2 h-11 rounded-full ${
          isSakura ? "opacity-0" : "opacity-100"
        }`}
        style={{
          backgroundImage:
            "radial-gradient(ellipse 68% 58% at 50% 45%, rgba(92, 178, 255, 0.34), rgba(24, 96, 176, 0.16) 56%, transparent 78%)",
        }}
      />
      <div
        className={`jetb-theme-layer absolute inset-x-[7%] -bottom-2 h-11 rounded-full ${
          isSakura ? "opacity-100" : "opacity-0"
        }`}
        style={{
          backgroundImage:
            "radial-gradient(ellipse 70% 60% at 50% 45%, rgba(235, 134, 182, 0.34), rgba(214, 108, 160, 0.14) 58%, transparent 78%)",
        }}
      />
      <div
        className={`absolute inset-x-[12%] bottom-1 h-4 rounded-full blur-md transition-colors duration-500 ${
          isSakura ? "bg-[#a44c7c]/22" : "bg-[#020a16]/75"
        }`}
      />

      {/* Pixel-aligned RGBA 3D renders crossfading in-place with tiny mouse-only parallax */}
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
          priority={!isSakura}
          sizes="(min-width: 1536px) 445px, (min-width: 1024px) 390px, 100vw"
          className={`jetb-theme-layer h-auto w-full drop-shadow-[0_22px_38px_rgba(3,12,28,0.72)] ${
            isSakura ? "opacity-0" : "opacity-100"
          }`}
        />
        <Image
          src="/images/jetb/hero-construction-3d-sakura.webp"
          alt=""
          width={1120}
          height={783}
          priority={isSakura}
          sizes="(min-width: 1536px) 445px, (min-width: 1024px) 390px, 100vw"
          className={`jetb-theme-layer absolute inset-0 h-auto w-full drop-shadow-[0_20px_32px_rgba(154,74,116,0.24)] ${
            isSakura ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>
    </div>
  );
}
