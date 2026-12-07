"use client";

import type { CustomField } from "@puckeditor/core";
import type { ElementFrame } from "../style-schema";

function LockGlyph({ locked }: { locked: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      {locked ? (
        <path d="M5 7V5a3 3 0 0 1 6 0v2" />
      ) : (
        <path d="M5 7V5a3 3 0 0 1 5.6-1.5" />
      )}
    </svg>
  );
}

function RotateGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      className="h-3 w-3"
      aria-hidden="true"
    >
      <path d="M13 8a5 5 0 1 1-1.5-3.5" />
      <path d="M13 2.5v3h-3" />
    </svg>
  );
}

export function createArrangeField(
  label = "Vị trí & Kích thước"
): CustomField<ElementFrame | undefined> {
  return {
    type: "custom",
    label,
    render: ({ value, onChange }) => {
      const frame: ElementFrame = value ?? {};
      const patch = (next: Partial<ElementFrame>) => {
        onChange({ ...frame, ...next });
      };

      const isLocked = Boolean(frame.lockRatio);
      const ratio =
        typeof frame.w === "number" &&
        typeof frame.h === "number" &&
        frame.h > 0
          ? frame.w / frame.h
          : null;

      const handleWidthChange = (raw: string) => {
        if (raw === "") {
          patch({ w: undefined });
          return;
        }
        const nextW = Math.max(16, Math.min(3000, Math.round(Number(raw))));
        if (isLocked && ratio && Number.isFinite(ratio)) {
          patch({
            w: nextW,
            h: Math.max(16, Math.round(nextW / ratio)),
          });
        } else {
          patch({ w: nextW });
        }
      };

      const handleHeightChange = (raw: string) => {
        if (raw === "") {
          patch({ h: undefined });
          return;
        }
        const nextH = Math.max(16, Math.min(5000, Math.round(Number(raw))));
        if (isLocked && ratio && Number.isFinite(ratio)) {
          patch({
            w: Math.max(16, Math.round(nextH * ratio)),
            h: nextH,
          });
        } else {
          patch({ h: nextH });
        }
      };

      return (
        <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center justify-between rounded border border-slate-200 bg-white px-2 py-1">
              <span className="text-[11px] font-semibold text-slate-500">X</span>
              <input
                type="number"
                value={frame.x ?? ""}
                placeholder="Tự động"
                onChange={(e) =>
                  patch({
                    x:
                      e.target.value === ""
                        ? undefined
                        : Math.round(Number(e.target.value)),
                  })
                }
                className="w-16 text-right font-mono text-xs text-slate-800 placeholder:text-slate-300 focus:outline-none"
              />
            </label>
            <label className="flex items-center justify-between rounded border border-slate-200 bg-white px-2 py-1">
              <span className="text-[11px] font-semibold text-slate-500">Y</span>
              <input
                type="number"
                value={frame.y ?? ""}
                placeholder="Tự động"
                onChange={(e) =>
                  patch({
                    y:
                      e.target.value === ""
                        ? undefined
                        : Math.round(Number(e.target.value)),
                  })
                }
                className="w-16 text-right font-mono text-xs text-slate-800 placeholder:text-slate-300 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="flex min-w-0 flex-1 items-center justify-between rounded border border-slate-200 bg-white px-2 py-1">
              <span className="text-[11px] font-semibold text-slate-500">
                Rộng
              </span>
              <input
                type="number"
                min={16}
                max={3000}
                value={frame.w ?? ""}
                placeholder="Auto"
                onChange={(e) => handleWidthChange(e.target.value)}
                className="w-14 text-right font-mono text-xs text-slate-800 placeholder:text-slate-300 focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() => patch({ lockRatio: !isLocked })}
              title={isLocked ? "Bỏ khóa tỷ lệ" : "Khóa tỷ lệ Rộng/Cao"}
              className={`rounded border p-1.5 transition ${
                isLocked
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-400 hover:text-slate-700"
              }`}
            >
              {isLocked ? (
                <LockGlyph locked />
              ) : (
                <LockGlyph locked={false} />
              )}
            </button>

            <label className="flex min-w-0 flex-1 items-center justify-between rounded border border-slate-200 bg-white px-2 py-1">
              <span className="text-[11px] font-semibold text-slate-500">
                Cao
              </span>
              <input
                type="number"
                min={16}
                max={5000}
                value={frame.h ?? ""}
                placeholder="Auto"
                onChange={(e) => handleHeightChange(e.target.value)}
                className="w-14 text-right font-mono text-xs text-slate-800 placeholder:text-slate-300 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center gap-2 pt-0.5">
            <label className="flex min-w-0 flex-1 items-center justify-between rounded border border-slate-200 bg-white px-2 py-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <RotateGlyph />
                Xoay (°)
              </span>
              <input
                type="number"
                min={-360}
                max={360}
                value={frame.rotate ?? 0}
                onChange={(e) =>
                  patch({
                    rotate: Math.max(-360, Math.min(360, Number(e.target.value) || 0)),
                  })
                }
                className="w-14 text-right font-mono text-xs text-slate-800 focus:outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => patch({ rotate: 0 })}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
            >
              0°
            </button>
          </div>
        </div>
      );
    },
  };
}
