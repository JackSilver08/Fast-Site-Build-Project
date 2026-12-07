"use client";

import type { CustomField } from "@puckeditor/core";

export const PRESET_SWATCHES = [
  "#0f172a",
  "#334155",
  "#ffffff",
  "#f8fafc",
  "#4f75ff",
  "#2563eb",
  "#7c3aed",
  "#059669",
  "#f59e0b",
  "#dc2626",
];

export function ColorSwatchPicker({
  label,
  value,
  onChange,
  allowTransparent = false,
}: {
  label?: string;
  value?: string;
  onChange: (next: string | undefined) => void;
  allowTransparent?: boolean;
}) {
  const current = value?.trim() || "";
  const colorInputVal = /^#[0-9a-fA-F]{6}$/.test(current) ? current : "#4f75ff";

  return (
    <div className="space-y-2 text-xs">
      {label && (
        <div className="flex items-center justify-between">
          <span className="font-medium text-slate-700">{label}</span>
          {current && (
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="text-[11px] text-slate-400 hover:text-slate-700"
            >
              Mặc định
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {PRESET_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            title={hex}
            onClick={() => onChange(hex)}
            style={{ backgroundColor: hex }}
            className={`h-5 w-5 rounded-full border transition ${
              current.toLowerCase() === hex
                ? "scale-110 border-blue-600 ring-2 ring-blue-500/30"
                : "border-slate-300 hover:scale-105"
            }`}
          />
        ))}
        {allowTransparent && (
          <button
            type="button"
            title="Trong suốt"
            onClick={() => onChange("transparent")}
            className={`h-5 rounded border px-1.5 text-[10px] font-medium ${
              current === "transparent"
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-300 bg-white text-slate-600"
            }`}
          >
            Không nền
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <input
          type="color"
          value={colorInputVal}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
        />
        <input
          type="text"
          value={current}
          placeholder="#4f75ff hoặc để trống"
          onChange={(e) => onChange(e.target.value || undefined)}
          className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] text-slate-800 focus:border-blue-500 focus:outline-none"
        />
      </div>
    </div>
  );
}

export function createColorPickerField(
  label: string,
  allowTransparent = false
): CustomField<string | undefined> {
  return {
    type: "custom",
    label,
    render: ({ value, onChange }) => (
      <ColorSwatchPicker
        value={value}
        onChange={onChange}
        allowTransparent={allowTransparent}
      />
    ),
  };
}
