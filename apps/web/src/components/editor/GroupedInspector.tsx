"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { BsIcon, type BsIconName } from "./bs-icons";

const usePuckSelect = createUsePuck();

type InspectorGroupKey = "content" | "style" | "layout" | "interaction";

const SECTION_ORDER: InspectorGroupKey[] = [
  "content",
  "style",
  "layout",
  "interaction",
];

const GROUP_META: Record<
  InspectorGroupKey,
  {
    title: string;
    icon: BsIconName;
  }
> = {
  content: {
    title: "Nội dung",
    icon: "type",
  },
  style: {
    title: "Kiểu dáng",
    icon: "palette",
  },
  layout: {
    title: "Bố cục",
    icon: "layers",
  },
  interaction: {
    title: "Tương tác",
    icon: "stars",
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
    label = "Mobile";
    hint = "Ưu tiên dọc, dễ chạm và dễ đọc";
    iconName = "phone";
    pillClass = "bg-amber-50 text-amber-800 border-amber-200";
  } else if (typeof vpWidth === "number" && vpWidth <= 1024) {
    label = "Tablet";
    hint = "Co giãn theo khung màn hình vừa";
    iconName = "tablet";
    pillClass = "bg-indigo-50 text-indigo-700 border-indigo-200";
  }

  return (
    <div className="shrink-0 border-b border-slate-200 bg-slate-50/80 px-3 py-1.5">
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
  const getPuck = useGetPuck();
  const hasSelectedItem = usePuckSelect((s) => Boolean(s.selectedItem));
  const selectedType = usePuckSelect((s) => s.selectedItem?.type ?? null);
  const [activeSection, setActiveSection] =
    useState<InspectorGroupKey>("content");

  const sections = useMemo(() => {
    const buckets: Record<
      InspectorGroupKey,
      Array<{ key: string; node: ReactNode }>
    > = {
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

    return SECTION_ORDER.map((key) => ({
      key,
      meta: GROUP_META[key],
      entries: buckets[key],
    })).filter((sec) => sec.entries.length > 0);
  }, [fields]);

  useEffect(() => {
    if (sections.length === 0) return;
    if (!sections.some((section) => section.key === activeSection)) {
      setActiveSection(sections[0]!.key);
    }
  }, [activeSection, sections]);

  const activeEntries =
    sections.find((section) => section.key === activeSection)?.entries ??
    sections[0]?.entries ??
    [];

  const closeInspector = () => {
    getPuck().dispatch({
      type: "setUi",
      ui: { rightSideBarVisible: false },
    });
  };

  if (!itemSelector || !hasSelectedItem) {
    return (
      <div className="canva-inspector-shell flex h-full min-h-0 flex-col bg-white text-slate-900">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <BsIcon name="sliders" className="h-3.5 w-3.5 text-blue-600" />
              Tùy chỉnh trang
            </div>
            <div className="truncate text-xs font-semibold text-slate-900">
              Chọn một thành phần trên canvas
            </div>
          </div>
          <button
            type="button"
            onClick={closeInspector}
            title="Đóng bảng tùy chỉnh"
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <BsIcon name="x-lg" className="h-3.5 w-3.5" />
          </button>
        </div>
        <BreakpointHeader />
        <div className="border-b border-slate-100 bg-blue-50/60 px-3 py-2 text-[11px] leading-snug text-slate-600">
          Click trực tiếp vào thành phần trên trang hoặc mở tab{" "}
          <strong>Lớp</strong> để sửa chữ, màu sắc, ảnh và tọa độ.
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    );
  }

  return (
    <div className="canva-inspector-shell flex h-full min-h-0 flex-col bg-white text-slate-900">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <BsIcon name="sliders" className="h-3.5 w-3.5 text-blue-600" />
            Tùy chỉnh
          </div>
          <div className="truncate text-sm font-bold text-slate-950">
            {selectedType ?? "Thành phần"}
          </div>
        </div>
        <button
          type="button"
          onClick={closeInspector}
          title="Đóng bảng tùy chỉnh"
          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <BsIcon name="x-lg" className="h-3.5 w-3.5" />
        </button>
      </div>

      <BreakpointHeader />

      {sections.length === 0 && !isLoading ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="grid shrink-0 grid-cols-4 gap-1 border-b border-slate-200 bg-slate-50 px-2 py-2">
            {sections.map(({ key, meta, entries }) => {
              const isActive = activeSection === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveSection(key)}
                  title={meta.title}
                  className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-1.5 py-1.5 text-[10px] font-semibold transition ${
                    isActive
                      ? "border-blue-500 bg-blue-600 text-white shadow-sm"
                      : "border-transparent bg-white text-slate-600 hover:border-slate-200 hover:text-slate-950"
                  }`}
                >
                  <BsIcon
                    name={meta.icon}
                    className={`h-3.5 w-3.5 ${
                      isActive ? "text-white" : "text-blue-600"
                    }`}
                  />
                  <span className="max-w-full truncate">{meta.title}</span>
                  <span
                    className={`rounded-full px-1.5 text-[9px] ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {entries.length}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="canva-grouped-fields-body min-h-0 flex-1 overflow-y-auto">
            {activeEntries.map(({ key: fieldKey, node }) => (
              <div key={fieldKey}>{node}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
