"use client";

import type { CanvasDocument } from "@builder/canvas-engine";
import { createCanvasRenderPlan } from "@builder/canvas-engine";
import { REGISTRY_COMPONENTS } from "@builder/registry/puck";
import type { ReactNode } from "react";

const registry = new Map<string, (props: Record<string, unknown>) => ReactNode>(
  REGISTRY_COMPONENTS.map((entry) => [
    entry.type,
    entry.puckConfig.render as (props: Record<string, unknown>) => ReactNode,
  ]),
);

function renderNode(document: CanvasDocument, id: string): ReactNode {
  const node = document.nodes[id];
  if (!node || !node.visible) return null;
  const render = registry.get(node.type);
  if (!render) {
    return (
      <div
        key={id}
        data-canvas-id={id}
        data-canvas-type={node.type}
        className="rounded border border-dashed border-amber-400 bg-amber-50 p-3 text-xs text-amber-800"
      >
        Chưa có renderer cho: {node.type}
      </div>
    );
  }

  const children = node.childIds.map((childId) => renderNode(document, childId));
  const props = { ...node.props, id: node.id };
  const element = render(props);

  // The renderer owns semantic markup. The canvas wrapper owns identity,
  // layout frame and pointer targeting, independent of Puck UI/iframe state.
  return (
    <div
      key={id}
      data-canvas-id={id}
      data-canvas-type={node.type}
      data-canvas-layout={node.layout.mode}
      className={node.layout.mode === "freeform" ? "studio-canvas-node studio-canvas-node--freeform" : "studio-canvas-node studio-canvas-node--flow"}
      style={node.layout.mode === "freeform" ? {
        position: "absolute",
        left: node.layout.frame.x,
        top: node.layout.frame.y,
        width: node.layout.frame.width,
        height: node.layout.frame.height,
        transform: `rotate(${node.layout.frame.rotation}deg)`,
        zIndex: node.layout.frame.zIndex,
      } : undefined}
    >
      <div className="studio-canvas-node__content">{element}</div>
      {children.length > 0 && (
        <div className="studio-canvas-node__children">{children}</div>
      )}
    </div>
  );
}

export function StudioCanvas({
  document,
  selectedIds,
  onSelect,
}: {
  document: CanvasDocument;
  selectedIds: string[];
  onSelect: (nodeId: string, additive: boolean) => void;
}) {
  const plan = createCanvasRenderPlan(document);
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
          onSelect(node.dataset.canvasId!, event.shiftKey || event.metaKey || event.ctrlKey);
        }}
      >
        {plan.children.map((node) => renderNode(document, node.id))}
        <div className="studio-selection-layer" aria-hidden="true">
          {selectedIds.map((id) => (
            <div key={id} className="studio-selection-outline" data-selection-for={id} />
          ))}
        </div>
      </div>
    </div>
  );
}
