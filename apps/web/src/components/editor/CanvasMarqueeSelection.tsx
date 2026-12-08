"use client";

import { useEffect, useRef, useState } from "react";
import { useGetPuck } from "@puckeditor/core";
import { useCanvasOverlay } from "./CanvasOverlayState";

interface MarqueeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function makeRect(startX: number, startY: number, endX: number, endY: number): MarqueeRect {
  return {
    left: Math.min(startX, endX),
    top: Math.min(startY, endY),
    width: Math.abs(endX - startX),
    height: Math.abs(endY - startY),
  };
}

function intersects(a: MarqueeRect, b: DOMRect): boolean {
  return a.left <= b.right && a.left + a.width >= b.left &&
    a.top <= b.bottom && a.top + a.height >= b.top;
}

/**
 * Canvas-only marquee selection. It listens on the iframe document so the
 * normal component drag handlers remain untouched when a component is hit.
 */
export function CanvasMarqueeSelection() {
  const getPuck = useGetPuck();
  const { setSelectedLayerIds } = useCanvasOverlay();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<{
    doc: Document;
    startX: number;
    startY: number;
    pointerId: number;
    hostRect: DOMRect;
  } | null>(null);
  const [marquee, setMarquee] = useState<MarqueeRect | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const doc = host?.ownerDocument;
    const root = doc?.getElementById("frame-root");
    if (!host || !doc || !root) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (event.button !== 0 || target?.closest?.("[data-puck-component]")) return;
      if (target?.closest("[data-puck-overlay-portal]")) return;
      const rootRect = root.getBoundingClientRect();
      stateRef.current = {
        doc,
        startX: event.clientX - rootRect.left,
        startY: event.clientY - rootRect.top,
        pointerId: event.pointerId,
        hostRect: host.getBoundingClientRect(),
      };
      setMarquee({ left: event.clientX - rootRect.left, top: event.clientY - rootRect.top, width: 0, height: 0 });
      doc.documentElement.setPointerCapture?.(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
    };

    const onPointerMove = (event: PointerEvent) => {
      const state = stateRef.current;
      if (!state || event.pointerId !== state.pointerId) return;
      const rootRect = root.getBoundingClientRect();
      setMarquee(makeRect(
        state.startX,
        state.startY,
        event.clientX - rootRect.left,
        event.clientY - rootRect.top,
      ));
      event.preventDefault();
    };

    const finish = (event: PointerEvent, cancelled = false) => {
      const state = stateRef.current;
      if (!state || event.pointerId !== state.pointerId) return;
      const rootRect = root.getBoundingClientRect();
      const finalRect = makeRect(
        state.startX,
        state.startY,
        event.clientX - rootRect.left,
        event.clientY - rootRect.top,
      );
      stateRef.current = null;
      setMarquee(null);
      try { doc.documentElement.releasePointerCapture?.(event.pointerId); } catch { /* already released */ }
      if (cancelled || finalRect.width < 4 || finalRect.height < 4) return;

      const ids = [...doc.querySelectorAll<HTMLElement>("[data-puck-component][id]")]
        .filter((element) => intersects(finalRect, element.getBoundingClientRect()))
        .map((element) => element.id)
        .filter((id, index, all) => all.indexOf(id) === index);
      setSelectedLayerIds(ids);
      const primary = ids[ids.length - 1];
      if (primary) {
        const selector = getPuck().getSelectorForId(primary);
        if (selector) {
          getPuck().dispatch({
            type: "setUi",
            ui: { itemSelector: { index: selector.index, zone: selector.zone } },
          });
        }
      }
    };

    const onPointerUp = (event: PointerEvent) => finish(event);
    const onPointerCancel = (event: PointerEvent) => finish(event, true);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !stateRef.current) return;
      const state = stateRef.current;
      finish(new PointerEvent("pointercancel", { pointerId: state.pointerId }), true);
    };
    doc.addEventListener("pointerdown", onPointerDown, true);
    doc.addEventListener("pointermove", onPointerMove, true);
    doc.addEventListener("pointerup", onPointerUp, true);
    doc.addEventListener("pointercancel", onPointerCancel, true);
    doc.addEventListener("keydown", onKeyDown, true);
    return () => {
      doc.removeEventListener("pointerdown", onPointerDown, true);
      doc.removeEventListener("pointermove", onPointerMove, true);
      doc.removeEventListener("pointerup", onPointerUp, true);
      doc.removeEventListener("pointercancel", onPointerCancel, true);
      doc.removeEventListener("keydown", onKeyDown, true);
    };
  }, [getPuck, setSelectedLayerIds]);

  return (
    <div
      ref={hostRef}
      data-puck-overlay-portal="true"
      aria-hidden="true"
      style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 54 }}
    >
      {marquee && (
        <div
          style={{
            position: "absolute",
            left: marquee.left,
            top: marquee.top,
            width: marquee.width,
            height: marquee.height,
            border: "1px solid #4f75ff",
            background: "rgba(79,117,255,0.12)",
          }}
        />
      )}
    </div>
  );
}
