"use client";

import type { CanvasDocument, CanvasNode, NodeId } from "@builder/canvas-engine";
import { createCanvasRenderPlan } from "@builder/canvas-engine";
import { REGISTRY_COMPONENTS } from "@builder/registry/puck";
import type { ReactNode } from "react";

export interface StudioCanvasRenderers {
  renderNode: (node: CanvasNode, children: ReactNode[]) => ReactNode;
}

const registry = new Map<string, StudioCanvasRenderers["renderNode"]>(
  REGISTRY_COMPONENTS.map((entry) => [
    entry.type,
    (node, children) => {
      const render = entry.puckConfig.render as (props: Record<string, unknown>) => ReactNode;
      // Renderers receive canonical props and their already-rendered slot children.
      // No Puck app state, item selector, overlay portal, or iframe is used here.
      return render({
        ...node.props,
        id: node.id,
        ...Object.fromEntries(children.length ? [["children", children]] : []),
        puck: {
          isEditing: true,
          renderDropZone: false,
          dragRef: () => {},
          metadata: {},
        },
      });
    },
  ]),
);

function renderNodeTree(
  document: CanvasDocument,
  id: NodeId,
  renderers: StudioCanvasRenderers,
): ReactNode {
  const node = document.nodes[id];
  if (!node || !node.visible) return null;
  const children = node.childIds.map((childId) => renderNodeTree(document, childId, renderers));
  const content = renderers.renderNode(node, children);
  const freeform = node.layout.mode === "freeform";
  const frame = freeform ? node.layout.frame : null;
  return (
    <div
      key={node.id}
      data-canvas-id={node.id}
      data-canvas-type={node.type}
      data-canvas-layout={node.layout.mode}
      className={freeform ? "studio-canvas-node studio-canvas-node--freeform" : "studio-canvas-node studio-canvas-node--flow"}
      style={frame ? {
        position: "absolute",
        left: frame.x,
        top: frame.y,
        width: frame.width,
        height: frame.height,
        transform: `rotate(${frame.rotation}deg)`,
        zIndex: frame.zIndex,
      } : undefined}
    >
      <div className="studio-canvas-node__content">{content}</div>
    </div>
  );
}

export function StudioCanvas({
  document,
  selectedIds,
  onSelect,
  renderers,
}: {
  document: CanvasDocument;
  selectedIds: NodeId[];
  onSelect: (nodeId: NodeId, additive: boolean) => void;
  renderers?: StudioCanvasRenderers;
}) {
  const plan = createCanvasRenderPlan(document);
  const renderer = renderers ?? {
    renderNode: (node, children) => (
      <div data-canvas-render-placeholder={node.type}>
        <div className="studio-render-placeholder__title">{node.name ?? node.type}</div>
        <pre>{JSON.stringify(node.props, null, 2)}</pre>
        {children}
      </div>
    ),
  };
  return (
    <div className="studio-canvas-root">
      <div
        className="studio-artboard"
        data-studio-artboard
        style={{
          width: plan.page.width,
          minHeight: plan.page.height,
          background: plan.page.background,
        }}
        onPointerDown={(event) => {
          const target = event.target as HTMLElement;
          const node = target.closest<HTMLElement>("[data-canvas-id]");
          if (!node) return;
          event.stopPropagation();
          const nodeId = node.dataset.canvasId;
          if (nodeId) onSelect(nodeId, event.shiftKey || event.metaKey || event.ctrlKey);
        }}
      >
        {plan.children.map((node) => renderNodeTree(document, node.id, renderer))}
        <div className="studio-selection-layer" aria-hidden="true">
          {selectedIds.map((id) => (
            <div key={id} className="studio-selection-outline" data-selection-for={id} />
          ))}
        </div>
      </div>
    </div>
  );
}
