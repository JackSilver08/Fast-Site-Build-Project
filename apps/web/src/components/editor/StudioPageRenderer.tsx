"use client";

import {
  computeResolvedBodyLayout,
  type Breakpoint,
  type CanvasDocument,
  type FreeformFrame,
  type NodeId,
} from "@builder/canvas-engine";
import {
  FreeformParentProvider,
  PuckRender,
  puckConfig,
  type PreviewRuntimeHandlers,
  type ThemeTokens,
} from "@builder/registry/puck";
import type { Data } from "@puckeditor/core";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";

export interface StudioPageMetrics {
  viewportWidth: number;
  headerHeight: number;
  footerHeight: number;
  configuredBodyHeight: number;
  bodyHeight: number;
  bodyMinTop: number;
  frames: Record<NodeId, FreeformFrame>;
}

interface StudioPageRendererProps {
  document: CanvasDocument;
  breakpoint: Breakpoint;
  mode: "edit" | "preview";
  theme?: Partial<ThemeTokens>;
  previewHandlers?: PreviewRuntimeHandlers;
  className?: string;
  surfaceRef?: Ref<HTMLDivElement>;
  onMetricsChange?: (metrics: StudioPageMetrics) => void;
  overlay?: ReactNode;
}

type PuckItem = { type: string; props: Record<string, unknown> };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function resolveResponsiveProps(props: Record<string, unknown>, breakpoint: Breakpoint): Record<string, unknown> {
  const baseStyle = asRecord(props.visualStyle);
  if (breakpoint === "desktop") return props;
  const responsiveStyle = asRecord(props.responsiveStyle);
  const override = asRecord(responsiveStyle[breakpoint]);
  return Object.keys(override).length > 0
    ? { ...props, visualStyle: { ...baseStyle, ...override } }
    : props;
}

