"use client";

import type { CustomField } from "@puckeditor/core";

export interface FormFieldItem {
  id: string;
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "textarea" | "select" | "checkbox";
  placeholder?: string;
  required?: boolean;
  optionsText?: string;
}

export function createFormFieldsBuilder(
  label = "Các trường trong Form"
): CustomField<FormFieldItem[]> {
  return {
    type: "custom",
    label,
    render: ({ value, onChange }) => {
      const fields: FormFieldItem[] = Array.isArray(value) ? value : [];

      function addField() {
        const idx = fields.length + 1;
        onChange([
          ...fields,
          {
            id: `field-${Date.now().toString(36)}`,
            name: `field_${idx}`,
            label: `Trường mới ${idx}`,
            type: "text",
            placeholder: "Nhập thông tin...",
            required: false,
          },
        ]);
      }

      function updateField(idx: number, patch: Partial<FormFieldItem>) {
        onChange(
          fields.map((f, i) => (i === idx ? { ...f, ...patch } : f))
        );
      }

      function removeField(idx: number) {
        onChange(fields.filter((_, i) => i !== idx));
      }

      function moveField(from: number, to: number) {
        if (to < 0 || to >= fields.length) return;
        const copy = [...fields];
        const [item] = copy.splice(from, 1);
        if (item) {
          copy.splice(to, 0, item);
          onChange(copy);
        }
      }

      return (
        <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-700">
              Danh sách trường ({fields.length})
            </span>
            <button
              type="button"
              onClick={addField}
              className="rounded-md bg-[#4f75ff] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3d64f5]"
            >
              + Thêm trường
            </button>
          </div>

          {fields.map((field, idx) => (
            <div
              key={field.id}
              className="space-y-2 rounded-md border border-slate-200 bg-white p-2.5"
            >
              <div className="flex items-center justify-between gap-1">
                <input
                  type="text"
                  value={field.label}
                  onChange={(e) =>
                    updateField(idx, { label: e.target.value })
                  }
                  placeholder="Nhãn hiển thị"
                  className="min-w-0 flex-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveField(idx, idx - 1)}
                  className="rounded px-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={idx === fields.length - 1}
                  onClick={() => moveField(idx, idx + 1)}
                  className="rounded px-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => removeField(idx)}
                  className="rounded px-1.5 text-red-500 hover:bg-red-50"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={field.type}
                  onChange={(e) =>
                    updateField(idx, {
                      type: e.target.value as FormFieldItem["type"],
                    })
                  }
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px]"
                >
                  <option value="text">Văn bản ngắn</option>
                  <option value="email">Email</option>
                  <option value="tel">Số điện thoại</option>
                  <option value="textarea">Đoạn văn dài</option>
                  <option value="select">Danh sách chọn</option>
                  <option value="checkbox">Checkbox đồng ý</option>
                </select>

                <input
                  type="text"
                  value={field.name}
                  onChange={(e) =>
                    updateField(idx, {
                      name: e.target.value.replace(/[^a-zA-Z0-9_]/g, "_"),
                    })
                  }
                  placeholder="field_name"
                  className="rounded border border-slate-200 px-2 py-1 font-mono text-[11px]"
                />
              </div>

              {field.type !== "checkbox" && (
                <input
                  type="text"
                  value={field.placeholder ?? ""}
                  onChange={(e) =>
                    updateField(idx, { placeholder: e.target.value })
                  }
                  placeholder="Gợi ý nhập (placeholder)..."
                  className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                />
              )}

              {field.type === "select" && (
                <input
                  type="text"
                  value={field.optionsText ?? "Lựa chọn 1, Lựa chọn 2"}
                  onChange={(e) =>
                    updateField(idx, { optionsText: e.target.value })
                  }
                  placeholder="Các lựa chọn cách nhau bởi dấu phẩy..."
                  className="w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                />
              )}

              <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                <input
                  type="checkbox"
                  checked={Boolean(field.required)}
                  onChange={(e) =>
                    updateField(idx, { required: e.target.checked })
                  }
                />
                Bắt buộc nhập
              </label>
            </div>
          ))}
        </div>
      );
    },
  };
}
