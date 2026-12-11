"use client";

import {
  BREAKPOINT_WIDTHS,
  createFreeformNode,
  createFlowNode,
  EditorStore,
  InteractionController,
  canvasDocumentToLegacyPuck,
  type Breakpoint,
  type CanvasOperation,
  type InteractionConstraints,
  type ResizeHandle,
  type CanvasDocument,
  type FreeformFrame,
  type NodeId,
  type LegacyPageData,
} from "@builder/canvas-engine";
import { type FlowEditorTargetOption, type ThemeTokens } from "@builder/registry/puck";
import type { Data } from "@puckeditor/core";
import { legacyPageToCanvasDocument } from "@/lib/studio-document-adapter";
import { BsIcon, type BsIconName } from "./bs-icons";
import { StudioPageRenderer, type StudioPageMetrics } from "./StudioPageRenderer";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import "./studio-canvas.css";

interface Bounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface MarqueeState {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  additive: boolean;
}

interface Snapshot {
  document: CanvasDocument;
  selectedIds: NodeId[];
  primarySelectedId: NodeId | null;
  canUndo: boolean;
  canRedo: boolean;
}

function useEditorSnapshot(store: EditorStore): Snapshot {
  const [snapshot, setSnapshot] = useState(() => store.getSnapshot());
  useEffect(() => store.subscribe(setSnapshot), [store]);
  return snapshot;
}

function nodeLabel(node: CanvasDocument["nodes"][string]): string {
  return node.name?.trim() || String(node.props.label ?? node.props.text ?? node.type);
}

type DesignProps = Record<string, unknown>;
type DesignSlotItem = { type?: string; props?: DesignProps };
type FlowPageOption = { id: string; route: string; title: string };

function asDesignProps(value: unknown): DesignProps {
  return value && typeof value === "object" && !Array.isArray(value)
    ? { ...(value as DesignProps) }
    : {};
}

function responsiveVisualStyle(props: DesignProps, breakpoint: Breakpoint): DesignProps {
  const base = asDesignProps(props.visualStyle);
  if (breakpoint === "desktop") return base;
  const responsive = asDesignProps(props.responsiveStyle);
  return { ...base, ...asDesignProps(responsive[breakpoint]) };
}

function asDesignSlot(value: unknown): DesignSlotItem[] {
  return Array.isArray(value)
    ? value.filter((item): item is DesignSlotItem => Boolean(item && typeof item === "object"))
        .map((item) => ({ ...(item as DesignSlotItem), props: asDesignProps((item as DesignSlotItem).props) }))
    : [];
}

