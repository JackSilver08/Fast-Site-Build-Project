"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { Drawer, useGetPuck } from "@puckeditor/core";
import {
  EDITABLE_TEMPLATES,
  LIBRARY_GROUPS,
  LIBRARY_ITEMS,
  normalizeVietnameseSearch,
  type EditableTemplatePreset,
  type LibraryGroupId,
  type LibraryItemMeta,
} from "@builder/registry";
import { BsIcon, type BsIconName } from "./bs-icons";
import { useCanvasOverlay } from "./CanvasOverlayState";

type FilterKind = "all" | "single" | "section";

type QuickInsertAction = {
  type: string;
  label: string;
  icon: BsIconName;
};

const COMPONENT_ICONS: Record<string, BsIconName> = {
  HeaderNavbar: "window",
  Footer: "layout-text-window",
  Container: "box",
  GroupBlock: "layers",
  Heading: "card-heading",
  TextBlock: "type",
  Badge: "tag",
  ImageBlock: "image",
  VideoBlock: "film",
  IconBlock: "stars",
  ShapeBlock: "circle-square",
  FreeformFrame: "bounding-box",
  FlexBox: "layout-wtf",
  Columns: "columns",
  GridLayout: "ui-checks-grid",
  Spacer: "square",
  Divider: "dash-lg",
  HeroSection: "layout-split",
  FeaturesSection: "grid",
  PricingSection: "award",
  Testimonial: "chat-quote",
  Button: "hand-index",
  NavLink: "link-45deg",
  ContactForm: "file-earmark-text",
  ModalDialog: "folder-plus",
  TabsSection: "collection",
  AccordionSection: "question-circle",
};

function makeRandomId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

const PAGE_SHELL_TEMPLATE: EditableTemplatePreset = {
  id: "tpl-website-shell",
  name: "Trang 3 vùng",
  description: "Header, vùng thiết kế tự do và Footer.",
  badge: "Shell",
  createBlocks: (idGen) => [
    {
      type: "HeaderNavbar",
      props: {
        id: idGen("header"),
        brandText: "HagoPlant",
        layout: "left-right",
        sticky: true,
        themeTone: "light",
        navItems: [
          {
            type: "NavLink",
            props: {
              id: idGen("nav-home"),
              label: "Trang chủ",
              href: "/",
              variant: "link",
              interactions: [],
            },
          },
          {
            type: "NavLink",
            props: {
              id: idGen("nav-about"),
              label: "Giới thiệu",
              href: "#about",
              variant: "link",
              interactions: [],
            },
          },
          {
            type: "Button",
            props: {
              id: idGen("nav-cta"),
              label: "Liên hệ",
              variant: "primary",
              interactions: [],
            },
          },
        ],
      },
    },
    {
      type: "FreeformFrame",
      props: {
        id: idGen("body"),
        title: "Body canvas",
        minHeight: 640,
        keepFreeformOnMobile: false,
        visualStyle: { backgroundColor: "#ffffff" },
        items: [
          {
            type: "Heading",
            props: {
              id: idGen("heading"),
              text: "Tiêu đề mục mới",
              level: "h1",
              visualStyle: {
                fontSize: 44,
                fontWeight: "800",
                lineHeight: 1.12,
                textColor: "#111827",
              },
              frame: { x: 64, y: 72, w: 560, h: 104, rotate: 0 },
            },
          },
          {
            type: "TextBlock",
            props: {
              id: idGen("text"),
              content: "Kéo thả chữ, ảnh, nút và hình khối để dựng bố cục trực tiếp trên canvas.",
              visualStyle: {
                fontSize: 17,
                lineHeight: 1.6,
                textColor: "#475569",
              },
              frame: { x: 64, y: 190, w: 500, h: 92, rotate: 0 },
            },
          },
          {
            type: "Button",
            props: {
              id: idGen("button"),
              label: "Bắt đầu",
              variant: "primary",
              interactions: [],
              frame: { x: 64, y: 312, w: 160, h: 48, rotate: 0 },
            },
          },
          {
            type: "ShapeBlock",
            props: {
              id: idGen("shape"),
              shapeType: "rectangle",
              label: "",
              visualStyle: {
                backgroundColor: "#dcfce7",
                radiusTL: 24,
                radiusTR: 24,
                radiusBR: 24,
                radiusBL: 24,
              },
              frame: { x: 680, y: 74, w: 320, h: 220, rotate: 0 },
            },
          },
        ],
      },
    },
    {
      type: "Footer",
      props: {
        id: idGen("footer"),
        brandName: "HagoPlant",
        copyright: "© 2026 HagoPlant. All rights reserved.",
        links: [],
      },
    },
  ],
};

