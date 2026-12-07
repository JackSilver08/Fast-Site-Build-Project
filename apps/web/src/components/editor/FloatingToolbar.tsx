"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  createUsePuck,
  registerOverlayPortal,
  useGetPuck,
  type ComponentData,
} from "@puckeditor/core";
import type { ElementFrame, ElementLayerMeta } from "@builder/registry";
import { BsIcon, type BsIconName } from "./bs-icons";
import { useCanvasOverlay } from "./CanvasOverlayState";
import { ImageCropMode } from "./ImageCropMode";
import { TransformHandles } from "./TransformHandles";

const usePuckSelect = createUsePuck();

interface ComponentOverlayProps {
  children: ReactNode;
  hover: boolean;
  isSelected: boolean;
  componentId: string;
  componentType: string;
}

const TEXT_TYPES = new Set([
  "Heading",
  "TextBlock",
  "Button",
  "NavLink",
  "HeroSection",
  "HeaderNavbar",
  "Card",
  "Badge",
  "Testimonial",
]);

const ALIGN_TYPES = new Set(["Heading", "TextBlock", "HeroSection", "Card"]);

const FloatingToolbarInner = memo(function FloatingToolbarInner({
  componentId,
  componentType,
}: {
  componentId: string;
  componentType: string;
}) {
  const item = usePuckSelect((s) => s.getItemById(componentId));
  const getPuck = useGetPuck();
  const { croppingId, setCroppingId } = useCanvasOverlay();
  const barRef = useRef<HTMLDivElement | null>(null);
  const [placeBelow, setPlaceBelow] = useState(false);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const cleanup = registerOverlayPortal(el, { disableDrag: true });
    return () => {
      if (typeof cleanup === "function") cleanup();
    };
  }, [componentId]);

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const parent = el.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const next = rect.top < 54;
    setPlaceBelow((prev) => (prev === next ? prev : next));
  }, [componentId]);

  const { appState, dispatch, getItemById, getSelectorForId, getParentById } = getPuck();
  const selector = getSelectorForId(componentId);
  const parent = getParentById(componentId);
  if (!item) return null;

  const isFreeformChild =
    parent?.type === "FreeformFrame" || parent?.type === "GroupBlock";
  const props = (item.props ?? {}) as Record<string, unknown>;
  const frame = (props.frame as ElementFrame | undefined) ?? {};
  const layer = (props.layer as ElementLayerMeta | undefined) ?? {};
  const isLocked = Boolean(layer.locked);
  const visualStyle = ((props.visualStyle as Record<string, unknown>) ?? {}) as Record<
    string,
    unknown
  >;

  const updateProps = (patch: Record<string, unknown>) => {
    if (!selector) return;
    dispatch({
      type: "replace",
      destinationIndex: selector.index,
      destinationZone: selector.zone,
      data: {
        ...item,
        props: {
          ...props,
          ...patch,
          id: componentId,
        },
      },
      ui: {
        itemSelector: { index: selector.index, zone: selector.zone },
      },
    });
  };

  const updateVisual = (visualPatch: Record<string, unknown>) => {
    updateProps({
      visualStyle: {
        ...visualStyle,
        ...visualPatch,
      },
    });
  };

  const currentFontSize =
    typeof visualStyle.fontSize === "number"
      ? visualStyle.fontSize
      : componentType === "Heading"
        ? 32
        : 16;

  const currentTextColor =
    typeof visualStyle.textColor === "string" &&
    /^#[0-9a-fA-F]{3,8}$/.test(visualStyle.textColor)
      ? visualStyle.textColor
      : "#0f172a";

  const currentBgColor =
    typeof visualStyle.backgroundColor === "string" &&
    /^#[0-9a-fA-F]{3,8}$/.test(visualStyle.backgroundColor)
      ? visualStyle.backgroundColor
      : "#ffffff";

  const currentAlign =
    typeof visualStyle.textAlign === "string" ? visualStyle.textAlign : "left";

  const zoneItemsList: ComponentData[] = (() => {
    if (!selector) return [];
    if (selector.zone === "root:default-zone") {
      return appState.data.content;
    }
    const legacyZone = appState.data.zones?.[selector.zone];
    if (Array.isArray(legacyZone)) return legacyZone;
    const colonIdx = selector.zone.indexOf(":");
    if (colonIdx !== -1) {
      const parentId = selector.zone.slice(0, colonIdx);
      const slotName = selector.zone.slice(colonIdx + 1);
      const parentItem = getItemById(parentId);
      const slotItems = (parentItem?.props as Record<string, unknown> | undefined)?.[
        slotName
      ];
      if (Array.isArray(slotItems)) return slotItems as ComponentData[];
    }
    return [];
  })();
  const totalInZone = zoneItemsList.length;

  const neighborCandidate =
    selector && componentType === "ImageBlock"
      ? (() => {
          const next = zoneItemsList[selector.index + 1];
          if (next && next.type !== "ImageBlock") {
            return { item: next, index: selector.index + 1 };
          }
          const prev = zoneItemsList[selector.index - 1];
          if (prev && prev.type !== "ImageBlock") {
            return { item: prev, index: selector.index - 1 };
          }
          return null;
        })()
      : null;

  const stopEvent = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const handleAddHeaderButton = () => {
    const existingNavs = Array.isArray(props.navItems)
      ? props.navItems.length
      : 0;
    dispatch({
      type: "insert",
      componentType: "NavLink",
      destinationIndex: existingNavs,
      destinationZone: `${componentId}:navItems`,
    });
  };

  const handleCycleColumnRatio = () => {
    const order = ["50-50", "33-67", "67-33", "33-33-33", "25-50-25"];
    const curr = typeof props.layoutRatio === "string" ? props.layoutRatio : "50-50";
    const next = order[(order.indexOf(curr) + 1) % order.length] ?? "50-50";
    updateProps({
      layoutRatio: next,
      columnsCount:
        next === "33-33-33" || next === "25-50-25" ? "3" : "2",
    });
  };

  const handleToggleFlexDirection = () => {
    const curr = props.direction === "column" ? "column" : "row";
    updateProps({ direction: curr === "row" ? "column" : "row" });
  };

  const handleApplyImageAsNeighborBg = () => {
    if (!selector || !neighborCandidate || typeof props.src !== "string") return;
    const targetProps = (neighborCandidate.item.props ?? {}) as Record<string, unknown>;
    const targetVisual = (targetProps.visualStyle ?? {}) as Record<string, unknown>;
    dispatch({
      type: "replace",
      destinationIndex: neighborCandidate.index,
      destinationZone: selector.zone,
      data: {
        ...neighborCandidate.item,
        props: {
          ...targetProps,
          id: String(targetProps.id ?? neighborCandidate.item.props.id),
          visualStyle: {
            ...targetVisual,
            backgroundImage: props.src,
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundOverlay:
              typeof targetVisual.backgroundOverlay === "string"
                ? targetVisual.backgroundOverlay
                : "rgba(15, 23, 42, 0.45)",
          },
        },
      },
    });
    dispatch({
      type: "remove",
      index: selector.index,
      zone: selector.zone,
    });
  };

  return (
    <div
      ref={barRef}
      data-puck-overlay-portal="true"
      onPointerDown={stopEvent}
      onMouseDown={stopEvent}
      onClick={stopEvent}
      style={{
        position: "absolute",
        left: 0,
        ...(placeBelow ? { top: "calc(100% + 34px)" } : { top: -44 }),
        zIndex: 60,
        pointerEvents: "auto",
      }}
      className="flex max-w-[92vw] flex-wrap items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/95 px-2 py-1.5 text-[11px] font-medium text-white shadow-2xl backdrop-blur-md"
    >
      <span className="mr-0.5 rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300">
        {componentType}
      </span>

      {TEXT_TYPES.has(componentType) && (
        <>
          <div className="flex items-center rounded-lg border border-slate-700 bg-slate-800/90">
            <button
              type="button"
              title="Giảm cỡ chữ"
              onClick={() =>
                updateVisual({ fontSize: Math.max(10, currentFontSize - 2) })
              }
              className="p-1 text-slate-300 hover:text-white"
            >
              <BsIcon name="dash" className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[26px] text-center font-mono text-[10px] text-slate-200">
              {currentFontSize}
            </span>
            <button
              type="button"
              title="Tăng cỡ chữ"
              onClick={() =>
                updateVisual({ fontSize: Math.min(120, currentFontSize + 2) })
              }
              className="p-1 text-slate-300 hover:text-white"
            >
              <BsIcon name="plus" className="h-3.5 w-3.5" />
            </button>
          </div>

          <label
            title="Đổi màu chữ"
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-1.5 py-0.5 hover:border-slate-500"
          >
            <span className="font-bold text-slate-200">A</span>
            <span
              className="h-3 w-3 rounded-full border border-white/40"
              style={{ backgroundColor: currentTextColor }}
            />
            <input
              type="color"
              value={currentTextColor}
              onChange={(e) => updateVisual({ textColor: e.target.value })}
              className="sr-only"
            />
          </label>
        </>
      )}

      {ALIGN_TYPES.has(componentType) && (
        <div className="flex items-center rounded-lg border border-slate-700 bg-slate-800/90 p-0.5">
          {(
            [
              { value: "left", icon: "text-left", title: "Căn trái" },
              { value: "center", icon: "text-center", title: "Căn giữa" },
              { value: "right", icon: "text-right", title: "Căn phải" },
            ] as Array<{ value: string; icon: BsIconName; title: string }>
          ).map(({ value, icon, title }) => (
            <button
              key={value}
              type="button"
              title={title}
              onClick={() => updateVisual({ textAlign: value })}
              className={`rounded p-0.5 ${
                currentAlign === value
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <BsIcon name={icon} className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}

      <label
        title="Đổi màu nền khối"
        className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-1.5 py-0.5 hover:border-slate-500"
      >
        <span className="text-[10px] text-slate-300">Nền</span>
        <span
          className="h-3 w-3 rounded border border-white/40"
          style={{ backgroundColor: currentBgColor }}
        />
        <input
          type="color"
          value={currentBgColor}
          onChange={(e) => updateVisual({ backgroundColor: e.target.value })}
          className="sr-only"
        />
      </label>

      {typeof visualStyle.backgroundImage === "string" &&
        visualStyle.backgroundImage.length > 0 && (
          <button
            type="button"
            title="Xóa ảnh nền của khối này"
            onClick={() =>
              updateVisual({
                backgroundImage: undefined,
                backgroundOverlay: undefined,
              })
            }
            className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-1.5 py-0.5 text-[10px] text-rose-200 hover:bg-rose-900"
          >
            Xóa nền
          </button>
        )}

      {componentType === "ImageBlock" && !isLocked && (
        <>
          <button
            type="button"
            onClick={() =>
              setCroppingId(croppingId === componentId ? null : componentId)
            }
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-semibold ${
              croppingId === componentId
                ? "bg-emerald-600 text-white"
                : "border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
            }`}
            title="Cắt và căn vị trí ảnh trong khung"
          >
            <BsIcon name="crop" className="h-3 w-3" />
            Cắt ảnh
          </button>
          {!isFreeformChild && (
            <div className="flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-800/90 p-0.5">
              {[
                { value: "flow", label: "Dòng" },
                { value: "front", label: "Nổi" },
                { value: "behind", label: "Dưới" },
                { value: "background", label: "Nền" },
              ].map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => updateProps({ layerMode: m.value })}
                  className={`rounded px-1.5 py-0.5 text-[10px] ${
                    (props.layerMode ?? "flow") === m.value
                      ? "bg-blue-600 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {neighborCandidate && typeof props.src === "string" && (
        <button
          type="button"
          onClick={handleApplyImageAsNeighborBg}
          title="Chuyển ảnh này thành ảnh nền cho khối kế cận và bỏ lớp ảnh thừa"
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500"
        >
          <BsIcon name="image" className="h-3 w-3" />
          Làm nền khối kế
        </button>
      )}

      {componentType === "HeaderNavbar" && (
        <button
          type="button"
          onClick={handleAddHeaderButton}
          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-blue-500"
        >
          <BsIcon name="plus-lg" className="h-3 w-3" />
          Thêm nút
        </button>
      )}

      {componentType === "Columns" && (
        <button
          type="button"
          onClick={handleCycleColumnRatio}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-slate-700"
          title="Đổi tỉ lệ chia cột"
        >
          <BsIcon name="columns" className="h-3 w-3 text-blue-300" />
          {typeof props.layoutRatio === "string" ? props.layoutRatio : "50-50"}
        </button>
      )}

      {componentType === "FlexBox" && (
        <button
          type="button"
          onClick={handleToggleFlexDirection}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-slate-700"
          title="Đổi hướng Ngang/Dọc"
        >
          <BsIcon name="layout-wtf" className="h-3 w-3 text-blue-300" />
          {props.direction === "column" ? "Dọc" : "Ngang"}
        </button>
      )}

      {selector && (
        <div className="ml-0.5 flex items-center gap-0.5 border-l border-slate-700 pl-1">
          <button
            type="button"
            title="Xoay nhanh +15° (nhấn Shift khi kéo tay nắm để xoay chính xác)"
            onClick={() => {
              const curr = typeof frame.rotate === "number" ? frame.rotate : 0;
              updateProps({
                frame: { ...frame, rotate: (curr + 15) % 360 },
              });
            }}
            className="inline-flex items-center gap-0.5 rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <BsIcon name="arrow-clockwise" className="h-3 w-3" />
            {typeof frame.rotate === "number" && frame.rotate !== 0 && (
              <span className="text-[9px] font-mono">{frame.rotate}°</span>
            )}
          </button>
          <button
            type="button"
            title={isLocked ? "Mở khóa lớp" : "Khóa lớp"}
            onClick={() =>
              updateProps({ layer: { ...layer, locked: !isLocked } })
            }
            className={`rounded p-1 ${
              isLocked
                ? "bg-amber-500/20 text-amber-300"
                : "text-slate-300 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <BsIcon name={isLocked ? "lock" : "unlock"} className="h-3 w-3" />
          </button>
          {selector.index > 0 && (
            <button
              type="button"
              title={isFreeformChild ? "Đưa xuống lớp dưới" : "Di chuyển lên"}
              onClick={() =>
                dispatch({
                  type: "reorder",
                  sourceIndex: selector.index,
                  destinationIndex: selector.index - 1,
                  destinationZone: selector.zone,
                })
              }
              className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <BsIcon name="arrow-up" className="h-3 w-3" />
            </button>
          )}
          {selector.index < totalInZone - 1 && (
            <button
              type="button"
              title={isFreeformChild ? "Đưa lên lớp trên" : "Di chuyển xuống"}
              onClick={() =>
                dispatch({
                  type: "reorder",
                  sourceIndex: selector.index,
                  destinationIndex: selector.index + 1,
                  destinationZone: selector.zone,
                })
              }
              className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <BsIcon name="arrow-down" className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            title="Mở bảng thuộc tính bên phải"
            onClick={() =>
              dispatch({
                type: "setUi",
                ui: { rightSideBarVisible: true },
              })
            }
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <BsIcon name="sliders" className="h-3 w-3" />
          </button>
          {!isLocked && (
            <>
              <button
                type="button"
                title="Nhân đôi"
                onClick={() =>
                  dispatch({
                    type: "duplicate",
                    sourceIndex: selector.index,
                    sourceZone: selector.zone,
                  })
                }
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <BsIcon name="copy" className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Xóa khối"
                onClick={() =>
                  dispatch({
                    type: "remove",
                    index: selector.index,
                    zone: selector.zone,
                  })
                }
                className="rounded p-1 text-rose-400 hover:bg-rose-950/60 hover:text-rose-300"
              >
                <BsIcon name="trash" className="h-3 w-3" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
});

export function FloatingComponentOverlay({
  children,
  isSelected,
  componentId,
  componentType,
}: ComponentOverlayProps) {
  const { croppingId } = useCanvasOverlay();

  return (
    <>
      {children}
      {isSelected && (
        <>
          <TransformHandles
            componentId={componentId}
            componentType={componentType}
          />
          {croppingId === componentId && (
            <ImageCropMode componentId={componentId} />
          )}
          <FloatingToolbarInner
            componentId={componentId}
            componentType={componentType}
          />
        </>
      )}
    </>
  );
}
