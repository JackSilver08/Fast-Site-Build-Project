"use client";

import type { CustomField } from "@puckeditor/core";
import type { ElementVisualStyle } from "../style-schema";

function LinkGlyph({ linked }: { linked: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      className="h-3 w-3"
      aria-hidden="true"
    >
      <path d="M6.5 9.5a3 3 0 0 0 4.2.3l2.2-2.2a3 3 0 0 0-4.2-4.2L7.5 4.6" />
      <path d="M9.5 6.5a3 3 0 0 0-4.2-.3L3.1 8.4a3 3 0 0 0 4.2 4.2l1.2-1.2" />
      {!linked && <path d="M2.5 2.5l11 11" />}
    </svg>
  );
}

export function CornerRadiusControls({
  style,
  onPatch,
}: {
  style: ElementVisualStyle;
  onPatch: (next: Partial<ElementVisualStyle>) => void;
}) {
  const fallback = style.borderRadius ?? 0;
  const tl = style.radiusTL ?? fallback;
  const tr = style.radiusTR ?? fallback;
  const br = style.radiusBR ?? fallback;
  const bl = style.radiusBL ?? fallback;
  const isLinked =
    style.radiusLinked !== undefined
      ? style.radiusLinked
      : tl === tr && tr === br && br === bl;

  const setAll = (val: number) => {
    const clean = Math.max(0, Math.min(9999, Math.round(val) || 0));
    onPatch({
      radiusLinked: true,
      borderRadius: clean,
      radiusTL: clean,
      radiusTR: clean,
      radiusBR: clean,
      radiusBL: clean,
    });
  };

  const toggleLink = () => {
    if (isLinked) {
      onPatch({
        radiusLinked: false,
        radiusTL: tl,
        radiusTR: tr,
        radiusBR: br,
        radiusBL: bl,
      });
    } else {
      onPatch({
        radiusLinked: true,
        borderRadius: tl,
        radiusTL: tl,
        radiusTR: tl,
        radiusBR: tl,
        radiusBL: tl,
      });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-600">
          Bo góc {isLinked ? "(4 góc)" : "(từng góc)"}
        </span>
        <button
          type="button"
          onClick={toggleLink}
          title={
            isLinked
              ? "Bỏ liên kết để bo riêng từng góc"
              : "Liên kết cả 4 góc cùng giá trị"
          }
          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
            isLinked
              ? "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
              : "border-blue-500 bg-blue-50 text-blue-700"
          }`}
        >
          {isLinked ? (
            <>
              <LinkGlyph linked /> Liên kết
            </>
          ) : (
            <>
              <LinkGlyph linked={false} /> Riêng góc
            </>
          )}
        </button>
      </div>

      {isLinked ? (
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={64}
            step={1}
            value={Math.min(64, tl)}
            onChange={(e) => setAll(Number(e.target.value))}
            className="min-w-0 flex-1 accent-[#4f75ff]"
          />
          <input
            type="number"
            min={0}
            max={9999}
            value={tl}
            onChange={(e) => setAll(Number(e.target.value))}
            className="w-14 rounded border border-slate-300 bg-white px-1.5 py-1 text-center font-mono text-[11px]"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { key: "radiusTL" as const, label: "Trên trái", val: tl },
            { key: "radiusTR" as const, label: "Trên phải", val: tr },
            { key: "radiusBL" as const, label: "Dưới trái", val: bl },
            { key: "radiusBR" as const, label: "Dưới phải", val: br },
          ].map((c) => (
            <label
              key={c.key}
              className="flex items-center justify-between gap-1 rounded border border-slate-200 bg-white px-2 py-1"
            >
              <span className="text-[10px] text-slate-500">{c.label}</span>
              <input
                type="number"
                min={0}
                max={9999}
                value={c.val}
                onChange={(e) =>
                  onPatch({
                    radiusLinked: false,
                    [c.key]: Math.max(0, Math.min(9999, Number(e.target.value) || 0)),
                  })
                }
                className="w-11 text-right font-mono text-[11px] font-medium text-slate-800 focus:outline-none"
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function createCornerRadiusField(
  label = "Bo góc độc lập"
): CustomField<ElementVisualStyle | undefined> {
  return {
    type: "custom",
    label,
    render: ({ value, onChange }) => {
      const style: ElementVisualStyle = value ?? {};
      return (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <CornerRadiusControls
            style={style}
            onPatch={(next) => onChange({ ...style, ...next })}
          />
        </div>
      );
    },
  };
}
