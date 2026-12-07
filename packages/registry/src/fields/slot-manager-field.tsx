"use client";

import { createUsePuck, useGetPuck, type CustomField } from "@puckeditor/core";
import type { CanonicalBlock } from "../types";

const usePuckSelect = createUsePuck();

export function createSlotManagerField(options: {
  label: string;
  slotName: string;
  addButtons: Array<{ componentType: string; label: string }>;
}): CustomField<any> {
  return {
    type: "custom",
    label: options.label,
    render: () => {
      const selectedItem = usePuckSelect((s) => s.selectedItem);
      const getPuck = useGetPuck();

      if (!selectedItem) return <div />;
      const parentId = String(selectedItem.props?.id ?? "");
      const zone = `${parentId}:${options.slotName}`;
      const rawItems = selectedItem.props?.[options.slotName];
      const items: CanonicalBlock[] = Array.isArray(rawItems) ? rawItems : [];

      function handleAdd(componentType: string) {
        if (!parentId) return;
        getPuck().dispatch({
          type: "insert",
          componentType,
          destinationIndex: items.length,
          destinationZone: zone,
        });
      }

      function handleSelectChild(childId: string) {
        const { dispatch, getSelectorForId } = getPuck();
        const selector = getSelectorForId(childId);
        if (selector) {
          dispatch({
            type: "setUi",
            ui: { itemSelector: selector },
          });
        }
      }

      function handleMove(fromIndex: number, toIndex: number) {
        if (toIndex < 0 || toIndex >= items.length) return;
        getPuck().dispatch({
          type: "reorder",
          sourceIndex: fromIndex,
          destinationIndex: toIndex,
          destinationZone: zone,
        });
      }

      function handleRemove(index: number) {
        getPuck().dispatch({
          type: "remove",
          index,
          zone,
        });
      }

      return (
        <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {options.addButtons.map((btn) => (
              <button
                key={btn.componentType}
                type="button"
                onClick={() => handleAdd(btn.componentType)}
                className="inline-flex items-center gap-1 rounded-md bg-[#4f75ff] px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-[#3d64f5]"
              >
                + {btn.label}
              </button>
            ))}
          </div>

          {items.length === 0 ? (
            <p className="rounded border border-dashed border-slate-300 bg-white px-2.5 py-2 text-[11px] text-slate-400">
              Chưa có nút nào. Bấm nút màu xanh phía trên để thêm nhanh.
            </p>
          ) : (
            <div className="space-y-1.5">
              {items.map((child, idx) => {
                const childId = String(child.props?.id ?? idx);
                const childLabel = String(
                  child.props?.label ??
                    child.props?.text ??
                    child.props?.headline ??
                    child.type
                );
                return (
                  <div
                    key={childId}
                    className="flex items-center justify-between gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectChild(childId)}
                      title="Click để sửa chữ, màu và Flow của nút này"
                      className="min-w-0 flex-1 truncate text-left font-medium text-slate-800 hover:text-[#4f75ff]"
                    >
                      {childLabel}
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMove(idx, idx - 1)}
                        title="Đẩy lên"
                        className="rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => handleMove(idx, idx + 1)}
                        title="Đẩy xuống"
                        className="rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(idx)}
                        title="Xóa"
                        className="rounded px-1.5 py-0.5 text-[11px] text-red-500 hover:bg-red-50"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    },
  };
}