const STRUCTURE_ACTIONS: QuickInsertAction[] = [
  { type: "HeaderNavbar", label: "Header", icon: "window" },
  { type: "FreeformFrame", label: "Body canvas", icon: "bounding-box" },
  { type: "Footer", label: "Footer", icon: "layout-text-window" },
];

const SHAPE_PRESETS: Array<{ shapeType: "rectangle" | "circle" | "pill" | "triangle" | "line"; label: string; icon: BsIconName }> = [
  { shapeType: "rectangle", label: "Hình chữ nhật", icon: "square" },
  { shapeType: "circle", label: "Hình tròn", icon: "circle" },
  { shapeType: "pill", label: "Hình bo tròn", icon: "circle" },
  { shapeType: "triangle", label: "Hình tam giác", icon: "square" },
  { shapeType: "line", label: "Đường thẳng", icon: "dash-lg" },
];

const BASIC_OBJECT_ACTIONS: QuickInsertAction[] = [
  { type: "Heading", label: "Tiêu đề", icon: "card-heading" },
  { type: "TextBlock", label: "Văn bản", icon: "type" },
  { type: "ImageBlock", label: "Ảnh", icon: "image" },
  { type: "Button", label: "Nút", icon: "hand-index" },
  { type: "ShapeBlock", label: "Shape", icon: "circle-square" },
  { type: "IconBlock", label: "Icon", icon: "stars" },
];