function buildRegionData(
  document: CanvasDocument,
  rootIds: NodeId[],
  frames: Record<NodeId, FreeformFrame>,
  headerHeight: number,
  mode: "edit" | "preview",
  breakpoint: Breakpoint,
): Data {
  const buildNode = (id: NodeId, isRootBody: boolean): PuckItem | null => {
    const node = document.nodes[id];
    if (!node) return null;
    const props = resolveResponsiveProps(structuredClone(node.props), breakpoint);
    props.id = props.id ?? node.id;

    if (node.layout.mode === "freeform") {
      const resolved = frames[node.id] ?? node.layout.frame;
      const existingFrame =
        props.frame && typeof props.frame === "object" && !Array.isArray(props.frame)
          ? (props.frame as Record<string, unknown>)
          : {};
      props.frame = {
        ...existingFrame,
        x: resolved.x,
        // Root body nodes render inside [data-studio-region="body"] directly below Header.
        y: isRootBody ? resolved.y - headerHeight : resolved.y,
        w: resolved.width,
        h: resolved.height,
        rotate: resolved.rotation,
        zIndex: resolved.zIndex,
      };
    }

    const existingLayer =
      props.layer && typeof props.layer === "object" && !Array.isArray(props.layer)
        ? { ...(props.layer as Record<string, unknown>) }
        : {};
    if (mode === "preview") {
      if (!node.visible) existingLayer.hidden = true;
      else delete existingLayer.hidden;
    } else {
      delete existingLayer.hidden;
    }
    if (Object.keys(existingLayer).length > 0) props.layer = existingLayer;
    else delete props.layer;

    const childrenBySlot = new Map<string, PuckItem[]>();
    for (const childId of node.childIds) {
      const child = document.nodes[childId];
      if (!child) continue;
      const built = buildNode(childId, false);
      if (!built) continue;
      const slot = child.slotName ?? "items";
      const list = childrenBySlot.get(slot) ?? [];
      list.push(built);
      childrenBySlot.set(slot, list);
    }
    for (const [slot, children] of childrenBySlot) {
      props[slot] = children;
    }

    return { type: node.type, props };
  };

  const content = rootIds
    .map((id) => {
      const node = document.nodes[id];
      const isRootBody = Boolean(node && node.type !== "HeaderNavbar" && node.type !== "Footer");
      return buildNode(id, isRootBody);
    })
    .filter((item): item is PuckItem => Boolean(item));

  return {
    content,
    root: { props: { title: document.title } },
  } as unknown as Data;
}

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function StudioPageRenderer({
  document,
  breakpoint,
  mode,
  theme,
  previewHandlers,
  className,
  surfaceRef,
  onMetricsChange,
  overlay,
}: StudioPageRendererProps) {
  const internalSurfaceRef = useRef<HTMLDivElement | null>(null);
  const headerRegionRef = useRef<HTMLDivElement | null>(null);
  const footerRegionRef = useRef<HTMLDivElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);

  const assignSurfaceRef = (element: HTMLDivElement | null) => {
    internalSurfaceRef.current = element;
    if (typeof surfaceRef === "function") surfaceRef(element);
    else if (surfaceRef && "current" in surfaceRef) {
      (surfaceRef as { current: HTMLDivElement | null }).current = element;
    }
  };

  const { headerRootIds, bodyRootIds, footerRootIds } = useMemo(() => {
    const header: NodeId[] = [];
    const body: NodeId[] = [];
    const footer: NodeId[] = [];
    for (const id of document.rootIds) {
      const node = document.nodes[id];
      if (!node) continue;
      if (node.type === "HeaderNavbar") header.push(id);
      else if (node.type === "Footer") footer.push(id);
      else body.push(id);
    }
    return { headerRootIds: header, bodyRootIds: body, footerRootIds: footer };
  }, [document]);

  // Measure Header and Footer natural heights cleanly without ever feeding Body height back in.
  useIsomorphicLayoutEffect(() => {
    const measureRegions = () => {
      const nextHeader = headerRootIds.length > 0
        ? headerRegionRef.current?.offsetHeight ?? 0
        : 0;
      const nextFooter = footerRootIds.length > 0
        ? footerRegionRef.current?.offsetHeight ?? 0
        : 0;
      setHeaderHeight((prev) => (Math.abs(prev - nextHeader) >= 1 ? nextHeader : prev));
      setFooterHeight((prev) => (Math.abs(prev - nextFooter) >= 1 ? nextFooter : prev));
    };

    measureRegions();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measureRegions);
    if (headerRegionRef.current) observer.observe(headerRegionRef.current);
    if (footerRegionRef.current) observer.observe(footerRegionRef.current);
    return () => observer.disconnect();
  }, [breakpoint, headerRootIds, footerRootIds, document]);

  const resolvedLayout = useMemo(
    () =>
      computeResolvedBodyLayout({
        document,
        breakpoint,
        headerHeight,
        footerHeight,
      }),
    [document, breakpoint, headerHeight, footerHeight],
  );

  const headerData = useMemo(
    () => buildRegionData(document, headerRootIds, resolvedLayout.frames, headerHeight, mode, breakpoint),
    [document, headerRootIds, resolvedLayout.frames, headerHeight, mode, breakpoint],
  );
  const bodyData = useMemo(
    () => buildRegionData(document, bodyRootIds, resolvedLayout.frames, headerHeight, mode, breakpoint),
    [document, bodyRootIds, resolvedLayout.frames, headerHeight, mode, breakpoint],
  );
  const footerData = useMemo(
    () => buildRegionData(document, footerRootIds, resolvedLayout.frames, headerHeight, mode, breakpoint),
    [document, footerRootIds, resolvedLayout.frames, headerHeight, mode, breakpoint],
  );

  const onMetricsChangeRef = useRef(onMetricsChange);
  onMetricsChangeRef.current = onMetricsChange;

  useEffect(() => {
    onMetricsChangeRef.current?.({
      viewportWidth: resolvedLayout.viewportWidth,
      headerHeight,
      footerHeight,
      configuredBodyHeight: resolvedLayout.configuredBodyHeight,
      bodyHeight: resolvedLayout.bodyHeight,
      bodyMinTop: resolvedLayout.bodyMinTop,
      frames: resolvedLayout.frames,
    });
  }, [resolvedLayout, headerHeight, footerHeight]);

  // In edit mode, tag rendered elements with data-canvas-* for hit-testing & selection overlays.
  useIsomorphicLayoutEffect(() => {
    if (mode !== "edit") return;
    const root = internalSurfaceRef.current;
    if (!root) return;
    root.querySelectorAll<HTMLElement>("[data-canvas-id]").forEach((element) => {
      delete element.dataset.canvasId;
      delete element.dataset.canvasType;
      delete element.dataset.canvasLayout;
      delete element.dataset.canvasParentId;
      element.style.removeProperty("visibility");
    });
    for (const [id, node] of Object.entries(document.nodes)) {
      const element = root.ownerDocument.getElementById(id);
      if (!element || !root.contains(element)) continue;
      element.dataset.canvasId = id;
      element.dataset.canvasType = node.type;
      element.dataset.canvasLayout = node.layout.mode;
      element.dataset.canvasParentId = node.parentId ?? "";
      element.style.visibility = node.visible ? "" : "hidden";
      if (node.layout.mode === "freeform" && node.parentId) {
        const parent = root.ownerDocument.getElementById(node.parentId);
        if (parent && root.contains(parent)) {
          parent.style.position = "relative";
          parent.style.isolation = "isolate";
        }
      }
    }
  }, [document, mode, resolvedLayout, headerHeight, footerHeight]);

  const metadata = useMemo(
    () => (previewHandlers ? { previewHandlers } : undefined),
    [previewHandlers],
  );

  const surfaceStyle: CSSProperties = {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    width: `${resolvedLayout.viewportWidth}px`,
    minHeight: `${resolvedLayout.bodyHeight + headerHeight + footerHeight}px`,
    backgroundColor: theme?.backgroundColor ?? document.page.background,
    ...(theme?.textColor ? { color: theme.textColor } : {}),
    ...(theme?.fontFamily
      ? { fontFamily: `${JSON.stringify(theme.fontFamily)}, system-ui, sans-serif` }
      : {}),
    isolation: "isolate",
  };

  return (
    <div
      ref={assignSurfaceRef}
      data-studio-page-surface
      data-preview-page-root={mode === "preview" ? "true" : undefined}
      data-studio-animations={mode === "preview" && theme?.animationsEnabled ? "fade" : undefined}
      data-breakpoint={breakpoint}
      data-render-mode={mode}
      style={surfaceStyle}
      className={className}
    >
      {mode === "preview" && theme?.animationsEnabled && (
        <style>{`@keyframes studio-fade-in { from { opacity: 0; } to { opacity: 1; } } [data-studio-page-surface][data-studio-animations="fade"] [data-studio-region] > * { animation: studio-fade-in 520ms cubic-bezier(.22,1,.36,1) both; } @media (prefers-reduced-motion: reduce) { [data-studio-page-surface][data-studio-animations="fade"] [data-studio-region] > * { animation: none; } }`}</style>
      )}
      <FreeformParentProvider value={{ isFreeformParent: false, frameId: null }}>
        {headerRootIds.length > 0 && (
          <div
            ref={headerRegionRef}
            data-studio-region="header"
            style={{ position: "relative", zIndex: 40, flexShrink: 0, width: "100%" }}
          >
            <PuckRender config={puckConfig} data={headerData} metadata={metadata} />
          </div>
        )}
        <div
          data-studio-region="body"
          style={{
            position: "relative",
            zIndex: 10,
            flexShrink: 0,
            width: "100%",
            minHeight: `${resolvedLayout.bodyHeight}px`,
            isolation: "isolate",
          }}
        >
          <PuckRender config={puckConfig} data={bodyData} metadata={metadata} />
        </div>
        {footerRootIds.length > 0 && (
          <div
            ref={footerRegionRef}
            data-studio-region="footer"
            style={{ position: "relative", zIndex: 20, flexShrink: 0, width: "100%" }}
          >
            <PuckRender config={puckConfig} data={footerData} metadata={metadata} />
          </div>
        )}
      </FreeformParentProvider>
      {overlay}
    </div>
  );
}
