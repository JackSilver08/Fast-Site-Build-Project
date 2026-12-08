"use client";

import {
  createFreeformNode,
  createFlowNode,
  EditorStore,
  InteractionController,
  canvasDocumentToLegacyPuck,
  type ResizeHandle,
  type CanvasDocument,
  type NodeId,
  type LegacyPageData,
} from "@builder/canvas-engine";
import { PuckRender, puckConfig, FreeformParentProvider } from "@builder/registry/puck";
import type { Data } from "@puckeditor/core";
import { legacyPageToCanvasDocument } from "@/lib/studio-document-adapter";
import { BsIcon, type BsIconName } from "./bs-icons";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import "./studio-canvas.css";

interface Bounds {
  left: number;
  top: number;
  width: number;
  height: number;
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

function renderWithCanvasContext(data: Data): ReactNode {
  return (
    <FreeformParentProvider value={{ isFreeformParent: false, frameId: null }}>
      <PuckRender config={puckConfig} data={data} />
    </FreeformParentProvider>
  );
}

function nodeLabel(node: CanvasDocument["nodes"][string]): string {
  return node.name?.trim() || String(node.props.label ?? node.props.text ?? node.type);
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

export function StudioCanvasWorkspace({
  pageId,
  title,
  legacyData,
  onDocumentChange,
}: {
  pageId: string;
  title: string;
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
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const renderRootRef = useRef<HTMLDivElement | null>(null);
  const [bounds, setBounds] = useState<Record<NodeId, Bounds>>({});
  const [viewport] = useState({ zoom: 1, panX: 0, panY: 0 });
  const transientFrameRef = useRef<number | null>(null);
  const [renamingId, setRenamingId] = useState<NodeId | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const measureSelection = useCallback(() => {
    const artboard = artboardRef.current;
    const root = renderRootRef.current;
    if (!artboard || !root) return;
    const artboardRect = artboard.getBoundingClientRect();
    const next: Record<NodeId, Bounds> = {};
    for (const id of Object.keys(snapshot.document.nodes)) {
      const element = root.querySelector<HTMLElement>(`[data-canvas-id="${CSS.escape(id)}"]`);
      if (!element) continue;
      const rect = element.getBoundingClientRect();
      next[id] = {
        left: (rect.left - artboardRect.left) / viewport.zoom,
        top: (rect.top - artboardRect.top) / viewport.zoom,
        width: rect.width / viewport.zoom,
        height: rect.height / viewport.zoom,
      };
    }
    setBounds(next);
  }, [snapshot.document, viewport.zoom]);

  useEffect(() => {
    const root = renderRootRef.current;
    if (!root) return;
    const nodes = snapshot.document.nodes;
    root.querySelectorAll<HTMLElement>("[data-canvas-flow-root]").forEach((element) => {
      delete element.dataset.canvasFlowRoot;
      element.style.removeProperty("display");
      element.style.removeProperty("flex-direction");
      element.style.removeProperty("min-height");
    });
    // Remove previous Canvas annotations and styles so visibility/frame edits cannot linger.
    root.querySelectorAll<HTMLElement>("[data-canvas-id]").forEach((element) => {
      delete element.dataset.canvasId;
      delete element.dataset.canvasType;
      delete element.dataset.canvasLayout;
      delete element.dataset.canvasParentId;
      for (const property of ["position", "left", "top", "width", "height", "transform", "transform-origin", "z-index", "visibility", "margin-top"]) {
        element.style.removeProperty(property);
      }
    });
    for (const id of Object.keys(nodes)) {
      const node = nodes[id]!;
      const element = root.ownerDocument.getElementById(id);
      if (!element || !root.contains(element)) continue;
      element.dataset.canvasId = id;
      element.dataset.canvasType = node.type;
      element.dataset.canvasLayout = node.layout.mode;
      element.dataset.canvasParentId = node.parentId ?? "";
      if (node.layout.mode === "freeform") {
        const frame = node.layout.frame;
        Object.assign(element.style, {
          position: "absolute",
          left: `${frame.x}px`,
          top: `${frame.y}px`,
          width: `${frame.width}px`,
          height: `${frame.height}px`,
          transform: `rotate(${frame.rotation}deg)`,
          transformOrigin: "center center",
          zIndex: String(frame.zIndex),
        });
        const parent = node.parentId ? root.ownerDocument.getElementById(node.parentId) : null;
        if (parent && root.contains(parent)) {
          parent.style.position = "relative";
          parent.style.isolation = "isolate";
        }
      }
      element.style.visibility = node.visible ? "" : "hidden";
    }
    const rootElements = snapshot.document.rootIds
      .map((id) => root.ownerDocument.getElementById(id))
      .filter((element): element is HTMLElement => Boolean(element && root.contains(element)));
    const footerElement = rootElements.find((element) => element.dataset.canvasType === "Footer");
    const flowRoot = rootElements[0]?.parentElement;
    if (footerElement && flowRoot && rootElements.every((element) => element.parentElement === flowRoot)) {
      // Flow root fills the artboard; margin-top:auto pushes the Footer to
      // the actual page bottom while keeping it in normal document flow.
      flowRoot.dataset.canvasFlowRoot = "true";
      flowRoot.style.display = "flex";
      flowRoot.style.flexDirection = "column";
      flowRoot.style.minHeight = "100%";
      footerElement.style.marginTop = "auto";
    }
    const frame = requestAnimationFrame(measureSelection);
    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(measureSelection)
      : null;
    if (artboardRef.current) observer?.observe(artboardRef.current);
    root.querySelectorAll<HTMLElement>("[data-canvas-id]").forEach((element) => observer?.observe(element));
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [snapshot.document, measureSelection]);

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

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const nodeElement = target.closest<HTMLElement>("[data-canvas-id]");
    if (!nodeElement) {
      if (target.closest("[data-studio-control]")) return;
      store.clearSelection();
      return;
    }
    const id = nodeElement.dataset.canvasId;
    if (!id) return;
    event.preventDefault();
    event.stopPropagation();
    const additive = event.shiftKey || event.metaKey || event.ctrlKey;
    const node = snapshot.document.nodes[id];
    if (!node?.visible) return;
    if (node.layout.mode === "freeform" && !node.locked) {
      event.currentTarget.setPointerCapture(event.pointerId);
      controller.pointerDown(id, { x: event.clientX, y: event.clientY }, viewport, { additive });
    } else {
      store.select(id, { additive });
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!controller.isInteracting) return;
    controller.pointerMove({ x: event.clientX, y: event.clientY }, viewport);
    if (controller.isResizing) controller.resizeMove({ x: event.clientX, y: event.clientY }, viewport);
    if (controller.isRotating) controller.rotateMove({ x: event.clientX, y: event.clientY }, viewport, event.shiftKey);

    // Keep pointer feedback on the compositor path. The canonical store is
    // updated only on pointerup, so Puck and the layer tree do not rerender
    // once per pointer event.
    if (transientFrameRef.current === null) {
      transientFrameRef.current = requestAnimationFrame(() => {
        transientFrameRef.current = null;
        const id = controller.activeNodeId;
        const frame = controller.activeFrame;
        const root = renderRootRef.current;
        if (!id || !frame || !root) return;
        const element = root.querySelector<HTMLElement>(`[data-canvas-id="${CSS.escape(id)}"]`);
        if (!element) return;
        Object.assign(element.style, {
          left: `${frame.x}px`,
          top: `${frame.y}px`,
          width: `${frame.width}px`,
          height: `${frame.height}px`,
          transform: `rotate(${frame.rotation}deg)`,
        });
      });
    }
  };

  const handlePointerUp = () => {
    if (controller.isDragging) controller.pointerUp();
    if (controller.isResizing) controller.resizeUp();
    if (controller.isRotating) controller.rotateUp();
    if (transientFrameRef.current !== null) {
      cancelAnimationFrame(transientFrameRef.current);
      transientFrameRef.current = null;
    }
  };

  const handleResizeStart = (handle: ResizeHandle, event: ReactPointerEvent<HTMLElement>) => {
    if (!selectedId || !isFreeformSelection || selectedNode?.locked) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    controller.resizeStart(selectedId, handle, { x: event.clientX, y: event.clientY }, viewport);
  };

  const handleRotateStart = (event: ReactPointerEvent<HTMLElement>) => {
    if (!selectedId || !isFreeformSelection || selectedNode?.locked) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    controller.rotateStart(selectedId, { x: event.clientX, y: event.clientY }, viewport);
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
    store.apply({
      type: "node.insert",
      node: createFreeformNode({
        id,
        type: "ShapeBlock",
        name: labels[shapeType],
        props: {
          shapeType,
          visualStyle: { backgroundColor: "#4f75ff", borderRadius: shapeType === "pill" ? "999px" : "12px" },
        },
        frame: { x: 120, y: 120, width: shapeType === "line" ? 220 : 180, height: shapeType === "line" ? 8 : 120, rotation: 0, zIndex: Object.keys(snapshot.document.nodes).length + 1 },
      }),
    });
    store.select(id);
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

  const legacyRenderData = canvasDocumentToLegacyPuck(snapshot.document) as unknown as Data;
  const allNodes = flattenNodes(snapshot.document);

  return (
    <div className="studio-v2-workspace">
      <aside className="studio-v2-layers">
        <div className="studio-v2-panel-header">
          <span>Thành phần</span>
          <BsIcon name="layers" className="h-4 w-4 text-slate-500" />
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
                onClick={() => store.select(id)}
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
        <div
          ref={artboardRef}
          className="studio-v2-viewport"
          onPointerDownCapture={handlePointerDown}
          onPointerMoveCapture={handlePointerMove}
          onPointerUpCapture={handlePointerUp}
          onPointerCancelCapture={() => controller.cancel()}
          onClickCapture={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest("[data-canvas-id]")) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
        >
          <div
            ref={renderRootRef}
            className="studio-v2-artboard"
            style={{
              width: snapshot.document.page.width,
              minHeight: snapshot.document.page.height,
              background: snapshot.document.page.background,
            }}
          >
            {renderWithCanvasContext(legacyRenderData)}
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
                      if (selectedId && selectedNode?.layout.mode === "freeform") {
                        store.apply({ type: "node.rotate", nodeId: selectedId, rotation: (selectedNode.layout.frame.rotation + 15) % 360 });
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
                      data-studio-control
                      onPointerDown={(event) => handleResizeStart(handle, event)}
                      style={handleStyle(handle, selectedBounds)}
                    />
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
        <div className="studio-v2-statusbar">
          <span>{snapshot.document.title}</span>
          <span>{snapshot.selectedIds.length} selected</span>
          <span>Canvas Engine V2</span>
        </div>
      </div>

      <aside className="studio-v2-inspector">
        <div className="studio-v2-panel-header">Thuộc tính</div>
        {selectedNode ? (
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
                {(["x", "y", "width", "height", "rotation"] as const).map((key) => (
                  <label key={key}>
                    {key}
                    <input
                      type="number"
                      value={selectedNode.layout.mode === "freeform" ? selectedNode.layout.frame[key] : 0}
                      onChange={(event) => store.apply({
                        type: "node.resize",
                        nodeId: selectedNode.id,
                        frame: { [key]: Number(event.target.value) },
                      })}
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
