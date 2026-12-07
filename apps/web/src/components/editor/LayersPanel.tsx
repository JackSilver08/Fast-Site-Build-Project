"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createUsePuck, useGetPuck } from "@puckeditor/core";
import {
  buildLayerTree,
  duplicateBlockInData,
  findLayerNode,
  groupSiblingsInData,
  removeBlockInData,
  reorderSiblingInData,
  ungroupBlockInData,
  updateLayerMetaInData,
  type CanonicalPuckData,
  type LayerNode,
} from "@builder/registry";
import { BsIcon } from "./bs-icons";
import { useCanvasOverlay } from "./CanvasOverlayState";

const usePuckSelect = createUsePuck();

function LayerTypeIcon({ type }: { type: string }) {
  if (type === "ImageBlock") return <BsIcon name="image" className="h-3.5 w-3.5 text-emerald-600" />;
  if (type === "Heading" || type === "TextBlock")
    return <BsIcon name="type" className="h-3.5 w-3.5 text-blue-600" />;
  if (type === "Button" || type === "NavLink")
    return <BsIcon name="hand-index" className="h-3.5 w-3.5 text-indigo-600" />;
  if (type === "FreeformFrame")
    return <BsIcon name="bounding-box" className="h-3.5 w-3.5 text-purple-600" />;
  if (type === "GroupBlock")
    return <BsIcon name="folder" className="h-3.5 w-3.5 text-amber-600" />;
  if (
    type === "Container" ||
    type === "FlexBox" ||
    type === "Columns" ||
    type === "GridLayout" ||
    type === "HeaderNavbar" ||
    type === "Footer"
  ) {
    return <BsIcon name="layout-split" className="h-3.5 w-3.5 text-slate-600" />;
  }
  return <BsIcon name="box" className="h-3.5 w-3.5 text-slate-500" />;
}