export const ComponentLibraryPanel = memo(function ComponentLibraryPanel() {
  const getPuck = useGetPuck();
  const { setLibraryDragType } = useCanvasOverlay();

  const [query, setQuery] = useState("");
  const [filterKind, setFilterKind] = useState<FilterKind>("all");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [templatesCollapsed, setTemplatesCollapsed] = useState(false);

  const normalizedQuery = useMemo(() => normalizeVietnameseSearch(query), [query]);

  const filteredItems = useMemo(() => {
    return LIBRARY_ITEMS.filter((item) => {
      if (filterKind !== "all" && item.kind !== filterKind) return false;
      if (!normalizedQuery) return true;
      const haystack = normalizeVietnameseSearch(
        `${item.label} ${item.description} ${item.keywords} ${item.type}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [filterKind, normalizedQuery]);

  const filteredTemplates = useMemo(() => {
    if (filterKind === "single") return [];
    if (!normalizedQuery) return EDITABLE_TEMPLATES;
    return EDITABLE_TEMPLATES.filter((tpl) => {
      const haystack = normalizeVietnameseSearch(
        `${tpl.name} ${tpl.description} ${tpl.badge}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [filterKind, normalizedQuery]);

  const groupedItems = useMemo(() => {
    const map = new Map<LibraryGroupId, LibraryItemMeta[]>();
    for (const group of LIBRARY_GROUPS) {
      map.set(group.id, []);
    }
    for (const item of filteredItems) {
      const bucket = map.get(item.group);
      if (bucket) bucket.push(item);
    }
    return LIBRARY_GROUPS.map((group) => ({
      group,
      items: map.get(group.id) ?? [],
    })).filter((entry) => entry.items.length > 0);
  }, [filteredItems]);

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getRootInsertIndex = (): number => {
    const { appState } = getPuck();
    if (appState?.ui?.itemSelector?.zone === "root:default-zone") {
      return appState.ui.itemSelector.index + 1;
    }
    return Array.isArray(appState?.data?.content) ? appState.data.content.length : 0;
  };

  const focusInsertedBlock = (blockId: string, index: number, zone: string) => {
    setTimeout(() => {
      const api = getPuck();
      api.dispatch({
        type: "setUi",
        ui: {
          itemSelector: { index, zone },
        },
      });
      const iframe = document.getElementById("preview-frame") as HTMLIFrameElement | null;
      const el =
        iframe?.contentDocument?.querySelector(`[data-puck-component="${blockId}"]`) ??
        iframe?.contentDocument?.getElementById(blockId);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  };

  const handleInsertShape = (shapeType: "rectangle" | "circle" | "pill" | "triangle" | "line", dropPoint?: { clientX: number; clientY: number }) => {
    const api = getPuck();
    // Puck 0.24 exposes the current document on the store snapshot. Older
    // versions had a getData() helper, but that method no longer exists and
    // causes shape insertion to crash before the insert action is dispatched.
    const current = api?.appState?.data;
    if (!current || !Array.isArray(current.content)) return;
    const content = Array.isArray(current.content)
      ? current.content as Array<{ type: string; props?: Record<string, unknown> }>
      : [];
    const count = content.filter((item) => item.type === "ShapeBlock").length;
    const blockId = makeRandomId("shape");
    const selected = api.selectedItem;
    const selectedProps = (selected?.props ?? {}) as { id?: string; items?: unknown[] };
    let canvasId = selected?.type === "FreeformFrame" ? selectedProps.id : undefined;
    const existingCanvas = content.find((item) => item.type === "FreeformFrame");
    if (!canvasId) {
      canvasId = (existingCanvas?.props as { id?: string } | undefined)?.id;
    }
    if (!canvasId) {
      canvasId = makeRandomId("canvas");
      api.dispatch({
        type: "insert",
        componentType: "FreeformFrame",
        destinationZone: "root:default-zone",
        destinationIndex: getRootInsertIndex(),
        id: canvasId,
      });
    }
    const destinationZone = `${canvasId}:items`;
    // Do not call getItemById immediately after dispatching a new frame. Puck
    // updates its derived item index on the next store turn; reading it here
    // can dereference an incomplete appState during HMR or rapid clicks.
    const zoneItems = current.zones?.[destinationZone];
    const destinationIndex = Array.isArray(zoneItems) ? zoneItems.length : 0;
    const label = SHAPE_PRESETS.find((item) => item.shapeType === shapeType)?.label ?? "Hình khối";
    let insertX = 48 + (count % 4) * 28;
    let insertY = 48 + (count % 4) * 28;
    if (dropPoint) {
      const iframe = [...document.querySelectorAll("iframe")].find((candidate) => {
        try { return Boolean(candidate.contentDocument?.getElementById(canvasId)); } catch { return false; }
      });
      const canvasElement = iframe?.contentDocument?.getElementById(canvasId);
      if (canvasElement) {
        const rect = canvasElement.getBoundingClientRect();
        const scale = rect.width / Math.max(1, canvasElement.offsetWidth);
        insertX = (dropPoint.clientX - rect.left) / (scale || 1);
        insertY = (dropPoint.clientY - rect.top) / (scale || 1);
      }
    }

    // Puck's insert action creates the component from registry defaultProps.
    // Replace it immediately with the requested shape configuration.
    api.dispatch({
      type: "insert",
      componentType: "ShapeBlock",
      destinationZone,
      destinationIndex,
      id: blockId,
    });
    api.dispatch({
      type: "replace",
      destinationZone,
      destinationIndex,
      data: {
        type: "ShapeBlock",
        props: {
          id: blockId,
          shapeType,
          label,
          visualStyle: {
            backgroundColor: "#dbeafe",
            borderColor: "#3b82f6",
            borderWidth: 1,
            borderRadius: shapeType === "pill" ? 999 : 0,
          },
          frame: {
            x: Math.round(insertX),
            y: Math.round(insertY),
            w: 160,
            h: 120,
            rotate: 0,
          },
        },
      },
      ui: { itemSelector: { index: destinationIndex, zone: destinationZone } },
    });
    focusInsertedBlock(blockId, destinationIndex, destinationZone);
  };

  useEffect(() => {
    const onDrop = (event: Event) => {
      const detail = (event as CustomEvent<{ type?: string; clientX?: number; clientY?: number }>).detail;
      if (detail?.type !== "ShapeBlock" || typeof detail.clientX !== "number" || typeof detail.clientY !== "number") return;
      handleInsertShape("rectangle", { clientX: detail.clientX, clientY: detail.clientY });
    };
    window.addEventListener("canva-library-drop", onDrop);
    return () => window.removeEventListener("canva-library-drop", onDrop);
  });

  const handleQuickInsertComponent = (componentType: string) => {
    if (componentType === "ShapeBlock") {
      handleInsertShape("rectangle");
      return;
    }
    const { dispatch } = getPuck();
    const newId = makeRandomId(componentType);
    const destinationZone = "root:default-zone";
    const destinationIndex = getRootInsertIndex();

    dispatch({
      type: "insert",
      componentType,
      destinationIndex,
      destinationZone,
      id: newId,
    });

    focusInsertedBlock(newId, destinationIndex, destinationZone);
  };

  const handleInsertTemplate = (preset: EditableTemplatePreset) => {
    const { appState, dispatch } = getPuck();
    const created = preset.createBlocks((prefix) => makeRandomId(prefix));
    if (created.length === 0) return;

    const insertIndex = getRootInsertIndex();
    const nextContent = [
      ...appState.data.content.slice(0, insertIndex),
      ...created,
      ...appState.data.content.slice(insertIndex),
    ];

    dispatch({
      type: "setData",
      data: {
        ...appState.data,
        content: nextContent as typeof appState.data.content,
      },
    });

    const firstId = String((created[0]?.props as { id?: string } | undefined)?.id ?? "");
    if (firstId) {
      focusInsertedBlock(firstId, insertIndex, "root:default-zone");
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-50/40">
      {/* Sticky Search + Filter Header */}
      <div className="sticky top-0 z-10 space-y-1.5 border-b border-slate-200 bg-white px-2.5 py-2">
        <div className="relative">
          <BsIcon
            name="search"
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nút, ảnh, video, khung tự do..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-7 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              title="Xóa từ khóa"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <BsIcon name="x" className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {(
            [
              { id: "all", label: "Tất cả" },
              { id: "single", label: "Khối đơn" },
              { id: "section", label: "Mẫu phần" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`flex-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                filterKind === tab.id
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Catalog */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5">
        {!normalizedQuery && (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <BsIcon name="bounding-box" className="h-3.5 w-3.5 text-blue-600" />
                <span className="truncate text-[11px] font-bold uppercase tracking-wide text-slate-700">
                  Bộ khung website
                </span>
              </div>
              {filterKind !== "single" && (
                <button
                  type="button"
                  onClick={() => handleInsertTemplate(PAGE_SHELL_TEMPLATE)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white transition hover:bg-blue-700"
                  title="Tạo trang gồm Header, Body canvas và Footer"
                >
                  <BsIcon name="plus-lg" className="h-3 w-3" />
                  <span>3 vùng</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {STRUCTURE_ACTIONS.map((action) => (
                <button
                  key={action.type}
                  type="button"
                  onClick={() => handleQuickInsertComponent(action.type)}
                  className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-2 text-center text-[10px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  title={`Chèn ${action.label}`}
                >
                  <BsIcon name={action.icon} className="h-4 w-4" />
                  <span className="leading-tight">{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {!normalizedQuery && filterKind !== "section" && (
          <section className="rounded-lg border border-blue-200 bg-white p-2 shadow-2xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-700">Hình khối</span>
              <span className="text-[10px] text-slate-400">5 dạng</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {SHAPE_PRESETS.map((shape) => (
                <button
                  key={shape.shapeType}
                  type="button"
                  onClick={() => handleInsertShape(shape.shapeType)}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "copy";
                    event.dataTransfer.setData("application/x-canvas-component", "ShapeBlock");
                    setLibraryDragType("ShapeBlock");
                  }}
                  onDragEnd={() => setLibraryDragType(null)}
                  className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-2 text-center text-[10px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  title={"Thêm " + shape.label}
                >
                  <BsIcon name={shape.icon} className="h-4 w-4" />
                  <span className="leading-tight">{shape.label}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {!normalizedQuery && filterKind !== "section" && (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2 shadow-2xs">
            <div className="flex items-center gap-1.5">
              <BsIcon name="stars" className="h-3.5 w-3.5 text-indigo-600" />
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                Đối tượng cơ bản
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {BASIC_OBJECT_ACTIONS.map((action) => (
                <button
                  key={action.type}
                  type="button"
                  onClick={() => handleQuickInsertComponent(action.type)}
                  className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-2 text-center text-[10px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                  title={`Chèn ${action.label}`}
                >
                  <BsIcon name={action.icon} className="h-4 w-4" />
                  <span className="leading-tight">{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Editable Templates Section */}
        {filteredTemplates.length > 0 && (
          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-2">
            <button
              type="button"
              onClick={() => setTemplatesCollapsed((v) => !v)}
              className="flex w-full items-center justify-between px-1 py-0.5 text-left"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                <BsIcon name="stars" className="h-3.5 w-3.5 text-indigo-600" />
                <span>Mẫu thiết kế nhanh</span>
              </div>
              <BsIcon
                name={templatesCollapsed ? "chevron-right" : "chevron-down"}
                className="h-3.5 w-3.5 text-indigo-500"
              />
            </button>

            {!templatesCollapsed && (
              <div className="mt-1.5 space-y-1.5">
                {filteredTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-lg border border-indigo-200/70 bg-white p-2 shadow-2xs transition hover:border-indigo-400"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-900">
                            {tpl.name}
                          </span>
                          <span className="rounded bg-indigo-100 px-1 py-0.5 text-[9px] font-semibold text-indigo-700">
                            {tpl.badge}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-500">
                          {tpl.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleInsertTemplate(tpl)}
                        className="shrink-0 rounded-md bg-indigo-600 px-2 py-1 text-[10px] font-semibold text-white transition hover:bg-indigo-700"
                      >
                        Chèn
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 6 Vietnamese Groups inside Puck Drawer for native DnD */}
        <Drawer>
          <div className="space-y-2.5">
            {groupedItems.map(({ group, items }) => {
              const isCollapsed = Boolean(collapsedGroups[group.id]) && !normalizedQuery;
              return (
                <div key={group.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="flex w-full items-center justify-between rounded-lg px-1.5 py-1 text-left transition hover:bg-slate-100"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      {group.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-slate-200/70 px-1.5 py-0.2 text-[10px] font-semibold text-slate-600">
                        {items.length}
                      </span>
                      <BsIcon
                        name={isCollapsed ? "chevron-right" : "chevron-down"}
                        className="h-3 w-3 text-slate-400"
                      />
                    </div>
                  </button>

                  {!isCollapsed && (
                    <div className="space-y-1">
                      {items.map((item) => {
                        const iconName = COMPONENT_ICONS[item.type] ?? "box";
                        return (
                          <Drawer.Item
                            key={item.type}
                            name={item.type}
                            label={item.label}
                          >
                            {() => (
                              <div className="group flex cursor-grab items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 shadow-2xs transition hover:border-blue-400 hover:bg-blue-50/20 active:cursor-grabbing">
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition group-hover:bg-blue-100 group-hover:text-blue-600">
                                  <BsIcon name={iconName} className="h-3.5 w-3.5" />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-xs font-semibold text-slate-900">
                                      {item.label}
                                    </span>
                                    <span
                                      className={`shrink-0 rounded px-1 py-0.2 text-[9px] font-semibold ${
                                        item.kind === "single"
                                          ? "bg-slate-100 text-slate-600"
                                          : "bg-amber-100 text-amber-800"
                                      }`}
                                    >
                                      {item.kind === "single" ? "Đơn" : "Mẫu"}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 truncate text-[10px] text-slate-500">
                                    {item.description}
                                  </p>
                                </div>

                                <div className="flex shrink-0 items-center gap-0.5">
                                  <button
                                    type="button"
                                    title={`Chèn ${item.label} vào trang`}
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleQuickInsertComponent(item.type);
                                    }}
                                    className="rounded-md p-1 text-slate-400 transition hover:bg-blue-100 hover:text-blue-700"
                                  >
                                    <BsIcon name="plus-lg" className="h-3.5 w-3.5" />
                                  </button>
                                  <BsIcon
                                    name="grip-vertical"
                                    className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-400"
                                  />
                                </div>
                              </div>
                            )}
                          </Drawer.Item>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {groupedItems.length === 0 && filteredTemplates.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center">
                <p className="text-xs font-medium text-slate-600">
                  Không tìm thấy thành phần phù hợp
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Thử tìm &ldquo;nút&rdquo;, &ldquo;ảnh&rdquo;, &ldquo;video&rdquo;, &ldquo;tự do&rdquo; hoặc xóa bộ lọc.
                </p>
              </div>
            )}
          </div>
        </Drawer>
      </div>
    </div>
  );
});
