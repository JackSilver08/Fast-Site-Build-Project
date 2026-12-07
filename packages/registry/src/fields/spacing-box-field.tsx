"use client";

import type { CustomField } from "@puckeditor/core";
import type { ElementVisualStyle } from "../style-schema";
import { ColorSwatchPicker } from "./color-field";
import { CornerRadiusControls } from "./corner-radius-field";

export function createSpacingBoxField(
  label = "Nền, Bo góc & Khoảng cách",
  options?: { showPadding?: boolean; showRadius?: boolean; showShadow?: boolean }
): CustomField<ElementVisualStyle | undefined> {
  const showPadding = options?.showPadding !== false;
  const showRadius = options?.showRadius !== false;
  const showShadow = options?.showShadow !== false;

  return {
    type: "custom",
    label,
    render: ({ value, onChange }) => {
      const style: ElementVisualStyle = value ?? {};
      const patch = (next: Partial<ElementVisualStyle>) => {
        onChange({ ...style, ...next });
      };

      return (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <ColorSwatchPicker
            label="Màu nền khối"
            value={style.backgroundColor}
            onChange={(next) => patch({ backgroundColor: next })}
            allowTransparent
          />

          <ColorSwatchPicker
            label="Màu chữ mặc định"
            value={style.textColor}
            onChange={(next) => patch({ textColor: next })}
          />

          <div className="space-y-2 border-t border-slate-200 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700">
                Ảnh nền khối (Background Image)
              </span>
              {style.backgroundImage && (
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      backgroundImage: undefined,
                      backgroundOverlay: undefined,
                    })
                  }
                  className="text-[11px] font-medium text-rose-600 hover:underline"
                >
                  Xóa ảnh nền
                </button>
              )}
            </div>
            <input
              type="text"
              value={style.backgroundImage ?? ""}
              onChange={(e) =>
                patch({ backgroundImage: e.target.value.trim() || undefined })
              }
              placeholder="URL ảnh (hoặc chọn ở tab Ảnh bên trái)..."
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
            />
            {style.backgroundImage && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-0.5 block text-[10px] text-slate-500">
                    Cách phủ ảnh
                  </label>
                  <select
                    value={style.backgroundSize ?? "cover"}
                    onChange={(e) =>
                      patch({
                        backgroundSize: e.target.value as ElementVisualStyle["backgroundSize"],
                      })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                  >
                    <option value="cover">Phủ kín (Cover)</option>
                    <option value="contain">Hiển thị hết (Contain)</option>
                    <option value="auto">Kích thước gốc</option>
                  </select>
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] text-slate-500">
                    Lớp phủ đọc chữ
                  </label>
                  <select
                    value={style.backgroundOverlay ?? ""}
                    onChange={(e) =>
                      patch({
                        backgroundOverlay: e.target.value || undefined,
                      })
                    }
                    className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                  >
                    <option value="">Không có lớp phủ</option>
                    <option value="rgba(15, 23, 42, 0.35)">Tối nhẹ (35%)</option>
                    <option value="rgba(15, 23, 42, 0.6)">Tối đậm (60%)</option>
                    <option value="rgba(255, 255, 255, 0.55)">Sáng mờ (55%)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {showPadding && (
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2">
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                  <span>Đệm trên/dưới</span>
                  <span className="font-mono">
                    {style.paddingTop ?? "Auto"}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={140}
                  step={4}
                  value={style.paddingTop ?? 24}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    patch({ paddingTop: v, paddingBottom: v });
                  }}
                  className="w-full accent-[#4f75ff]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                  <span>Đệm trái/phải</span>
                  <span className="font-mono">{style.paddingX ?? "Auto"}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={4}
                  value={style.paddingX ?? 24}
                  onChange={(e) => patch({ paddingX: Number(e.target.value) })}
                  className="w-full accent-[#4f75ff]"
                />
              </div>
            </div>
          )}

          {(showRadius || showShadow) && (
            <div className="space-y-2.5 border-t border-slate-200 pt-2">
              {showRadius && (
                <CornerRadiusControls style={style} onPatch={patch} />
              )}

              <div className="grid grid-cols-2 gap-2">
                {showShadow && (
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Đổ bóng
                    </label>
                    <select
                      value={style.shadow ?? "none"}
                      onChange={(e) =>
                        patch({
                          shadow: e.target.value as ElementVisualStyle["shadow"],
                        })
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="none">Không</option>
                      <option value="sm">Nhẹ</option>
                      <option value="md">Vừa</option>
                      <option value="lg">Nổi sâu</option>
                    </select>
                  </div>
                )}

                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                    <span>Độ rõ nét</span>
                    <span className="font-mono">{style.opacity ?? 100}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={style.opacity ?? 100}
                    onChange={(e) => patch({ opacity: Number(e.target.value) })}
                    className="w-full accent-[#4f75ff]"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-600">
                Độ dày viền (px)
              </label>
              <input
                type="number"
                min={0}
                max={10}
                value={style.borderWidth ?? 0}
                onChange={(e) =>
                  patch({ borderWidth: Number(e.target.value) })
                }
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-600">
                Màu viền
              </label>
              <input
                type="color"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(style.borderColor ?? "")
                    ? style.borderColor
                    : "#e2e8f0"
                }
                onChange={(e) => patch({ borderColor: e.target.value })}
                className="h-7 w-full cursor-pointer rounded border border-slate-300 bg-white p-0.5"
              />
            </div>
          </div>
        </div>
      );
    },
  };
}