export function LayersPanel() {
  const puckData = usePuckSelect((s) => s.appState.data);
  const activeCanvasId = usePuckSelect((s) =>
    s.selectedItem?.props?.id ? String(s.selectedItem.props.id) : null
  );
  const getPuck = useGetPuck();
  const { selectedLayerIds, setSelectedLayerIds } = useCanvasOverlay();

  const [query, setQuery] = useState("");
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draggedNode, setDraggedNode] = useState<LayerNode | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const canonicalData = puckData as unknown as CanonicalPuckData;
  const tree = useMemo(() => buildLayerTree(canonicalData), [canonicalData]);
  const treeRef = useRef(tree);
  treeRef.current = tree;
  const selectedLayerIdsRef = useRef(selectedLayerIds);
  selectedLayerIdsRef.current = selectedLayerIds;

  // Keep panel expansion and multi-select synced ONLY when active canvas selection changes
  useEffect(() => {
    if (!activeCanvasId) return;
    const currIds = selectedLayerIdsRef.current;
    if (currIds.length !== 1 || currIds[0] !== activeCanvasId) {
      setSelectedLayerIds([activeCanvasId]);
    }

    const expandPath = (nodes: LayerNode[], targetId: string): string[] | null => {
      for (const n of nodes) {
        if (n.id === targetId) return [];
        if (n.children.length > 0) {
          const childChain = expandPath(n.children, targetId);
          if (childChain) return [n.id, ...childChain];
        }
      }
      return null;
    };
    const chain = expandPath(treeRef.current, activeCanvasId);
    if (chain && chain.length > 0) {
      setExpandedMap((prev) => {
        if (chain.every((pid) => prev[pid])) return prev;
        const next = { ...prev };
        for (const pid of chain) next[pid] = true;
        return next;
      });
    }
  }, [activeCanvasId, setSelectedLayerIds]);

  const activeNode = activeCanvasId ? findLayerNode(tree, activeCanvasId) : null;

  const commitData = (next: CanonicalPuckData, selectId?: string | null) => {
    const { appState, dispatch } = getPuck();
    dispatch({
      type: "setData",
      data: next as unknown as typeof appState.data,
    });
    if (selectId) {
      queueMicrotask(() => {
        const api = getPuck();
        const sel = api.getSelectorForId(selectId);
        if (sel) {
          api.dispatch({ type: "setUi", ui: { itemSelector: sel } });
        }
      });
    }
  };

  const handleSelectRow = (node: LayerNode, ev: React.MouseEvent) => {
    if (ev.ctrlKey || ev.metaKey) {
      const exists = selectedLayerIds.includes(node.id);
      const next = exists
        ? selectedLayerIds.filter((id) => id !== node.id)
        : [...selectedLayerIds, node.id];
      setSelectedLayerIds(next);
      return;
    }

    if (ev.shiftKey && activeCanvasId) {
      const parentList = (() => {
        if (!node.parentId) return tree;
        const p = findLayerNode(tree, node.parentId);
        return p?.children ?? [];
      })();
      const anchorIdx = parentList.findIndex((c) => c.id === activeCanvasId);
      const targetIdx = parentList.findIndex((c) => c.id === node.id);
      if (anchorIdx !== -1 && targetIdx !== -1) {
        const lo = Math.min(anchorIdx, targetIdx);
        const hi = Math.max(anchorIdx, targetIdx);
        setSelectedLayerIds(parentList.slice(lo, hi + 1).map((c) => c.id));
        return;
      }
    }

    setSelectedLayerIds([node.id]);
    getPuck().dispatch({
      type: "setUi",
      ui: {
        itemSelector: { index: node.index, zone: node.zoneCompound },
      },
    });
  };

  const canGroup = useMemo(() => {
    if (selectedLayerIds.length < 2) return false;
    const nodes = selectedLayerIds
      .map((id) => findLayerNode(tree, id))
      .filter((n): n is LayerNode => Boolean(n));
    if (nodes.length < 2) return false;
    const firstZone = nodes[0]!.zoneCompound;
    return nodes.every((n) => n.zoneCompound === firstZone);
  }, [selectedLayerIds, tree]);

  const handleGroupSelected = () => {
    if (!canGroup) return;
    const { data: next, groupId } = groupSiblingsInData(
      canonicalData,
      selectedLayerIds
    );
    if (!groupId) return;
    setSelectedLayerIds([groupId]);
    setExpandedMap((prev) => ({ ...prev, [groupId]: true }));
    commitData(next, groupId);
  };

  const handleUngroupActive = () => {
    if (!activeNode || activeNode.type !== "GroupBlock") return;
    const { data: next, childIds } = ungroupBlockInData(
      canonicalData,
      activeNode.id
    );
    setSelectedLayerIds(childIds);
    commitData(next, childIds[0] ?? null);
  };

  const handleMoveZ = (
    node: LayerNode,
    direction: "front" | "forward" | "backward" | "back"
  ) => {
    let toIndex = node.index;
    if (node.isFreeformChild) {
      if (direction === "front") toIndex = node.siblingCount - 1;
      else if (direction === "forward") toIndex = Math.min(node.siblingCount - 1, node.index + 1);
      else if (direction === "backward") toIndex = Math.max(0, node.index - 1);
      else toIndex = 0;
    } else {
      if (direction === "front") toIndex = 0;
      else if (direction === "forward") toIndex = Math.max(0, node.index - 1);
      else if (direction === "backward") toIndex = Math.min(node.siblingCount - 1, node.index + 1);
      else toIndex = node.siblingCount - 1;
    }
    if (toIndex === node.index) return;
    const next = reorderSiblingInData(canonicalData, {
      zoneCompound: node.zoneCompound,
      fromIndex: node.index,
      toIndex,
    });
    commitData(next, node.id);
  };

  const commitRename = (nodeId: string) => {
    const trimmed = draftName.trim();
    setRenamingId(null);
    if (!trimmed) return;
    const next = updateLayerMetaInData(canonicalData, nodeId, { name: trimmed });
    commitData(next);
  };

  const normalizedQuery = query.trim().toLowerCase();

  const matchesFilter = (node: LayerNode): boolean => {
    if (!normalizedQuery) return true;
    if (node.name.toLowerCase().includes(normalizedQuery)) return true;
    return node.children.some(matchesFilter);
  };

  const renderNodes = (nodes: LayerNode[], freeformDisplayOrder: boolean) => {
    // In freeform frames, top-painted layer (highest index) displays at top like Figma
    const ordered = freeformDisplayOrder ? [...nodes].reverse() : nodes;

    return ordered.filter(matchesFilter).map((node) => {
      const isActive = activeCanvasId === node.id;
      const isMultiSelected = selectedLayerIds.includes(node.id);
      const isExpanded =
        expandedMap[node.id] ?? (node.depth < 1 || Boolean(normalizedQuery));
      const hasChildren = node.children.length > 0;
      const isDropHere = dropTargetId === node.id;

      return (
        <div key={node.id}>
          <div
            draggable
            onDragStart={(e) => {
              setDraggedNode(node);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragEnd={() => {
              setDraggedNode(null);
              setDropTargetId(null);
            }}
            onDragOver={(e) => {
              if (!draggedNode || draggedNode.zoneCompound !== node.zoneCompound) {
                return;
              }
              e.preventDefault();
              setDropTargetId(node.id);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDropTargetId(null);
              if (
                !draggedNode ||
                draggedNode.id === node.id ||
                draggedNode.zoneCompound !== node.zoneCompound
              ) {
                return;
              }
              const next = reorderSiblingInData(canonicalData, {
                zoneCompound: node.zoneCompound,
                fromIndex: draggedNode.index,
                toIndex: node.index,
              });
              commitData(next, draggedNode.id);
              setDraggedNode(null);
            }}
            onClick={(e) => handleSelectRow(node, e)}
            style={{ paddingLeft: `${8 + node.depth * 14}px` }}
            className={`group flex items-center gap-1 rounded-lg py-1 pr-1.5 text-[11px] transition select-none ${
              isDropHere ? "ring-2 ring-blue-500" : ""
            } ${
              isActive
                ? "bg-blue-50 font-semibold text-blue-800"
                : isMultiSelected
                  ? "bg-indigo-50/70 text-indigo-800"
                  : "text-slate-700 hover:bg-slate-100"
            } ${node.hidden ? "opacity-45" : ""}`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (hasChildren) {
                  setExpandedMap((prev) => ({
                    ...prev,
                    [node.id]: !isExpanded,
                  }));
                }
              }}
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded text-slate-400 hover:text-slate-700 ${
                hasChildren ? "visible" : "invisible"
              }`}
            >
              <BsIcon
                name={isExpanded ? "chevron-down" : "chevron-right"}
                className="h-3 w-3"
              />
            </button>

            <span className="shrink-0">
              {node.type === "GroupBlock" && isExpanded ? (
                <BsIcon name="folder2-open" className="h-3.5 w-3.5 text-amber-600" />
              ) : (
                <LayerTypeIcon type={node.type} />
              )}
            </span>

            {renamingId === node.id ? (
              <input
                type="text"
                autoFocus
                value={draftName}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={() => commitRename(node.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitRename(node.id);
                  } else if (e.key === "Escape") {
                    setRenamingId(null);
                  }
                }}
                className="min-w-0 flex-1 rounded border border-blue-400 bg-white px-1 py-0.5 text-[11px] font-medium text-slate-900 focus:outline-none"
              />
            ) : (
              <span
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setRenamingId(node.id);
                  setDraftName(node.name);
                }}
                title="Nhấp để chọn • Nhấp đúp để đổi tên lớp • Kéo thả đổi thứ tự cùng cha"
                className="min-w-0 flex-1 truncate cursor-pointer"
              >
                {node.name}
              </span>
            )}

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                title="Đổi tên lớp"
                onClick={(e) => {
                  e.stopPropagation();
                  setRenamingId(node.id);
                  setDraftName(node.name);
                }}
                className="hidden rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 group-hover:inline-flex"
              >
                <BsIcon name="pencil" className="h-3 w-3" />
              </button>

              <button
                type="button"
                title={node.hidden ? "Hiện lớp" : "Ẩn lớp"}
                onClick={(e) => {
                  e.stopPropagation();
                  const next = updateLayerMetaInData(canonicalData, node.id, {
                    hidden: !node.hidden,
                  });
                  commitData(next);
                }}
                className={`rounded p-0.5 ${
                  node.hidden
                    ? "text-slate-500 hover:bg-slate-200"
                    : "text-slate-400 opacity-0 hover:bg-slate-200 hover:text-slate-700 group-hover:opacity-100"
                }`}
              >
                <BsIcon name={node.hidden ? "eye-slash" : "eye"} className="h-3 w-3" />
              </button>

              <button
                type="button"
                title={node.locked ? "Mở khóa lớp" : "Khóa lớp"}
                onClick={(e) => {
                  e.stopPropagation();
                  const next = updateLayerMetaInData(canonicalData, node.id, {
                    locked: !node.locked,
                  });
                  commitData(next);
                }}
                className={`rounded p-0.5 ${
                  node.locked
                    ? "text-amber-600 hover:bg-amber-100"
                    : "text-slate-400 opacity-0 hover:bg-slate-200 hover:text-slate-700 group-hover:opacity-100"
                }`}
              >
                <BsIcon name={node.locked ? "lock" : "unlock"} className="h-3 w-3" />
              </button>
            </div>
          </div>

          {hasChildren && isExpanded && (
            <div className="border-l border-slate-200/80 ml-3">
              {renderNodes(
                node.children,
                node.type === "FreeformFrame" || node.type === "GroupBlock"
              )}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="flex h-full flex-col text-xs">
      <div className="space-y-2 border-b border-slate-200 p-3">
        <div className="flex items-center justify-between">
          <h4 className="font-bold uppercase tracking-wider text-slate-700">
            Quản lý Lớp (Layers)
          </h4>
          <span className="text-[10px] text-slate-400">
            Ctrl+Nhấp để nhóm
          </span>
        </div>

        <div className="relative">
          <BsIcon name="search" className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm lớp theo tên..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-2.5 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Layer Actions Row */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            disabled={!canGroup}
            onClick={handleGroupSelected}
            title="Nhóm các lớp đang chọn (Ctrl + nhấp chọn >= 2 lớp cùng cấp)"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <BsIcon name="folder" className="h-3 w-3 text-amber-600" />
            Nhóm ({selectedLayerIds.length})
          </button>

          {activeNode?.type === "GroupBlock" && (
            <button
              type="button"
              onClick={handleUngroupActive}
              title="Tách nhóm (Ungroup)"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              <BsIcon name="layers" className="h-3 w-3 text-blue-600" />
              Bỏ nhóm
            </button>
          )}

          {activeNode && (
            <>
              <button
                type="button"
                title={activeNode.isFreeformChild ? "Đưa lên trên cùng" : "Lên đầu"}
                onClick={() => handleMoveZ(activeNode, "front")}
                className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50"
              >
                <BsIcon name="arrow-bar-up" className="h-3 w-3" />
              </button>
              <button
                type="button"
                title={activeNode.isFreeformChild ? "Đưa lên 1 lớp" : "Lên trên"}
                onClick={() => handleMoveZ(activeNode, "forward")}
                className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50"
              >
                <BsIcon name="arrow-up" className="h-3 w-3" />
              </button>
              <button
                type="button"
                title={activeNode.isFreeformChild ? "Đưa xuống 1 lớp" : "Xuống dưới"}
                onClick={() => handleMoveZ(activeNode, "backward")}
                className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50"
              >
                <BsIcon name="arrow-down" className="h-3 w-3" />
              </button>
              <button
                type="button"
                title={activeNode.isFreeformChild ? "Đưa xuống dưới cùng" : "Xuống cuối"}
                onClick={() => handleMoveZ(activeNode, "back")}
                className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50"
              >
                <BsIcon name="arrow-bar-down" className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Nhân đôi lớp"
                onClick={() => {
                  const { data: next, newId } = duplicateBlockInData(
                    canonicalData,
                    activeNode.id
                  );
                  commitData(next, newId);
                }}
                className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50"
              >
                <BsIcon name="copy" className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Xóa lớp"
                onClick={() => {
                  const next = removeBlockInData(canonicalData, activeNode.id);
                  setSelectedLayerIds([]);
                  commitData(next);
                }}
                className="rounded border border-rose-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
              >
                <BsIcon name="trash" className="h-3 w-3" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
        {tree.length === 0 ? (
          <div className="px-3 py-8 text-center text-[11px] text-slate-400">
            Trang chưa có lớp nào. Hãy kéo thành phần từ thanh bên trái vào Canvas.
          </div>
        ) : (
          renderNodes(tree, false)
        )}
      </div>
    </div>
  );
}