function colorInputValue(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function flattenNodes(document: CanvasDocument, ids: NodeId[] = document.rootIds, depth = 0): Array<{ id: NodeId; depth: number }> {
  return ids.flatMap((id) => {
    const node = document.nodes[id];
    if (!node) return [];
    return [{ id, depth }, ...flattenNodes(document, node.childIds, depth + 1)];
  });
}

function handleStyle(handle: ResizeHandle, bounds: Bounds): React.CSSProperties {
  const size = 10;
  const half = size / 2;
  const base: React.CSSProperties = {
    position: "absolute",
    width: size,
    height: size,
    padding: 0,
    border: "2px solid #3b82f6",
    borderRadius: handle.length === 1 ? 4 : 2,
    background: "#fff",
    boxShadow: "0 1px 3px rgba(15,23,42,.28)",
    pointerEvents: "auto",
    zIndex: 100000,
  };
  const cursor = handle === "n" || handle === "s" ? "ns-resize"
    : handle === "e" || handle === "w" ? "ew-resize"
      : handle === "ne" || handle === "sw" ? "nesw-resize" : "nwse-resize";
  const left = handle.includes("w") ? bounds.left - half : handle.includes("e") ? bounds.left + bounds.width - half : bounds.left + bounds.width / 2 - half;
  const top = handle.includes("n") ? bounds.top - half : handle.includes("s") ? bounds.top + bounds.height - half : bounds.top + bounds.height / 2 - half;
  return { ...base, left, top, cursor };
}

const SHAPE_ACTIONS: Array<{
  shapeType: "rectangle" | "circle" | "pill" | "triangle" | "line";
  label: string;
  icon: BsIconName;
}> = [
  { shapeType: "rectangle", label: "Chữ nhật", icon: "square" },
  { shapeType: "circle", label: "Hình tròn", icon: "circle" },
  { shapeType: "pill", label: "Bo tròn", icon: "circle-square" },
  { shapeType: "triangle", label: "Tam giác", icon: "triangle" },
  { shapeType: "line", label: "Đường thẳng", icon: "dash-lg" },
];

const TEXT_ACTIONS: Array<{
  type: "Heading" | "TextBlock";
  label: string;
  icon: BsIconName;
}> = [
  { type: "Heading", label: "H1", icon: "type" },
  { type: "Heading", label: "H2", icon: "type" },
  { type: "Heading", label: "H3", icon: "type" },
  { type: "TextBlock", label: "P", icon: "file-earmark-text" },
];

function DesignModal({
  node,
  projectId,
  pages,
  targets,
  embedded = false,
  onClose,
  onUpdateProps,
  onUpdateStyle,
  onUpdateItem,
  onRemoveItem,
  onAddItem,
}: {
  node: CanvasDocument["nodes"][string];
  projectId: string;
  pages: FlowPageOption[];
  targets: FlowEditorTargetOption[];
  embedded?: boolean;
  onClose: () => void;
  onUpdateProps: (nodeId: NodeId, patch: DesignProps) => void;
  onUpdateStyle: (nodeId: NodeId, key: "backgroundColor" | "textColor", value: string) => void;
  onUpdateItem: (nodeId: NodeId, slot: "navItems" | "links", index: number, patch: DesignProps) => void;
  onRemoveItem: (nodeId: NodeId, slot: "navItems" | "links", index: number) => void;
  onAddItem: (nodeId: NodeId, type: "HeaderNavbar" | "Footer") => void;
}) {
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [uploadingBackground, setUploadingBackground] = useState<"desktop" | "mobile" | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const isHeader = node.type === "HeaderNavbar";
  const props = asDesignProps(node.props);
  const visualStyle = asDesignProps(props.visualStyle);
  const slotName = isHeader ? "navItems" : "links";
  const items = asDesignSlot(props[slotName]);
  const defaultBackground = isHeader && props.themeTone === "dark" ? "#020617" : isHeader ? "#ffffff" : "#020617";
  const defaultText = isHeader && props.themeTone !== "dark" ? "#0f172a" : "#cbd5e1";

  const uploadLogo = async (file: File) => {
    setLogoError(null);
    setIsUploadingLogo(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`/api/v1/projects/${projectId}/assets`, { method: "POST", body: form });
      const result = (await response.json()) as { asset?: { url?: string }; error?: string };
      if (!response.ok || !result.asset?.url) throw new Error(result.error || "Không thể tải logo");
      onUpdateProps(node.id, { logoSrc: result.asset.url, logoAlt: "Logo thương hiệu" });
    } catch (error) {
      setLogoError(error instanceof Error ? error.message : "Không thể tải logo");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const uploadBackground = async (file: File, target: "desktopBackgroundImage" | "mobileBackgroundImage") => {
    setLogoError(null);
    setUploadingBackground(target === "desktopBackgroundImage" ? "desktop" : "mobile");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`/api/v1/projects/${projectId}/assets`, { method: "POST", body: form });
      const result = (await response.json()) as { asset?: { url?: string }; error?: string };
      if (!response.ok || !result.asset?.url) throw new Error(result.error || "Không thể tải ảnh nền");
      onUpdateProps(node.id, { [target]: result.asset.url });
    } catch (error) {
      setLogoError(error instanceof Error ? error.message : "Không thể tải ảnh nền");
    } finally {
      setUploadingBackground(null);
    }
  };

  const colorField = (label: string, key: "backgroundColor" | "textColor" | "mobileMenuBackgroundColor" | "mobileMenuTextColor", fallback: string) => {
    const value = key === "mobileMenuBackgroundColor" || key === "mobileMenuTextColor" ? props[key] : visualStyle[key];
    return (
      <label className="studio-v2-design-color">
        <span>{label}</span>
        <input
          type="color"
          value={colorInputValue(value, fallback)}
          onChange={(event) => {
            if (key === "backgroundColor" || key === "textColor") onUpdateStyle(node.id, key, event.target.value);
            else onUpdateProps(node.id, { [key]: event.target.value });
          }}
        />
        <code>{String(value ?? fallback)}</code>
      </label>
    );
  };

  return (
    <div className={embedded ? "studio-v2-design-inspector" : "studio-v2-design-modal"} data-studio-control>
      <div className="studio-v2-design-modal-header">
        <div>
          <strong className="studio-v2-design-title"><BsIcon name="palette" className="h-3.5 w-3.5" /> {isHeader ? "Thiết kế Header" : "Thiết kế Footer"}</strong>
          <small>Chỉnh nhanh giao diện giống Canva</small>
        </div>
        {!embedded && <button type="button" aria-label="Đóng bảng thiết kế" onClick={onClose}><BsIcon name="x-lg" className="h-4 w-4" /></button>}
      </div>
      <div className="studio-v2-design-modal-body">
        <div className="studio-v2-design-fields">
          {colorField("Màu nền", "backgroundColor", defaultBackground)}
          {colorField("Màu chữ", "textColor", defaultText)}
          {isHeader && colorField("Nền Sidebar", "mobileMenuBackgroundColor", "#ffffff")}
          {isHeader && colorField("Chữ Sidebar", "mobileMenuTextColor", "#0f172a")}
          <label>
            <span>{isHeader ? "Thương hiệu" : "Tên thương hiệu"}</span>
            <input
              value={String(props[isHeader ? "brandText" : "brandName"] ?? "")}
              onChange={(event) => onUpdateProps(node.id, { [isHeader ? "brandText" : "brandName"]: event.target.value })}
            />
          </label>
          {isHeader && (
            <div className="studio-v2-logo-upload">
              <span>Logo thương hiệu</span>
              <div className="studio-v2-logo-upload-row">
                {typeof props.logoSrc === "string" && props.logoSrc ? <img src={props.logoSrc} alt="Logo hiện tại" /> : <span className="studio-v2-logo-placeholder"><BsIcon name="image" className="h-4 w-4" /></span>}
                <label className="studio-v2-logo-button">
                  <input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadLogo(file); }} />
                  <BsIcon name="upload" className="h-3.5 w-3.5" /> {isUploadingLogo ? "Đang tải..." : "Chọn logo"}
                </label>
                {typeof props.logoSrc === "string" && props.logoSrc ? <button type="button" className="studio-v2-logo-clear" onClick={() => onUpdateProps(node.id, { logoSrc: "" })}>Xóa</button> : null}
              </div>
              {logoError ? <small className="studio-v2-logo-error">{logoError}</small> : null}
            </div>
          )}
          {isHeader && ([
            ["desktopBackgroundImage", "Ảnh nền Header desktop", "desktop"],
            ["mobileBackgroundImage", "Ảnh nền Sidebar mobile", "mobile"],
          ] as const).map(([key, label, target]) => (
            <div className="studio-v2-logo-upload" key={key}>
              <span>{label}</span>
              <div className="studio-v2-logo-upload-row">
                {typeof props[key] === "string" && props[key] ? <span className="studio-v2-background-preview" style={{ backgroundImage: `url("${props[key]}")` }} /> : <span className="studio-v2-logo-placeholder"><BsIcon name="image" className="h-4 w-4" /></span>}
                <label className="studio-v2-logo-button">
                  <input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadBackground(file, key); }} />
                  <BsIcon name="upload" className="h-3.5 w-3.5" /> {uploadingBackground === target ? "Đang tải..." : "Chọn ảnh"}
                </label>
                {typeof props[key] === "string" && props[key] ? <button type="button" className="studio-v2-logo-clear" onClick={() => onUpdateProps(node.id, { [key]: "" })}>Xóa</button> : null}
              </div>
            </div>
          ))}
          {isHeader && (
            <label>
              <span>Vị trí cụm nút Nav</span>
              <select value={String(props.navPosition ?? "right")} onChange={(event) => onUpdateProps(node.id, { navPosition: event.target.value })}>
                <option value="left">Bên trái</option><option value="center">Ở giữa</option><option value="right">Bên phải</option>
              </select>
            </label>
          )}
          <div className="studio-v2-design-edge-section">
            <div className="studio-v2-design-subtitle"><BsIcon name="crop" className="h-3.5 w-3.5" /> Cạnh & viền</div>
            <div className="studio-v2-design-edge-grid">
              {(["radiusTL", "radiusTR", "radiusBR", "radiusBL"] as const).map((key) => (
                <label key={key}>
                  <span>{key === "radiusTL" ? "↖" : key === "radiusTR" ? "↗" : key === "radiusBR" ? "↘" : "↙"}</span>
                  <input type="number" min={0} max={160} value={Number(visualStyle[key] ?? visualStyle.borderRadius ?? 0)} onChange={(event) => onUpdateProps(node.id, { visualStyle: { ...visualStyle, [key]: Number(event.target.value) } })} />
                </label>
              ))}
            </div>
            <div className="studio-v2-design-edge-footer">
              <label><span>Viền</span><input type="number" min={0} max={16} value={Number(visualStyle.borderWidth ?? 0)} onChange={(event) => onUpdateProps(node.id, { visualStyle: { ...visualStyle, borderWidth: Number(event.target.value) } })} /></label>
              <label><span>Màu viền</span><input type="color" value={colorInputValue(visualStyle.borderColor, "#e2e8f0")} onChange={(event) => onUpdateProps(node.id, { visualStyle: { ...visualStyle, borderColor: event.target.value } })} /></label>
            </div>
          </div>
          {!isHeader && (
            <label>
              <span>Bản quyền</span>
              <input value={String(props.copyright ?? "")} onChange={(event) => onUpdateProps(node.id, { copyright: event.target.value })} />
            </label>
          )}
        </div>
        <div className="studio-v2-design-items">
          <div className="studio-v2-design-section-title"><span>{isHeader ? "Nút trên Header" : "Liên kết Footer"}</span><b>{items.length}</b></div>
          {items.map((item, index) => {
            const itemProps = asDesignProps(item.props);
            const itemStyle = asDesignProps(itemProps.visualStyle);
            const itemFallbackBg = itemProps.variant === "pill" || itemProps.variant === "primary" ? "#4f75ff" : "#ffffff";
            const itemFallbackText = itemProps.variant === "pill" || itemProps.variant === "primary" ? "#ffffff" : "#0f172a";
            return (
              <div className="studio-v2-design-item" key={`${String(itemProps.id ?? index)}-${index}`}>
                <input
                  aria-label={`Tên ${index + 1}`}
                  value={String(itemProps.label ?? itemProps.content ?? "")}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (item.type === "TextBlock") {
                      onUpdateItem(node.id, slotName, index, { content: value });
                    } else if (isHeader) {
                      onUpdateItem(node.id, slotName, index, { label: value });
                    } else {
                      // Footer links use this field as their destination. Keep
                      // label and href in sync so a pasted social URL becomes
                      // an icon and remains clickable after persistence.
                      onUpdateItem(node.id, slotName, index, { label: value, href: value });
                    }
                  }}
                />
                {isHeader && (
                  <select
                    className="studio-v2-design-item-route"
                    aria-label={`Đi tới trang cho nút ${index + 1}`}
                    value={pages.some((page) => page.route === itemProps.href) ? String(itemProps.href) : ""}
                    onChange={(event) => {
                      const route = event.target.value;
                      onUpdateItem(node.id, slotName, index, {
                        href: route || "#",
                        interactions: route ? [{
                          id: `flow-nav-${String(itemProps.id ?? index)}`,
                          trigger: "click",
                          preventDefault: true,
                          steps: [{
                            id: `step-nav-${String(itemProps.id ?? index)}`,
                            type: "navigate",
                            params: { targetType: "internal_page", route },
                          }],
                        }] : [],
                      });
                    }}
                  >
                    <option value="">Không điều hướng</option>
                    {pages.map((page) => <option key={page.id} value={page.route}>{page.title} ({page.route})</option>)}
                  </select>
                )}
                {isHeader && (
                  <select
                    className="studio-v2-design-item-target"
                    aria-label={`Cuộn tới thành phần cho nút ${index + 1}`}
                    value={(() => {
                      const firstFlow = Array.isArray(itemProps.interactions) ? itemProps.interactions[0] as DesignProps | undefined : undefined;
                      const firstStep = firstFlow && Array.isArray(firstFlow.steps) ? firstFlow.steps[0] as DesignProps | undefined : undefined;
                      return firstStep?.type === "scroll_to" ? String((firstStep.params as DesignProps | undefined)?.targetElementId ?? "") : "";
                    })()}
                    onChange={(event) => {
                      const targetElementId = event.target.value;
                      onUpdateItem(node.id, slotName, index, targetElementId ? {
                        href: `#${targetElementId}`,
                        interactions: [{
                          id: `flow-scroll-${String(itemProps.id ?? index)}`,
                          trigger: "click",
                          preventDefault: true,
                          steps: [{
                            id: `step-scroll-${String(itemProps.id ?? index)}`,
                            type: "scroll_to",
                            params: { targetElementId, behavior: "smooth" },
                          }],
                        }],
                      } : { href: "#", interactions: [] });
                    }}
                  >
                    <option value="">Không cuộn tới thành phần</option>
                    {targets.map((target) => <option key={target.id} value={target.id}>{target.label} (#{target.id})</option>)}
                  </select>
                )}
                {isHeader && (
                  <select value={String(itemProps.variant ?? (item.type === "Button" ? "primary" : "link"))} onChange={(event) => onUpdateItem(node.id, slotName, index, { variant: event.target.value })}>
                    {item.type === "Button" ? <><option value="primary">Nút màu</option><option value="secondary">Nút phụ</option><option value="outline">Viền</option></> : <><option value="link">Chữ</option><option value="pill">Pill</option><option value="outline">Viền</option></>}
                  </select>
                )}
                <input type="color" title="Màu nút" value={colorInputValue(itemStyle.backgroundColor, itemFallbackBg)} onChange={(event) => onUpdateItem(node.id, slotName, index, { visualStyle: { ...itemStyle, backgroundColor: event.target.value } })} />
                <input type="color" title="Màu chữ trên nút" value={colorInputValue(itemStyle.textColor, itemFallbackText)} onChange={(event) => onUpdateItem(node.id, slotName, index, { visualStyle: { ...itemStyle, textColor: event.target.value } })} />
                <button type="button" className="studio-v2-design-transparent" title="Không nền" aria-label="Không nền" onClick={() => onUpdateItem(node.id, slotName, index, { visualStyle: { ...itemStyle, backgroundColor: "transparent" } })}>∅</button>
                <button type="button" className="studio-v2-design-remove" aria-label="Xóa nút" onClick={() => onRemoveItem(node.id, slotName, index)}><BsIcon name="trash" className="h-3.5 w-3.5" /></button>
              </div>
            );
          })}
          <button type="button" className="studio-v2-design-add" onClick={() => onAddItem(node.id, node.type as "HeaderNavbar" | "Footer")}><BsIcon name="plus" className="h-3.5 w-3.5" /> Thêm {isHeader ? "nút" : "liên kết"}</button>
        </div>
      </div>
    </div>
  );
}

