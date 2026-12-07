"use client";

import { useMemo, useState, type ReactNode } from "react";
import { createUsePuck } from "@puckeditor/core";
import { BsIcon, type BsIconName } from "./bs-icons";

const usePuckSelect = createUsePuck();

type InspectorGroupKey = "content" | "style" | "layout" | "interaction";

const GROUP_META: Record<
  InspectorGroupKey,
  {
    title: string;
    icon: BsIconName;
    defaultOpen: boolean;
  }
> = {
  content: {
    title: "Nội dung",
    icon: "type",
    defaultOpen: true,
  },
  style: {
    title: "Kiểu dáng",
    icon: "palette",
    defaultOpen: true,
  },
  layout: {
    title: "Sắp xếp & Bố cục",
    icon: "layers",
    defaultOpen: false,
  },
  interaction: {
    title: "Hiệu ứng & Tương tác",
    icon: "stars",
    defaultOpen: false,
  },
};

const STYLE_KEYS = new Set([
  "visualStyle",
  "variant",
  "size",
  "color",
  "bgColor",
  "backgroundColor",
  "textColor",
  "iconColor",
  "buttonColor",
  "fillColor",
  "strokeColor",
  "strokeWidth",
  "sticky",
  "showBorder",
  "theme",
  "align",
]);

const LAYOUT_KEYS = new Set([
  "frame",
  "layer",
  "minHeight",
  "keepFreeformOnMobile",
  "columns",
  "columnsDesktop",
  "ratio",
  "gap",
  "padding",
  "maxWidth",
  "direction",
  "justify",
  "wrap",
  "height",
  "thickness",
  "aspectRatio",
]);

const INTERACTION_KEYS = new Set([
  "interactions",
  "href",
  "target",
  "scrollToId",
  "modalId",
  "animation",
]);

function classifyFieldKey(key: string): InspectorGroupKey {
  if (INTERACTION_KEYS.has(key)) return "interaction";
  if (LAYOUT_KEYS.has(key)) return "layout";
  if (STYLE_KEYS.has(key)) return "style";
  return "content";
}

function BreakpointHeader() {
  const vpWidth = usePuckSelect(
    (s) => s.appState.ui.viewports?.current?.width ?? 1280
  );

  let label = "Desktop";
  let hint = "Bố cục gốc đầy đủ";
  let iconName: BsIconName = "display";
  let pillClass = "bg-blue-50 text-blue-700 border-blue-200";

  if (typeof vpWidth === "number" && vpWidth <= 480) {
    label = "Mobile (≤480px)";
    hint = "Tự xếp dọc trừ khi bật Khung tự do trên Mobile";
    iconName = "phone";
    pillClass = "bg-amber-50 text-amber-800 border-amber-200";
  } else if (typeof vpWidth === "number" && vpWidth <= 1024) {
    label = "Tablet (≤1024px)";
    hint = "Co giãn theo khung màn hình vừa";
    iconName = "tablet";
    pillClass = "bg-indigo-50 text-indigo-700 border-indigo-200";
  }

  return (
    <div className="border-b border-slate-200 bg-slate-50/80 px-3 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          <BsIcon name="sliders" className="h-3 w-3" />
          Màn hình
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${pillClass}`}
        >
          <BsIcon name={iconName} className="h-3 w-3" />
          {label}
        </span>
      </div>
      <p className="mt-0.5 text-[10px] leading-tight text-slate-500">{hint}</p>
    </div>
  );
}

export function GroupedInspector({
  children,
  fields,
  itemSelector,
  isLoading,
}: {
  children: ReactNode;
  fields: Partial<Record<string, ReactNode>>;
  itemSelector?: { index: number; zone?: string } | null;
  isLoading?: boolean;
}) {
  const hasSelectedItem = usePuckSelect((s) => Boolean(s.selectedItem));
  const [openSections, setOpenSections] = useState<Record<InspectorGroupKey, boolean>>({
    content: GROUP_META.content.defaultOpen,
    style: GROUP_META.style.defaultOpen,
    layout: true,
    interaction: GROUP_META.interaction.defaultOpen,
  });

  const sections = useMemo(() => {
    const buckets: Record<InspectorGroupKey, Array<{ key: string; node: ReactNode }>> = {
      content: [],
      style: [],
      layout: [],
      interaction: [],
    };

    for (const [key, node] of Object.entries(fields ?? {})) {
      if (!node) continue;
      const group = classifyFieldKey(key);
      buckets[group].push({ key, node });
    }

    const order: InspectorGroupKey[] = ["content", "style", "layout", "interaction"];
    return order
      .map((key) => ({
        key,
        meta: GROUP_META[key],
        entries: buckets[key],
      }))
      .filter((sec) => sec.entries.length > 0);
  }, [fields]);

  const toggleSection = (key: InspectorGroupKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Root/Page level (no specific component selected)
  if (!itemSelector || !hasSelectedItem) {
    return (
      <div className="flex flex-col">
        <BreakpointHeader />
        <div className="border-b border-slate-100 bg-blue-50/40 px-3 py-2 text-[11px] leading-snug text-slate-600">
          Nhấn trực tiếp vào bất kỳ thành phần nào trên trang hoặc trong tab{" "}
          <strong>Lớp</strong> để chỉnh chữ, màu sắc, ảnh và tọa độ.
        </div>
        <div>{children}</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <BreakpointHeader />

      {sections.length === 0 && !isLoading ? (
        <div className="p-3">{children}</div>
      ) : (
        <div className="divide-y divide-slate-200">
          {sections.map(({ key, meta, entries }) => {
            const isOpen = openSections[key];
            return (
              <div key={key} className="bg-white">
                <button
                  type="button"
                  onClick={() => toggleSection(key)}
                  className="flex w-full items-center justify-between bg-slate-50/70 px-3 py-2 text-left transition hover:bg-slate-100/80"
                >
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    <BsIcon name={meta.icon} className="h-3.5 w-3.5 text-blue-600" />
                    {meta.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.2 text-[9px] font-semibold text-slate-600">
                      {entries.length}
                    </span>
                    <BsIcon
                      name={isOpen ? "chevron-down" : "chevron-right"}
                      className="h-3 w-3 text-slate-400"
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="canva-grouped-fields-body">
                    {entries.map(({ key: fieldKey, node }) => (
                      <div key={fieldKey}>{node}</div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
