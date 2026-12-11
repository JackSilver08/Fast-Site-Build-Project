"use client";

import { Moon } from "lucide-react";

/** Crisp 5-petal cherry blossom glyph readable at 14px–16px (replaces busy Lucide Flower2 at small sizes). */
export function SakuraFlowerIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2.2c1.25 0 2.6 1.55 2.6 3.55 0 1.48-.88 2.95-2.05 3.85-.34.26-.76.26-1.1 0C10.28 8.7 9.4 7.23 9.4 5.75 9.4 3.75 10.75 2.2 12 2.2Zm8.95 6.45c.38 1.18-.65 2.95-2.55 3.57-1.42.46-3.08.1-4.3-.72-.35-.24-.48-.64-.35-1.05.48-1.4 1.58-2.67 3-3.13 1.9-.62 3.82.15 4.2 1.33Zm-3.42 10.5c-1.02.74-3.02.31-4.2-1.31-.88-1.2-1.04-2.9-.62-4.32.12-.4.46-.65.88-.65 1.48 0 3.04.64 3.92 1.85 1.18 1.62 1.03 3.69.02 4.43Zm-11.06 0c-1.01-.74-1.16-2.81.02-4.43.88-1.21 2.44-1.85 3.92-1.85.42 0 .76.25.88.65.42 1.42.26 3.12-.62 4.32-1.18 1.62-3.18 2.05-4.2 1.31Zm-3.42-10.5c.38-1.18 2.3-1.95 4.2-1.33 1.42.46 2.52 1.73 3 3.13.13.41 0 .81-.35 1.05-1.22.82-2.88 1.18-4.3.72-1.9-.62-2.93-2.39-2.55-3.57Z" />
      <circle cx="12" cy="12" r="2.05" fill="currentColor" opacity="0.55" />
    </svg>
  );
}


export function ThemeSwitcher({ theme, onChange }: { theme: "winter" | "sakura"; onChange: (theme: "winter" | "sakura") => void }) {
  const isSakura = theme === "sakura";
  return (
    <div className="auth-theme-switch shrink-0" role="group" aria-label="Chủ đề giao diện">
      <span aria-hidden="true" className={`auth-theme-thumb${isSakura ? " is-sakura" : ""}`} />
      <button type="button" title="Đêm Bắc Cực" aria-label="Chủ đề Đêm Bắc Cực" aria-pressed={!isSakura} onClick={() => onChange("winter")}>
        <Moon size={15} fill="currentColor" aria-hidden="true" />
      </button>
      <button type="button" title="Hoa anh đào" aria-label="Chủ đề Hoa anh đào" aria-pressed={isSakura} onClick={() => onChange("sakura")}>
        <SakuraFlowerIcon />
      </button>
    </div>
  );
}
