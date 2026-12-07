"use client";

import type { CustomField } from "@puckeditor/core";
import {
  GOOGLE_FONT_OPTIONS,
  type ElementVisualStyle,
} from "../style-schema";
import { ColorSwatchPicker } from "./color-field";

export function createTypographyField(
  label = "Chữ & Kiểu dáng (Typography)"
): CustomField<ElementVisualStyle | undefined> {
  return {
    type: "custom",
    label,
    render: ({ value, onChange }) => {
      const style: ElementVisualStyle = value ?? {};
      const patch = (next: Partial<ElementVisualStyle>) => {
        onChange({ ...style, ...next });
      };

      const fontSize = style.fontSize ?? 16;

      return (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          {/* Font family */}
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Font chữ
            </label>
            <select
              value={style.fontFamily ?? ""}
              onChange={(e) =>
                patch({ fontFamily: e.target.value || undefined })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
            >
              <option value="">Mặc định theo trang</option>
              {GOOGLE_FONT_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          {/* Font size slider + stepper */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-600">
                Kích cỡ chữ
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    patch({ fontSize: Math.max(10, fontSize - 2) })
                  }
                  className="h-5 w-5 rounded border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-100"
                >
                  -
                </button>
                <span className="w-10 text-center font-mono text-[11px] font-semibold text-slate-800">
                  {style.fontSize ? `${style.fontSize}px` : "Auto"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    patch({ fontSize: Math.min(96, fontSize + 2) })
                  }
                  className="h-5 w-5 rounded border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-100"
                >
                  +
                </button>
              </div>
            </div>
            <input
              type="range"
              min={12}
              max={84}
              value={style.fontSize ?? 18}
              onChange={(e) => patch({ fontSize: Number(e.target.value) })}
              className="w-full accent-[#4f75ff]"
            />
          </div>

          {/* Font weight & Alignment */}
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Độ đậm
              </label>
              <select
                value={style.fontWeight ?? ""}
                onChange={(e) =>
                  patch({
                    fontWeight: (e.target.value || undefined) as
                      | ElementVisualStyle["fontWeight"]
                      | undefined,
                  })
                }
                className="w-full min-w-0 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="">Mặc định</option>
                <option value="400">Thường (400)</option>
                <option value="500">Vừa (500)</option>
                <option value="600">Khá đậm (600)</option>
                <option value="700">Đậm (700)</option>
                <option value="800">Rất đậm (800)</option>
              </select>
            </div>

            <div className="min-w-0">
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Căn lề
              </label>
              <div className="grid grid-cols-3 overflow-hidden rounded-md border border-slate-300 bg-white">
                {(["left", "center", "right"] as const).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() => patch({ textAlign: al })}
                    className={`py-1 text-[11px] font-medium ${
                      style.textAlign === al
                        ? "bg-[#4f75ff] text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {al === "left" ? "Trái" : al === "center" ? "Giữa" : "Phải"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Line height & Letter spacing */}
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                <span>Cao dòng</span>
                <span className="font-mono">
                  {style.lineHeight ?? "Auto"}
                </span>
              </div>
              <input
                type="range"
                min={0.9}
                max={2.4}
                step={0.05}
                value={style.lineHeight ?? 1.4}
                onChange={(e) => patch({ lineHeight: Number(e.target.value) })}
                className="w-full min-w-0 accent-[#4f75ff]"
              />
            </div>

            <div className="min-w-0">
              <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                <span>Giãn chữ (px)</span>
                <span className="font-mono">
                  {style.letterSpacing ?? 0}
                </span>
              </div>
              <input
                type="range"
                min={-2}
                max={14}
                step={0.5}
                value={style.letterSpacing ?? 0}
                onChange={(e) =>
                  patch({ letterSpacing: Number(e.target.value) })
                }
                className="w-full min-w-0 accent-[#4f75ff]"
              />
            </div>
          </div>

          {/* Text Color */}
          <ColorSwatchPicker
            label="Màu chữ"
            value={style.textColor}
            onChange={(next) => patch({ textColor: next })}
          />
        </div>
      );
    },
  };
}