export function StudioCanvasWorkspace({
  projectId,
  pageId,
  title,
  pages,
  targets,
  theme,
  animationsEnabled = false,
  onAnimationsChange,
  breakpoint,
  onBreakpointChange,
  legacyData,
  onDocumentChange,
}: {
  projectId: string;
  pageId: string;
  title: string;
  pages: FlowPageOption[];
  targets: FlowEditorTargetOption[];
  theme?: Partial<ThemeTokens>;
  animationsEnabled?: boolean;
  onAnimationsChange?: (enabled: boolean) => void;
  breakpoint?: Breakpoint;
  onBreakpointChange?: (next: Breakpoint) => void;
  legacyData: LegacyPageData;
  onDocumentChange: (nextData: Data) => void;
}) {
  // The page key controls lifecycle. Parent rerenders and autosave echoes must
  // never reconstruct this store or reset Canvas selection/history.
  const [store] = useState(() => new EditorStore(
    legacyPageToCanvasDocument(legacyData, { id: pageId, title }),
  ));
  const controller = useMemo(() => new InteractionController(store), [store]);
  const snapshot = useEditorSnapshot(store);
  const [internalBreakpoint, setInternalBreakpoint] = useState<Breakpoint>("desktop");
  const activeBreakpoint = breakpoint ?? internalBreakpoint;
  const setActiveBreakpoint = useCallback((next: Breakpoint) => {
    setInternalBreakpoint(next);
    onBreakpointChange?.(next);
  }, [onBreakpointChange]);
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const renderRootRef = useRef<HTMLDivElement | null>(null);
  const [surfaceMetrics, setSurfaceMetrics] = useState<StudioPageMetrics>(() => ({
    viewportWidth: snapshot.document.page.width,
    headerHeight: 0,
    footerHeight: 0,
    configuredBodyHeight: Math.max(240, snapshot.document.page.height),
    bodyHeight: Math.max(240, snapshot.document.page.height),
    bodyMinTop: 0,
    frames: {},
  }));
  const metricsRef = useRef<StudioPageMetrics>(surfaceMetrics);
  metricsRef.current = surfaceMetrics;
  const [bounds, setBounds] = useState<Record<NodeId, Bounds>>({});
  const [renderedHeight, setRenderedHeight] = useState(snapshot.document.page.height);
  const [zoom, setZoomValue] = useState(1);
  const [autoFitPending, setAutoFitPending] = useState(true);
  const [panelsHidden, setPanelsHidden] = useState(false);
  const viewport = { zoom, panX: 0, panY: 0 };
  const getInteractionViewport = () => {
    const rect = renderRootRef.current?.getBoundingClientRect();
    return { zoom, panX: rect?.left ?? 0, panY: rect?.top ?? 0 };
  };
  const getCanvasPoint = (clientX: number, clientY: number) => {
    const rect = renderRootRef.current?.getBoundingClientRect();
    return {
      x: (clientX - (rect?.left ?? 0)) / zoom,
      y: (clientY - (rect?.top ?? 0)) / zoom,
    };
  };
  const changeZoom = useCallback((value: number, fit = false, anchor?: { clientX: number; clientY: number }) => {
    const next = Math.max(0.01, Math.min(4, Math.round(value * 100) / 100));
    const scroller = artboardRef.current;
    const surface = renderRootRef.current;
    if (!scroller || !surface || next === zoom) return;
    const bounds = scroller.getBoundingClientRect();
    const anchorX = anchor?.clientX ?? bounds.left + scroller.clientWidth / 2;
    const anchorY = anchor?.clientY ?? bounds.top + scroller.clientHeight / 2;
    const rect = surface.getBoundingClientRect();
    const x = (anchorX - rect.left) / zoom;
    const y = (anchorY - rect.top) / zoom;
    setZoomValue(next);
    requestAnimationFrame(() => {
      if (fit) { scroller.scrollTo({ left: 0, top: 0 }); return; }
      const updated = surface.getBoundingClientRect();
      scroller.scrollLeft += updated.left + x * next - anchorX;
      scroller.scrollTop += updated.top + y * next - anchorY;
    });
  }, [zoom]);
  const handleCanvasWheel = useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.1 : 0.9;
    changeZoom(zoom * factor, false, { clientX: event.clientX, clientY: event.clientY });
  }, [changeZoom, zoom]);
  const fitCanvas = useCallback(() => {
    const scroller = artboardRef.current;
    if (!scroller) return;
    const style = getComputedStyle(scroller);
    const width = scroller.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const height = scroller.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const pageHeight = renderRootRef.current?.offsetHeight || renderedHeight;
    changeZoom(Math.min(width / surfaceMetrics.viewportWidth, height / pageHeight), true);
    if (Math.abs(zoom - Math.min(width / surfaceMetrics.viewportWidth, height / pageHeight)) < 0.005) scroller.scrollTo({ left: 0, top: 0 });
  }, [changeZoom, renderedHeight, surfaceMetrics.viewportWidth, zoom]);

  useEffect(() => {
    if (!autoFitPending) return;
    const frame = requestAnimationFrame(() => {
      fitCanvas();
      setAutoFitPending(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [autoFitPending, fitCanvas]);
  const transientFrameRef = useRef<number | null>(null);
  const [renamingId, setRenamingId] = useState<NodeId | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: NodeId } | null>(null);
  const [layerPanelOpen, setLayerPanelOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"layers" | "inspector" | null>(null);
  const [draggedLayerId, setDraggedLayerId] = useState<NodeId | null>(null);
  const [marquee, setMarquee] = useState<MarqueeState | null>(null);

  const measureSelection = useCallback(() => {
    const root = renderRootRef.current;
    if (!root) return;
    const surfaceRect = root.getBoundingClientRect();
    setRenderedHeight((previous) => previous === root.offsetHeight ? previous : root.offsetHeight);
    const next: Record<NodeId, Bounds> = {};
    for (const id of Object.keys(snapshot.document.nodes)) {
      const element = root.querySelector<HTMLElement>(`[data-canvas-id="${CSS.escape(id)}"]`);
      if (!element) continue;
      const rect = element.getBoundingClientRect();
      next[id] = {
        left: (rect.left - surfaceRect.left) / viewport.zoom,
        top: (rect.top - surfaceRect.top) / viewport.zoom,
        width: rect.width / viewport.zoom,
        height: rect.height / viewport.zoom,
      };
    }
    setBounds(next);
  }, [snapshot.document, viewport.zoom]);

  const handleMetricsChange = useCallback((next: StudioPageMetrics) => {
    metricsRef.current = next;
    setSurfaceMetrics(next);
  }, []);

  useEffect(() => {
    const root = renderRootRef.current;
    if (!root) return;
    const frame = requestAnimationFrame(measureSelection);
    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(measureSelection)
      : null;
    observer?.observe(root);
    root.querySelectorAll<HTMLElement>("[data-canvas-id]").forEach((element) => observer?.observe(element));
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [snapshot.document, activeBreakpoint, surfaceMetrics, measureSelection]);

  useEffect(() => {
    const root = artboardRef.current;
    if (!root) return;
    root.addEventListener("scroll", measureSelection, true);
    window.addEventListener("resize", measureSelection);
    return () => {
      root.removeEventListener("scroll", measureSelection, true);
      window.removeEventListener("resize", measureSelection);
    };
  }, [measureSelection]);

  const selectedId = snapshot.primarySelectedId;
  const selectedBounds = selectedId ? bounds[selectedId] : undefined;
  const selectedNode = selectedId ? snapshot.document.nodes[selectedId] : undefined;
  const isFreeformSelection = selectedNode?.layout.mode === "freeform";
  const footerNodeId = snapshot.document.rootIds.find((id) => snapshot.document.nodes[id]?.type === "Footer");
  const footerBounds = footerNodeId ? bounds[footerNodeId] : undefined;
  const isDesignNode = (node?: CanvasDocument["nodes"][string]) =>
    node?.type === "HeaderNavbar" || node?.type === "Footer";

  const arrangeNode = (nodeId: NodeId, placement: "front" | "back" | "forward" | "backward") => {
    try {
      store.apply({ type: "node.arrange", nodeId, placement });
    } catch {
      // Locked nodes and invalid sibling states are rejected by the engine.
    }
    setContextMenu(null);
  };

  const moveLayerBefore = (draggedId: NodeId, targetId: NodeId) => {
    if (draggedId === targetId) return;
    const dragged = store.document.nodes[draggedId];
    const target = store.document.nodes[targetId];
    if (!dragged || !target || dragged.parentId !== target.parentId) return;
    const siblings = dragged.parentId === null
      ? store.document.rootIds
      : store.document.nodes[dragged.parentId]?.childIds;
    if (!siblings) return;
    const fromIndex = siblings.indexOf(draggedId);
    const targetIndex = siblings.indexOf(targetId);
    if (fromIndex < 0 || targetIndex < 0) return;
    store.apply({
      type: "node.move",
      nodeId: draggedId,
      parentId: dragged.parentId,
      index: fromIndex < targetIndex ? targetIndex - 1 : targetIndex,
    });
  };

  const updateDesignProps = (nodeId: NodeId, patch: DesignProps) => {
    const node = store.document.nodes[nodeId];
    if (!node) return;
    store.apply({ type: "node.update", nodeId, patch: { props: { ...node.props, ...patch } } });
  };

  const updateDesignStyle = (nodeId: NodeId, key: "backgroundColor" | "textColor", value: string) => {
    const node = store.document.nodes[nodeId];
    if (!node) return;
    updateDesignProps(nodeId, { visualStyle: { ...asDesignProps(node.props.visualStyle), [key]: value } });
  };

  const updateDesignItem = (nodeId: NodeId, slotName: "navItems" | "links", index: number, patch: DesignProps) => {
    const node = store.document.nodes[nodeId];
    if (!node) return;
    const slot = asDesignSlot(node.props[slotName]);
    if (!slot[index]) return;
    slot[index] = { ...slot[index], props: { ...asDesignProps(slot[index].props), ...patch } };
    const childId = node.childIds.filter((id) => store.document.nodes[id]?.slotName === slotName)[index];
    const operations: CanvasOperation[] = [{
      type: "node.update" as const,
      nodeId,
      patch: { props: { ...node.props, [slotName]: slot } },
    }];
    if (childId) {
      const child = store.document.nodes[childId]!;
      operations.push({
        type: "node.update" as const,
        nodeId: childId,
        patch: { props: { ...child.props, ...patch } },
      });
    }
    store.applyBatch(operations);
  };

  const removeDesignItem = (nodeId: NodeId, slotName: "navItems" | "links", index: number) => {
    const node = store.document.nodes[nodeId];
    if (!node) return;
    const slot = asDesignSlot(node.props[slotName]);
    slot.splice(index, 1);
    const childId = node.childIds.filter((id) => store.document.nodes[id]?.slotName === slotName)[index];
    const operations: CanvasOperation[] = [{
      type: "node.update" as const,
      nodeId,
      patch: { props: { ...node.props, [slotName]: slot } },
    }];
    if (childId) operations.push({ type: "node.delete" as const, nodeId: childId });
    store.applyBatch(operations);
  };

  const addDesignItem = (nodeId: NodeId, type: "HeaderNavbar" | "Footer") => {
    const node = store.document.nodes[nodeId];
    if (!node) return;
    const slotName = type === "HeaderNavbar" ? "navItems" : "links";
    const slot = asDesignSlot(node.props[slotName]);
    const item = {
      type: type === "HeaderNavbar" ? "Button" : "NavLink",
      props: type === "HeaderNavbar"
        ? { id: `button-${crypto.randomUUID()}`, label: "Nút mới", variant: "primary", size: "md", align: "left", interactions: [] }
        : { id: `footer-link-${crypto.randomUUID()}`, label: "Liên kết mới", href: "#", variant: "link", interactions: [] },
    } as DesignSlotItem;
    slot.push(item);
    const child = createFlowNode({
      id: String(item.props?.id),
      type: String(item.type),
      props: asDesignProps(item.props),
      parentId: nodeId,
      slotName,
    });
    store.applyBatch([
      { type: "node.update", nodeId, patch: { props: { ...node.props, [slotName]: slot } } },
      { type: "node.insert", node: child, parentId: nodeId, index: node.childIds.length },
    ]);
  };

  const extendBody = () => {
    const currentHeight = activeBreakpoint === "desktop"
      ? snapshot.document.page.height
      : snapshot.document.page.responsiveHeights?.[activeBreakpoint] ?? snapshot.document.page.height;
    store.apply({ type: "page.resize", height: currentHeight + 240, breakpoint: activeBreakpoint });
  };

  const shrinkBody = () => {
    const currentHeight = activeBreakpoint === "desktop"
      ? snapshot.document.page.height
      : snapshot.document.page.responsiveHeights?.[activeBreakpoint] ?? snapshot.document.page.height;
    store.apply({ type: "page.resize", height: Math.max(240, currentHeight - 240), breakpoint: activeBreakpoint });
  };

  const getNodeConstraints = (node: CanvasDocument["nodes"][string]): InteractionConstraints => {
    const metrics = metricsRef.current;
    const initialFrame = metrics.frames[node.id]
      ?? (node.layout.mode === "freeform" ? node.layout.frame : undefined);
    if (node.parentId !== null) {
      return { breakpoint: activeBreakpoint, initialFrame };
    }
    return {
      breakpoint: activeBreakpoint,
      initialFrame,
      minX: 0,
      maxX: metrics.viewportWidth,
      minY: activeBreakpoint === "mobile" ? metrics.bodyMinTop : 0,
      maxY: metrics.headerHeight + metrics.configuredBodyHeight,
    };
  };

  const getInsertFrame = (defaultWidth: number, defaultHeight: number, defaultX = 120, defaultY = 120) => {
    const metrics = metricsRef.current;
    const baseWidth = snapshot.document.page.width;
    const freeformCount = Object.values(snapshot.document.nodes).filter((n) => n.layout.mode === "freeform").length;
    const cascadeX = (freeformCount % 5) * 32;
    const cascadeY = (freeformCount % 5) * 44;
    const scroller = artboardRef.current;
    const surface = renderRootRef.current;
    let visibleCenter: { x: number; y: number } | null = null;
    if (scroller && surface) {
      const scrollerRect = scroller.getBoundingClientRect();
      const surfaceRect = surface.getBoundingClientRect();
      visibleCenter = {
        x: (scrollerRect.left + scroller.clientWidth / 2 - surfaceRect.left) / zoom,
        y: (scrollerRect.top + scroller.clientHeight / 2 - surfaceRect.top) / zoom,
      };
    }
    const requestedX = (visibleCenter?.x ?? defaultX) - defaultWidth / 2 + cascadeX;
    const requestedY = (visibleCenter?.y ?? defaultY) - defaultHeight / 2 + cascadeY;
    const maxBodyBottom = metrics.headerHeight + metrics.configuredBodyHeight;
    const safeDesktopY = Math.min(Math.max(metrics.headerHeight + 32, requestedY), Math.max(metrics.headerHeight + 16, maxBodyBottom - defaultHeight));
    const desktopFrame = {
      x: Math.round(Math.min(Math.max(0, requestedX), Math.max(0, baseWidth - defaultWidth))),
      y: Math.round(safeDesktopY),
      width: defaultWidth,
      height: defaultHeight,
      rotation: 0,
      zIndex: Object.keys(snapshot.document.nodes).length + 1,
    };
    if (activeBreakpoint === "desktop") {
      return { frame: desktopFrame, responsive: undefined };
    }
    const vw = metrics.viewportWidth;
    const width = Math.min(defaultWidth, Math.max(80, vw - 32));
    const height = Math.min(defaultHeight, Math.max(24, metrics.configuredBodyHeight - 24));
    const x = Math.max(16, Math.min(Math.round((visibleCenter?.x ?? vw / 2) - width / 2 + cascadeX), vw - width));
    const minY = Math.max(metrics.bodyMinTop, metrics.headerHeight + 16);
    const y = Math.min(Math.max(Math.round((visibleCenter?.y ?? minY) - height / 2 + cascadeY), minY), Math.max(minY, maxBodyBottom - height));
    return {
      frame: desktopFrame,
      responsive: {
        [activeBreakpoint]: { x, y, width, height, rotation: 0 },
      },
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    // Controls rendered on top of the canvas (including the Body +/- buttons)
    // must receive the event before their surrounding canvas node is hit-tested.
    if (target.closest("[data-studio-control]")) return;
    const nodeElement = target.closest<HTMLElement>("[data-canvas-id]");
    if (!nodeElement) {
      const point = getCanvasPoint(event.clientX, event.clientY);
      const additive = event.shiftKey || event.metaKey || event.ctrlKey;
      if (!additive) store.clearSelection();
      setMarquee({ startX: point.x, startY: point.y, currentX: point.x, currentY: point.y, additive });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    const id = nodeElement.dataset.canvasId;
    if (!id) return;
    event.preventDefault();
    event.stopPropagation();
    const additive = event.shiftKey || event.metaKey || event.ctrlKey;
    const node = snapshot.document.nodes[id];
    if (!node?.visible) return;
    if (additive && snapshot.selectedIds.includes(id)) {
      store.select(id, { additive: true });
      return;
    }
    if (isDesignNode(node)) {
      store.select(id, { additive });
      return;
    }
    if (node.layout.mode === "freeform" && !node.locked) {
      event.currentTarget.setPointerCapture(event.pointerId);
      if (!additive && snapshot.selectedIds.length > 1 && snapshot.selectedIds.includes(id)) {
        const frames = Object.fromEntries(snapshot.selectedIds.flatMap((selectedNodeId) => {
          const selected = snapshot.document.nodes[selectedNodeId];
          if (!selected || selected.layout.mode !== "freeform") return [];
          return [[selectedNodeId, surfaceMetrics.frames[selectedNodeId] ?? selected.layout.frame]];
        })) as Record<NodeId, FreeformFrame>;
        controller.selectionMoveStart(snapshot.selectedIds, { x: event.clientX, y: event.clientY }, getInteractionViewport(), { breakpoint: activeBreakpoint, frames });
      } else {
        controller.pointerDown(id, { x: event.clientX, y: event.clientY }, getInteractionViewport(), {
          additive,
          ...getNodeConstraints(node),
        });
      }
    } else {
      store.select(id, { additive });
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (marquee) {
      const point = getCanvasPoint(event.clientX, event.clientY);
      setMarquee((current) => current ? { ...current, currentX: point.x, currentY: point.y } : current);
      return;
    }
    if (!controller.isInteracting) return;
    controller.pointerMove({ x: event.clientX, y: event.clientY }, getInteractionViewport());
    if (controller.activeSelectionFrames) controller.selectionMove({ x: event.clientX, y: event.clientY }, getInteractionViewport());
    if (controller.isResizing) controller.resizeMove({ x: event.clientX, y: event.clientY }, getInteractionViewport());
    if (controller.isRotating) controller.rotateMove({ x: event.clientX, y: event.clientY }, getInteractionViewport(), event.shiftKey);

    // Keep pointer feedback on the compositor path. The canonical store is
    // updated only on pointerup, so Puck and the layer tree do not rerender
    // once per pointer event.
    if (transientFrameRef.current === null) {
      transientFrameRef.current = requestAnimationFrame(() => {
        transientFrameRef.current = null;
        const root = renderRootRef.current;
        if (!root) return;
        const selectionFrames = controller.activeSelectionFrames;
        const updates = selectionFrames
          ? Object.entries(selectionFrames)
          : controller.activeNodeId && controller.activeFrame
            ? [[controller.activeNodeId, controller.activeFrame] as const]
            : [];
        for (const [id, frame] of updates) {
          const element = root.querySelector<HTMLElement>(`[data-canvas-id="${CSS.escape(id)}"]`);
          if (!element) continue;
          const node = store.document.nodes[id];
          const isRootBody = Boolean(node && node.parentId === null && node.type !== "HeaderNavbar" && node.type !== "Footer");
          const localTop = isRootBody ? frame.y - metricsRef.current.headerHeight : frame.y;
          Object.assign(element.style, {
            left: `${frame.x}px`,
            top: `${localTop}px`,
            width: `${frame.width}px`,
            height: `${frame.height}px`,
            transform: `rotate(${frame.rotation}deg)`,
          });
        }
        measureSelection();
      });
    }
  };

  const handlePointerUp = () => {
    if (marquee) {
      const left = Math.min(marquee.startX, marquee.currentX);
      const top = Math.min(marquee.startY, marquee.currentY);
      const right = Math.max(marquee.startX, marquee.currentX);
      const bottom = Math.max(marquee.startY, marquee.currentY);
      if (right - left > 3 || bottom - top > 3) {
        if (!marquee.additive) store.clearSelection();
        const selectedForMarquee = new Set(marquee.additive ? snapshot.selectedIds : []);
        for (const [id, rect] of Object.entries(bounds)) {
          const node = snapshot.document.nodes[id];
          if (!node || !node.visible || (node.layout.mode !== "freeform" && !isDesignNode(node))) continue;
          const intersects = rect.left <= right && rect.left + rect.width >= left && rect.top <= bottom && rect.top + rect.height >= top;
          if (intersects && !selectedForMarquee.has(id)) {
            store.select(id, { additive: true });
            selectedForMarquee.add(id);
          }
        }
      }
      setMarquee(null);
      return;
    }
    if (controller.activeSelectionFrames) controller.selectionMoveUp();
    if (controller.isDragging) controller.pointerUp();
    if (controller.isResizing) controller.resizeUp();
    if (controller.isRotating) controller.rotateUp();
    if (transientFrameRef.current !== null) {
      cancelAnimationFrame(transientFrameRef.current);
      transientFrameRef.current = null;
    }
    requestAnimationFrame(measureSelection);
  };

  const handleResizeStart = (handle: ResizeHandle, event: ReactPointerEvent<HTMLElement>) => {
    if (!selectedId || !isFreeformSelection || !selectedNode || selectedNode.locked) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    controller.resizeStart(selectedId, handle, { x: event.clientX, y: event.clientY }, getInteractionViewport(), getNodeConstraints(selectedNode));
  };

  const handleRotateStart = (event: ReactPointerEvent<HTMLElement>) => {
    if (!selectedId || !isFreeformSelection || !selectedNode || selectedNode.locked) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    controller.rotateStart(selectedId, { x: event.clientX, y: event.clientY }, getInteractionViewport(), getNodeConstraints(selectedNode));
  };

  const handleInsertShape = (shapeType: "rectangle" | "circle" | "pill" | "triangle" | "line") => {
    const labels = {
      rectangle: "Hình chữ nhật",
      circle: "Hình tròn",
      pill: "Hình bo tròn",
      triangle: "Hình tam giác",
      line: "Đường thẳng",
    } as const;
    const id = `shape-${crypto.randomUUID()}`;
    const placement = getInsertFrame(shapeType === "line" ? 220 : 180, shapeType === "line" ? 8 : 120, 120, 120);
    store.apply({
      type: "node.insert",
      node: createFreeformNode({
        id,
        type: "ShapeBlock",
        name: labels[shapeType],
        props: {
          shapeType,
          visualStyle: { backgroundColor: "#4f75ff" },
        },
        frame: placement.frame,
        responsive: placement.responsive,
      }),
    });
    store.select(id);
  };

  const handleInsertText = (type: "Heading" | "TextBlock", variant: "h1" | "h2" | "h3" | "p") => {
    const isHeading = type === "Heading";
    const id = `${isHeading ? "heading" : "text"}-${crypto.randomUUID()}`;
    const placement = getInsertFrame(460, isHeading ? 72 : 110, 120, isHeading ? 120 : 220);
    store.apply({
      type: "node.insert",
      node: createFreeformNode({
        id,
        type,
        name: isHeading ? `Tiêu đề ${variant.toUpperCase()}` : "Đoạn văn bản",
        props: isHeading
          ? { text: "Tiêu đề mới", level: variant, align: "left", visualStyle: { fontSize: variant === "h1" ? 40 : variant === "h2" ? 32 : 24 } }
          : { content: "Nội dung đoạn văn mới", align: "left", visualStyle: { fontSize: 18 } },
        frame: placement.frame,
        responsive: placement.responsive,
      }),
    });
    store.select(id);
  };

  const uploadImage = async (file: File, replaceNodeId?: NodeId) => {
    setIsUploadingImage(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`/api/v1/projects/${projectId}/assets`, { method: "POST", body: form });
      const result = (await response.json()) as { asset?: { url?: string }; error?: string };
      if (!response.ok || !result.asset?.url) throw new Error(result.error || "Không thể tải hình ảnh");

      if (replaceNodeId) {
        const node = store.document.nodes[replaceNodeId];
        if (node?.type === "ImageBlock") {
          store.apply({
            type: "node.update",
            nodeId: replaceNodeId,
            patch: { props: { ...node.props, src: result.asset.url, alt: file.name.replace(/\.[^/.]+$/, "") } },
          });
          store.select(replaceNodeId);
        }
        return;
      }

      const id = `image-${crypto.randomUUID()}`;
      const placement = getInsertFrame(320, 220, 120, 120);
      store.apply({
        type: "node.insert",
        node: createFreeformNode({
          id,
          type: "ImageBlock",
          name: "Hình ảnh",
          props: {
            src: result.asset.url,
            alt: file.name.replace(/\.[^/.]+$/, ""),
            fit: "fill",
            cropZoom: 1,
            focusX: 50,
            focusY: 50,
            visualStyle: {},
          },
          frame: placement.frame,
          responsive: placement.responsive,
        }),
      });
      store.select(id);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Không thể tải hình ảnh");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleInsertLayout = (type: "HeaderNavbar" | "Footer") => {
    const id = `${type.toLowerCase()}-${crypto.randomUUID()}`;
    const node = type === "HeaderNavbar"
      ? createFlowNode({
          id,
          type,
          name: "Header",
          props: {
            brandText: "MyBrand",
            layout: "left-right",
            sticky: false,
            themeTone: "light",
            navItems: [],
          },
        })
      : createFlowNode({
          id,
          type,
          name: "Footer",
          props: {
            brandName: "MyBrand",
            copyright: "© 2026 MyBrand. All rights reserved.",
            links: [],
          },
        });
    store.apply({ type: "node.insert", node, index: type === "HeaderNavbar" ? 0 : undefined });
    store.select(id);
  };

  const commitRename = (id: NodeId) => {
    const name = renameValue.trim();
    setRenamingId(null);
    if (name) store.apply({ type: "node.update", nodeId: id, patch: { name } });
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) store.redo();
        else store.undo();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        store.redo();
      } else if (event.key === "Escape") {
        controller.cancel();
        store.clearSelection();
        setContextMenu(null);
      } else if (event.altKey && event.key.toLowerCase() === "l") {
        event.preventDefault();
        setLayerPanelOpen((open) => !open);
        setContextMenu(null);
      } else if ((event.key === "Delete" || event.key === "Backspace") && snapshot.selectedIds.length) {
        event.preventDefault();
        const operations = [...snapshot.selectedIds].reverse()
          .filter((id) => store.document.nodes[id])
          .map((nodeId) => ({ type: "node.delete" as const, nodeId }));
        if (operations.length) store.applyBatch(operations);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [controller, snapshot.selectedIds, store]);

  useEffect(() => {
    if (!contextMenu) return;
    const close = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-studio-control]")) return;
      setContextMenu(null);
    };
    document.addEventListener("pointerdown", close);
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("blur", close);
    };
  }, [contextMenu]);

  const onDocumentChangeRef = useRef(onDocumentChange);
  onDocumentChangeRef.current = onDocumentChange;

  useEffect(() => {
    let isInitialSnapshot = true;
    const unsubscribe = store.subscribe((next) => {
      if (isInitialSnapshot) {
        isInitialSnapshot = false;
        return;
      }
      const converted = canvasDocumentToLegacyPuck(next.document);
      onDocumentChangeRef.current(converted as unknown as Data);
    });
    return unsubscribe;
  }, [store]);

  const allNodes = flattenNodes(snapshot.document);
  const selectedTextStyle = selectedNode ? responsiveVisualStyle(selectedNode.props, activeBreakpoint) : {};
  const selectedResolvedFrame = selectedNode?.layout.mode === "freeform"
    ? (surfaceMetrics.frames[selectedNode.id] ?? selectedNode.layout.frame)
    : null;
  const updateSelectedFrameField = (key: "x" | "y" | "width" | "height" | "rotation", rawValue: number) => {
    if (!selectedNode || selectedNode.layout.mode !== "freeform" || !Number.isFinite(rawValue)) return;
    const current = surfaceMetrics.frames[selectedNode.id] ?? selectedNode.layout.frame;
    const next = { ...current, [key]: rawValue };
    next.width = Math.max(16, next.width);
    next.height = Math.max(16, next.height);
    if (selectedNode.parentId === null) {
      const minY = activeBreakpoint === "mobile" ? surfaceMetrics.bodyMinTop : 0;
      const maxY = surfaceMetrics.headerHeight + surfaceMetrics.configuredBodyHeight;
      if (next.y < minY) next.y = minY;
      if (next.y + next.height > maxY) {
        if (key === "height") next.height = Math.max(16, maxY - next.y);
        else next.y = Math.max(minY, maxY - next.height);
      }
    }
    if (activeBreakpoint !== "desktop") {
      store.apply({
        type: "node.set-responsive",
        nodeId: selectedNode.id,
        breakpoint: activeBreakpoint,
        patch: { x: next.x, y: next.y, width: next.width, height: next.height, rotation: next.rotation },
      });
    } else if (key === "rotation") {
      store.apply({ type: "node.rotate", nodeId: selectedNode.id, rotation: next.rotation });
    } else {
      store.apply({
        type: "node.resize",
        nodeId: selectedNode.id,
        frame: { x: next.x, y: next.y, width: next.width, height: next.height },
      });
    }
  };
  const bodyExtensionTop = footerBounds
    ? footerBounds.top
    : surfaceMetrics.headerHeight + surfaceMetrics.bodyHeight;
  const updateSelectedProps = (patch: DesignProps) => {
    if (!selectedNode) return;
    store.apply({
      type: "node.update",
      nodeId: selectedNode.id,
      patch: { props: { ...selectedNode.props, ...patch } },
    });
  };
  const updateSelectedTextStyle = (patch: DesignProps) => {
    if (!selectedNode || activeBreakpoint === "desktop") {
      updateSelectedProps({ visualStyle: { ...selectedTextStyle, ...patch } });
      return;
    }
    const responsive = asDesignProps(selectedNode.props.responsiveStyle);
    const currentOverride = asDesignProps(responsive[activeBreakpoint]);
    updateSelectedProps({
      responsiveStyle: {
        ...responsive,
        [activeBreakpoint]: { ...currentOverride, ...patch },
      },
    });
  };

  return (
    <div className={`studio-v2-workspace ${panelsHidden ? "panels-hidden" : ""}`}>
      <aside id="studio-layers" className={`studio-v2-layers ${mobilePanel === "layers" ? "is-mobile-open" : ""}`}>
        <div className="studio-v2-panel-header">
          <span>Thành phần</span>
          <button type="button" className="studio-v2-panel-toggle" aria-label="Thu gọn hai bảng" title="Thu gọn hai bảng" aria-expanded="true" aria-controls="studio-layers studio-inspector" onClick={() => setPanelsHidden(true)}>
            <BsIcon name="arrows-fullscreen" className="h-4 w-4" />
          </button>
        </div>
        <div className="studio-v2-insert-library">
          <div className="studio-v2-library-heading"><span>Hình dạng</span><span>5</span></div>
          <div className="studio-v2-shape-actions">
            {SHAPE_ACTIONS.map((shape) => (
              <button
                key={shape.shapeType}
                type="button"
                title={`Thêm ${shape.label}`}
                aria-label={`Thêm ${shape.label}`}
                onClick={() => handleInsertShape(shape.shapeType)}
              >
                <BsIcon name={shape.icon} className="h-4 w-4" />
              </button>
            ))}
          </div>
          <div className="studio-v2-image-action">
            <label title="Tải ảnh lên và thêm vào Canvas">
              <BsIcon name="image" className="h-4 w-4" />
              <span>{isUploadingImage ? "Đang tải ảnh..." : "Thêm hình ảnh"}</span>
              <input
                type="file"
                accept="image/*"
                disabled={isUploadingImage}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void uploadImage(file);
                }}
              />
            </label>
          </div>
          <div className="studio-v2-library-heading"><span>Văn bản</span><span>4</span></div>
          <div className="studio-v2-text-actions">
            {TEXT_ACTIONS.map((item) => (
              <button
                key={`${item.type}-${item.label}`}
                type="button"
                title={item.type === "Heading" ? `Thêm tiêu đề ${item.label}` : "Thêm đoạn văn"}
                aria-label={item.type === "Heading" ? `Thêm tiêu đề ${item.label}` : "Thêm đoạn văn"}
                onClick={() => handleInsertText(item.type, item.type === "Heading" ? item.label.toLowerCase() as "h1" | "h2" | "h3" : "p")}
              >
                <BsIcon name={item.icon} className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <div className="studio-v2-library-heading"><span>Bố cục website</span><span>2</span></div>
          <div className="studio-v2-layout-actions">
            <button type="button" onClick={() => handleInsertLayout("HeaderNavbar")}>
              <BsIcon name="window" className="h-4 w-4" />
              <span><strong>Header</strong><small>Thanh điều hướng</small></span>
              <BsIcon name="plus" className="ml-auto h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => handleInsertLayout("Footer")}>
              <BsIcon name="layout-text-window" className="h-4 w-4" />
              <span><strong>Footer</strong><small>Chân trang website</small></span>
              <BsIcon name="plus" className="ml-auto h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="studio-v2-layer-list">
          {allNodes.map(({ id, depth }) => {
            const node = snapshot.document.nodes[id]!;
            const selected = snapshot.selectedIds.includes(id);
            return (
              <div
                key={id}
                className={`studio-v2-layer-row ${selected ? "is-selected" : ""}`}
                style={{ paddingLeft: 12 + depth * 14 }}
                onClick={(event) => {
                  store.select(id, { additive: event.shiftKey || event.metaKey || event.ctrlKey });
                }}
              >
                {renamingId === id ? (
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    onBlur={() => commitRename(id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") commitRename(id);
                      if (event.key === "Escape") setRenamingId(null);
                    }}
                  />
                ) : (
                  <span onDoubleClick={() => { setRenamingId(id); setRenameValue(nodeLabel(node)); }}>
                    {node.layout.mode === "freeform" ? "◇" : "▤"} {nodeLabel(node)}
                  </span>
                )}
                <button
                  type="button"
                  aria-label={node.visible ? "Ẩn lớp" : "Hiện lớp"}
                  onClick={(event) => {
                    event.stopPropagation();
                    store.apply({ type: "node.update", nodeId: id, patch: { visible: !node.visible } });
                  }}
                >
                  {node.visible ? "◉" : "○"}
                </button>
              </div>
            );
          })}
        </div>
        <div className="studio-v2-panel-footer">
          <button type="button" disabled={!snapshot.canUndo} onClick={() => store.undo()}>Undo</button>
          <button type="button" disabled={!snapshot.canRedo} onClick={() => store.redo()}>Redo</button>
        </div>
      </aside>

      <div className="studio-v2-stage">
        <div className="studio-v2-mobile-controls" data-studio-control>
          <button type="button" aria-pressed={!panelsHidden && mobilePanel === "layers"} onClick={() => { setMobilePanel(panelsHidden || mobilePanel !== "layers" ? "layers" : null); setPanelsHidden(false); }}>Thành phần</button>
          <button type="button" aria-pressed={!panelsHidden && mobilePanel === "inspector"} onClick={() => { setMobilePanel(panelsHidden || mobilePanel !== "inspector" ? "inspector" : null); setPanelsHidden(false); }}>Thuộc tính</button>
          {!panelsHidden && mobilePanel && <button type="button" onClick={() => setMobilePanel(null)}>Đóng</button>}
        </div>
        <div className="studio-v2-stagebar" data-studio-control>
          <button type="button" className={`studio-v2-panel-toggle studio-v2-stage-panel-toggle ${mobilePanel === "layers" && !panelsHidden ? "mobile-layers-open" : ""}`} aria-label={panelsHidden ? "Mở rộng hai bảng" : "Thu gọn hai bảng"} title={panelsHidden ? "Mở rộng hai bảng" : "Thu gọn hai bảng"} aria-expanded={!panelsHidden} aria-controls="studio-layers studio-inspector" onClick={() => setPanelsHidden(!panelsHidden)}>
            <BsIcon name={panelsHidden ? "layout-split" : "arrows-fullscreen"} className="h-4 w-4" />
          </button>
          <div className="studio-v2-breakpoints" role="group" aria-label="Chế độ màn hình">
            {([
              ["desktop", "Desktop", "display", `${snapshot.document.page.width}px`],
              ["tablet", "Tablet", "tablet", `${BREAKPOINT_WIDTHS.tablet}px`],
              ["mobile", "Mobile", "phone", `${BREAKPOINT_WIDTHS.mobile}px`],
            ] as const).map(([bp, label, icon, widthLabel]) => (
              <button
                key={bp}
                type="button"
                data-canvas-viewport-btn={bp}
                aria-pressed={activeBreakpoint === bp}
                className={activeBreakpoint === bp ? "is-active" : ""}
                onClick={() => setActiveBreakpoint(bp)}
              >
                <BsIcon name={icon} className="h-3.5 w-3.5" />
                <span>{label}</span>
                <small>{widthLabel}</small>
              </button>
            ))}
          </div>
          <div className="studio-v2-view-controls" role="group" aria-label="Điều khiển hiển thị canvas">
            <button type="button" onClick={() => changeZoom(zoom - 0.1)} disabled={zoom <= 0.01} aria-label="Thu nhỏ" title="Thu nhỏ">−</button>
            <label className="studio-v2-zoom-slider" title="Kéo để thay đổi tỷ lệ hoặc giữ Ctrl và lăn chuột trên canvas">
              <input type="range" min="1" max="400" step="1" value={Math.round(zoom * 100)} aria-label="Tỷ lệ thu phóng" onChange={(event) => changeZoom(Number(event.target.value) / 100)} />
              <output>{Math.round(zoom * 100)}%</output>
            </label>
            <button type="button" onClick={() => changeZoom(zoom + 0.1)} disabled={zoom >= 4} aria-label="Phóng to" title="Phóng to">+</button>
            <button type="button" onClick={fitCanvas}>Vừa khung</button>
          </div>
          <button
            type="button"
            data-animation-toggle
            aria-pressed={animationsEnabled}
            title="Bật hoặc tắt hiệu ứng fade khi xem trước"
            onClick={() => onAnimationsChange?.(!animationsEnabled)}
            className={`studio-v2-animation-toggle ${animationsEnabled ? "is-active" : ""}`}
          >
            <BsIcon name="stars" className="h-3.5 w-3.5" />
            <span>Fade</span>
          </button>
          <span className="studio-v2-stagebar-meta" data-body-height={surfaceMetrics.bodyHeight}>Body: {Math.round(surfaceMetrics.bodyHeight)}px</span>
        </div>
        <div
          ref={artboardRef}
          className="studio-v2-viewport"
          onWheelCapture={handleCanvasWheel}
          onPointerDownCapture={handlePointerDown}
          onPointerMoveCapture={handlePointerMove}
          onPointerUpCapture={handlePointerUp}
          onPointerCancelCapture={() => { controller.cancel(); setMarquee(null); }}
          onContextMenuCapture={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest("[data-studio-control]")) return;
            const canvasNode = target.closest<HTMLElement>("[data-canvas-id]");
            const nodeId = canvasNode?.dataset.canvasId;
            if (!nodeId || !snapshot.document.nodes[nodeId]) return;
            event.preventDefault();
            event.stopPropagation();
            store.select(nodeId);
            setContextMenu({ x: event.clientX, y: event.clientY, nodeId });
          }}
          onClickCapture={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest("[data-studio-control]")) return;
            if (target.closest("[data-canvas-id]")) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
        >
          <div className="studio-v2-scaled-frame" style={{ width: surfaceMetrics.viewportWidth * zoom, height: renderedHeight * zoom }}>
          <div className="studio-v2-scaled-content" style={{ transform: `scale(${zoom})` }}>
          <StudioPageRenderer
            document={snapshot.document}
            breakpoint={activeBreakpoint}
            mode="edit"
            theme={theme}
            className="studio-v2-artboard"
            surfaceRef={renderRootRef}
            onMetricsChange={handleMetricsChange}
            overlay={(
              <div className="studio-v2-selection-layer">
                {snapshot.selectedIds.map((id) => {
                  const rect = bounds[id];
                  if (!rect) return null;
                  return (
                    <div
                      key={id}
                      className={`studio-v2-selection-outline ${id === selectedId ? "is-primary" : ""}`}
                      style={{
                        left: rect.left,
                        top: rect.top,
                        width: rect.width,
                        height: rect.height,
                      }}
                    />
                  );
                })}
                {marquee && (
                  <div
                    className="studio-v2-marquee"
                    style={{
                      left: Math.min(marquee.startX, marquee.currentX),
                      top: Math.min(marquee.startY, marquee.currentY),
                      width: Math.abs(marquee.currentX - marquee.startX),
                      height: Math.abs(marquee.currentY - marquee.startY),
                    }}
                  />
                )}
                <div
                  className="studio-v2-body-extension-control"
                  style={{ top: bodyExtensionTop }}
                  data-studio-control
                >
                  <div className="studio-v2-body-extension-line" />
                  <button
                    type="button"
                    data-extend-body-btn="true"
                    onClick={extendBody}
                    aria-label="Mở rộng vùng nội dung"
                    title="Thêm chiều cao cho Body"
                  >
                    <BsIcon name="plus" className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="studio-v2-body-shrink"
                    data-shrink-body-btn="true"
                    onClick={shrinkBody}
                    aria-label="Thu gọn vùng nội dung"
                    title="Giảm chiều cao trang ở màn hình này"
                  >
                    <BsIcon name="dash" className="h-4 w-4" />
                  </button>
                </div>
                {selectedBounds && isFreeformSelection && (
                  <div
                    className="studio-v2-transform-toolbar"
                    style={{
                      left: selectedBounds.left,
                      top: Math.max(0, selectedBounds.top - 38),
                    }}
                    data-studio-control
                  >
                    <span> {Math.round(selectedBounds.width)} × {Math.round(selectedBounds.height)} </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedId && selectedResolvedFrame) {
                          updateSelectedFrameField("rotation", (selectedResolvedFrame.rotation + 15) % 360);
                        }
                      }}
                    >↻ 15°</button>
                  </div>
                )}
                {selectedBounds && isFreeformSelection && (
                  <>
                    <button
                      type="button"
                      aria-label="Rotate"
                      data-studio-control
                      onPointerDown={handleRotateStart}
                      className="studio-v2-rotate-handle"
                      style={{ left: selectedBounds.left + selectedBounds.width / 2 - 10, top: selectedBounds.top - 34 }}
                      title="Kéo để xoay · giữ Shift để xoay 15°"
                    >↻</button>
                    {(["nw", "n", "ne", "w", "e", "sw", "s", "se"] as const).map((handle) => (
                      <button
                        key={handle}
                        type="button"
                        aria-label={`Resize ${handle}`}
                        data-resize-handle={handle}
                        data-studio-control
                        onPointerDown={(event) => handleResizeStart(handle, event)}
                        style={handleStyle(handle, selectedBounds)}
                      />
                    ))}
                  </>
                )}
              </div>
            )}
          />
          </div>
          </div>
        </div>
        <div className="studio-v2-statusbar">
          <span>{snapshot.document.title}</span>
          <span>{snapshot.selectedIds.length} selected · {activeBreakpoint}</span>
          <span>Canvas Engine V2</span>
        </div>
        {layerPanelOpen && (
          <aside className="studio-v2-layer-drawer" data-studio-control>
            <div className="studio-v2-layer-drawer-header">
              <div>
                <strong><BsIcon name="layers" className="h-4 w-4" /> Lớp</strong>
                <small>Kéo thả để sắp xếp thứ tự</small>
              </div>
              <button type="button" aria-label="Đóng bảng lớp" onClick={() => setLayerPanelOpen(false)}>
                <BsIcon name="x-lg" className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="studio-v2-layer-drawer-list">
              {flattenNodes(snapshot.document).map(({ id, depth }) => {
                const node = snapshot.document.nodes[id];
                if (!node) return null;
                const active = snapshot.selectedIds.includes(id);
                return (
                  <div
                    key={id}
                    draggable={!node.locked}
                    className={`studio-v2-layer-drawer-row ${active ? "is-selected" : ""} ${draggedLayerId === id ? "is-dragging" : ""}`}
                    style={{ paddingLeft: 10 + depth * 14 }}
                    onClick={(event) => store.select(id, { additive: event.shiftKey || event.metaKey || event.ctrlKey })}
                    onDragStart={(event) => {
                      setDraggedLayerId(id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", id);
                    }}
                    onDragOver={(event) => {
                      if (draggedLayerId && draggedLayerId !== id) event.preventDefault();
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const sourceId = draggedLayerId ?? event.dataTransfer.getData("text/plain");
                      if (sourceId) moveLayerBefore(sourceId, id);
                      setDraggedLayerId(null);
                    }}
                    onDragEnd={() => setDraggedLayerId(null)}
                  >
                    <BsIcon name="grip-vertical" className="h-3.5 w-3.5 text-slate-500" />
                    <span>{node.name?.trim() || nodeLabel(node)}</span>
                    <small>{node.layout.mode === "freeform" ? `z ${node.layout.frame.zIndex}` : "flow"}</small>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
        {contextMenu && (
          <div
            className="studio-v2-context-menu"
            data-studio-control
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onPointerDownCapture={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="studio-v2-context-menu-title">{nodeLabel(snapshot.document.nodes[contextMenu.nodeId]!)}</div>
            <button type="button" onClick={() => arrangeNode(contextMenu.nodeId, "front")}><BsIcon name="arrow-bar-up" className="h-3.5 w-3.5" /> Lên trên cùng</button>
            <button type="button" onClick={() => arrangeNode(contextMenu.nodeId, "forward")}><BsIcon name="arrow-up" className="h-3.5 w-3.5" /> Lên một lớp</button>
            <button type="button" onClick={() => arrangeNode(contextMenu.nodeId, "backward")}><BsIcon name="arrow-down" className="h-3.5 w-3.5" /> Lùi một lớp</button>
            <button type="button" onClick={() => arrangeNode(contextMenu.nodeId, "back")}><BsIcon name="arrow-bar-down" className="h-3.5 w-3.5" /> Xuống dưới cùng</button>
            <div className="studio-v2-context-menu-divider" />
            <button type="button" onClick={() => { setLayerPanelOpen(true); setContextMenu(null); }}><BsIcon name="layers" className="h-3.5 w-3.5" /> Mở bảng lớp <kbd>Alt L</kbd></button>
          </div>
        )}
      </div>

      <aside id="studio-inspector" className={`studio-v2-inspector ${mobilePanel === "inspector" ? "is-mobile-open" : ""}`}>
        <div className="studio-v2-panel-header"><span>Thuộc tính</span><BsIcon name="sliders" className="h-4 w-4 text-slate-500" /></div>
        {selectedNode && isDesignNode(selectedNode) ? (
          <DesignModal
            embedded
            node={selectedNode}
            projectId={projectId}
            pages={pages}
            targets={targets}
            onClose={() => store.clearSelection()}
            onUpdateProps={updateDesignProps}
            onUpdateStyle={updateDesignStyle}
            onUpdateItem={updateDesignItem}
            onRemoveItem={removeDesignItem}
            onAddItem={addDesignItem}
          />
        ) : selectedNode ? (
          <div className="studio-v2-inspector-content">
            <label>
              Tên lớp
              <input
                value={selectedNode.name ?? ""}
                onChange={(event) => store.apply({ type: "node.update", nodeId: selectedNode.id, patch: { name: event.target.value } })}
                placeholder={nodeLabel(selectedNode)}
              />
            </label>
            <label>
              Loại
              <input value={selectedNode.type} readOnly />
            </label>
            {selectedNode.layout.mode === "freeform" ? (
              <>
                {(selectedNode.type === "Heading" || selectedNode.type === "TextBlock") && (
                  <div className="studio-v2-text-style" data-studio-control>
                    <div className="studio-v2-shape-style-title"><BsIcon name="type" className="h-3.5 w-3.5" /> Nội dung & kiểu chữ</div>
                    <label>
                      {selectedNode.type === "Heading" ? "Tiêu đề" : "Nội dung"}
                      {selectedNode.type === "Heading" ? (
                        <input
                          value={String(selectedNode.props.text ?? "")}
                          onChange={(event) => updateSelectedProps({ text: event.target.value })}
                        />
                      ) : (
                        <textarea
                          value={String(selectedNode.props.content ?? "")}
                          onChange={(event) => updateSelectedProps({ content: event.target.value })}
                          rows={4}
                        />
                      )}
                    </label>
                    {selectedNode.type === "Heading" && (
                      <label>
                        Thẻ tiêu đề
                        <select value={String(selectedNode.props.level ?? "h2")} onChange={(event) => updateSelectedProps({ level: event.target.value })}>
                          <option value="h1">H1 — Tiêu đề lớn</option>
                          <option value="h2">H2 — Tiêu đề mục</option>
                          <option value="h3">H3 — Tiêu đề nhỏ</option>
                        </select>
                      </label>
                    )}
                    <div className="studio-v2-text-style-grid">
                      <label>
                        Cỡ chữ (px)
                        <input
                          type="number"
                          step="any"
                          value={typeof selectedTextStyle.fontSize === "number" ? selectedTextStyle.fontSize : ""}
                          onChange={(event) => {
                            const value = event.target.value;
                            updateSelectedTextStyle({ fontSize: value === "" ? undefined : Number(value) });
                          }}
                        />
                      </label>
                      <label>
                        Màu chữ
                        <input type="color" value={colorInputValue(selectedTextStyle.textColor, "#0f172a")} onChange={(event) => updateSelectedTextStyle({ textColor: event.target.value })} />
                      </label>
                    </div>
                    <label>
                      Căn lề
                      <select value={String(selectedTextStyle.textAlign ?? selectedNode.props.align ?? "left")} onChange={(event) => updateSelectedTextStyle({ textAlign: event.target.value })}>
                        <option value="left">Trái</option>
                        <option value="center">Giữa</option>
                        <option value="right">Phải</option>
                      </select>
                    </label>
                  </div>
                )}
                {selectedNode.type === "ShapeBlock" && (() => {
                  const shapeStyle = responsiveVisualStyle(selectedNode.props, activeBreakpoint);
                  const updateShapeStyle = (patch: DesignProps) => store.apply({
                    type: "node.update",
                    nodeId: selectedNode.id,
                    patch: {
                      props: activeBreakpoint === "desktop"
                        ? { ...selectedNode.props, visualStyle: { ...shapeStyle, ...patch } }
                        : {
                            ...selectedNode.props,
                            responsiveStyle: {
                              ...asDesignProps(selectedNode.props.responsiveStyle),
                              [activeBreakpoint]: {
                                ...asDesignProps(asDesignProps(selectedNode.props.responsiveStyle)[activeBreakpoint]),
                                ...patch,
                              },
                            },
                          },
                    },
                  });
                  return (
                    <div className="studio-v2-shape-style" data-studio-control>
                      <div className="studio-v2-shape-style-title"><BsIcon name="palette" className="h-3.5 w-3.5" /> Màu sắc khối</div>
                      <div className="studio-v2-shape-style-grid">
                        <label>
                          Màu nền
                          <input
                            type="color"
                            value={colorInputValue(shapeStyle.backgroundColor, "#4f75ff")}
                            onChange={(event) => updateShapeStyle({ backgroundColor: event.target.value })}
                          />
                        </label>
                        <label>
                          Màu viền
                          <input
                            type="color"
                            value={colorInputValue(shapeStyle.borderColor, "#dbe3f0")}
                            onChange={(event) => updateShapeStyle({ borderColor: event.target.value })}
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        className="studio-v2-shape-transparent"
                        onClick={() => updateShapeStyle({ backgroundColor: "transparent" })}
                      >
                        <BsIcon name="dash-circle" className="h-3.5 w-3.5" /> Không nền
                      </button>
                    </div>
                  );
                })()}
                {selectedNode.type === "ImageBlock" && (
                  <div className="studio-v2-image-replace">
                    <label>
                      Ảnh
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingImage}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.currentTarget.value = "";
                          if (file) void uploadImage(file, selectedNode.id);
                        }}
                      />
                    </label>
                    <small>Kéo 4 góc để thay đổi kích thước tự do.</small>
                  </div>
                )}
                {activeBreakpoint !== "desktop" && (
                  <div className="studio-v2-responsive-note" data-studio-control>
                    <span>
                      Đang chỉnh riêng cho <strong>{activeBreakpoint === "tablet" ? "Tablet" : "Mobile"}</strong>
                    </span>
                    {selectedNode.responsive?.[activeBreakpoint] && (
                      <button
                        type="button"
                        onClick={() => store.apply({
                          type: "node.clear-responsive",
                          nodeId: selectedNode.id,
                          breakpoint: activeBreakpoint,
                        })}
                      >
                        Đặt lại tự động
                      </button>
                    )}
                  </div>
                )}
                {(["x", "y", "width", "height", "rotation"] as const).map((key) => (
                  <label key={key}>
                    {key}
                    <input
                      type="number"
                      aria-label={`Frame ${key}`}
                      value={selectedResolvedFrame ? Math.round(selectedResolvedFrame[key]) : 0}
                      onChange={(event) => updateSelectedFrameField(key, Number(event.target.value))}
                    />
                  </label>
                ))}
              </>
            ) : (
              <p className="studio-v2-muted">Flow element. Position is controlled by layout constraints.</p>
            )}
            <label className="studio-v2-toggle">
              <input
                type="checkbox"
                checked={selectedNode.visible}
                onChange={(event) => store.apply({ type: "node.update", nodeId: selectedNode.id, patch: { visible: event.target.checked } })}
              />
              Hiển thị
            </label>
            <label className="studio-v2-toggle">
              <input
                type="checkbox"
                checked={selectedNode.locked}
                onChange={(event) => store.apply({ type: "node.update", nodeId: selectedNode.id, patch: { locked: event.target.checked } })}
              />
              Khóa
            </label>
          </div>
        ) : (
          <p className="studio-v2-muted">Chọn một lớp trên Canvas để chỉnh sửa.</p>
        )}
      </aside>
    </div>
  );
}
