"use client";

import { memo, useEffect, useRef, useState } from "react";
import { createUsePuck, registerOverlayPortal, useGetPuck } from "@puckeditor/core";
import type { ElementFrame, ElementLayerMeta } from "@builder/registry";
import { BsIcon } from "./bs-icons";
import { useCanvasOverlay } from "./CanvasOverlayState";

const usePuckSelect = createUsePuck();

type ResizeDir = "nw" | "n" | "ne" | "w" | "e" | "sw" | "s" | "se";

const HANDLES: Array<{
  dir: ResizeDir;
  style: React.CSSProperties;
  cursor: string;
}> = [
  { dir: "nw", style: { top: -5, left: -5 }, cursor: "nwse-resize" },
  { dir: "n", style: { top: -5, left: "50%", transform: "translateX(-50%)" }, cursor: "ns-resize" },
  { dir: "ne", style: { top: -5, right: -5 }, cursor: "nesw-resize" },
  { dir: "w", style: { top: "50%", left: -5, transform: "translateY(-50%)" }, cursor: "ew-resize" },
  { dir: "e", style: { top: "50%", right: -5, transform: "translateY(-50%)" }, cursor: "ew-resize" },
  { dir: "sw", style: { bottom: -5, left: -5 }, cursor: "nesw-resize" },
  { dir: "s", style: { bottom: -5, left: "50%", transform: "translateX(-50%)" }, cursor: "ns-resize" },
  { dir: "se", style: { bottom: -5, right: -5 }, cursor: "nwse-resize" },
];

const MIN_SIZE = 16;
const SNAP_THRESHOLD = 6;
const DRAG_CLICK_SUPPRESS_PX = 3;

function computeSnapAxis(
  pos: number,
  size: number,
  targets: number[],
  threshold = SNAP_THRESHOLD
): { snappedPos: number; guide: number | null } {
  const candidates = [
    { val: pos, offset: 0 },
    { val: pos + size / 2, offset: size / 2 },
    { val: pos + size, offset: size },
  ];
  let bestDist = threshold + 1;
  let bestTarget: number | null = null;
  let bestOffset = 0;

  for (const c of candidates) {
    for (const t of targets) {
      const dist = Math.abs(c.val - t);
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = t;
        bestOffset = c.offset;
      }
    }
  }

  if (bestTarget !== null && bestDist <= threshold) {
    return {
      snappedPos: Math.round(bestTarget - bestOffset),
      guide: Math.round(bestTarget),
    };
  }
  return { snappedPos: Math.round(pos), guide: null };
}

export const TransformHandles = memo(function TransformHandles({
  componentId,
  componentType,
}: {
  componentId: string;
  componentType: string;
}) {
  const getPuck = useGetPuck();
  const isLocked = usePuckSelect((s) => {
    const it = s.getItemById(componentId);
    const layer = (it?.props as Record<string, unknown> | undefined)?.layer as
      | ElementLayerMeta
      | undefined;
    return Boolean(layer?.locked);
  });
  const isFreeformChild = usePuckSelect((s) => {
    const parentType = s.getParentById(componentId)?.type;
    return parentType === "FreeformFrame" || parentType === "GroupBlock";
  });
  const { snapEnabled, croppingId, setCroppingId } = useCanvasOverlay();
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const vGuideRef = useRef<HTMLDivElement | null>(null);
  const hGuideRef = useRef<HTMLDivElement | null>(null);
  const [hudText, setHudText] = useState<string | null>(null);
  const [inlineEditing, setInlineEditing] = useState(false);

  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;
    const cleanup = registerOverlayPortal(el, { disableDrag: true });
    const doc = el.ownerDocument;
    const onInlineEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ componentId?: string; active?: boolean }>).detail;
      if (detail?.componentId === componentId) {
        setInlineEditing(Boolean(detail.active));
      }
    };
    doc.addEventListener("canva-inline-edit", onInlineEvent);
    return () => {
      doc.removeEventListener("canva-inline-edit", onInlineEvent);
      if (typeof cleanup === "function") cleanup();
    };
  }, [componentId]);

  const snapMeta = getPuck();
  const item = snapMeta.getItemById(componentId);
  const selector = snapMeta.getSelectorForId(componentId);
  if (!item || !selector) return null;

  const props = (item.props ?? {}) as Record<string, unknown>;
  const frame = (props.frame as ElementFrame | undefined) ?? {};
  const layer = (props.layer as ElementLayerMeta | undefined) ?? {};

  if (croppingId === componentId) {
    return null;
  }

  const commitFrame = (nextFrame: ElementFrame) => {
    const api = getPuck();
    const currItem = api.getItemById(componentId);
    const currSel = api.getSelectorForId(componentId);
    if (!currItem || !currSel) return;
    const currProps = (currItem.props ?? {}) as Record<string, unknown>;
    api.dispatch({
      type: "replace",
      destinationIndex: currSel.index,
      destinationZone: currSel.zone,
      data: {
        ...currItem,
        props: {
          ...currProps,
          id: componentId,
          frame: nextFrame,
        },
      },
      ui: {
        itemSelector: { index: currSel.index, zone: currSel.zone },
      },
    });
  };

  const getTargetEl = (): HTMLElement | null => {
    const doc = overlayRef.current?.ownerDocument;
    return doc?.getElementById(componentId) ?? null;
  };

  const getCoordScale = (targetEl: HTMLElement): number => {
    const slotParent =
      targetEl.closest<HTMLElement>("[data-freeform-frame], [data-group-block]") ??
      targetEl.ownerDocument.documentElement;
    if (!slotParent || slotParent.offsetWidth <= 0) return 1;
    const r = slotParent.getBoundingClientRect();
    const ratio = r.width / slotParent.offsetWidth;
    return Number.isFinite(ratio) && ratio > 0.05 ? ratio : 1;
  };

  const collectSnapTargets = (targetEl: HTMLElement) => {
    const slotEl = targetEl.parentElement;
    if (!slotEl) return { x: [] as number[], y: [] as number[], frameW: 0, frameH: 0 };
    const fw = slotEl.offsetWidth;
    const fh = slotEl.offsetHeight;
    const xTargets = [0, Math.round(fw / 2), fw];
    const yTargets = [0, Math.round(fh / 2), fh];

    for (const child of Array.from(slotEl.children)) {
      if (!(child instanceof HTMLElement)) continue;
      if (child === targetEl || child.id === componentId) continue;
      if (getComputedStyle(child).display === "none") continue;
      const cx = child.offsetLeft;
      const cy = child.offsetTop;
      const cw = child.offsetWidth;
      const ch = child.offsetHeight;
      xTargets.push(cx, Math.round(cx + cw / 2), cx + cw);
      yTargets.push(cy, Math.round(cy + ch / 2), cy + ch);
    }

    return { x: xTargets, y: yTargets, frameW: fw, frameH: fh };
  };

  const handleResizePointerDown = (dir: ResizeDir, ev: React.PointerEvent) => {
    if (isLocked) return;
    ev.stopPropagation();
    ev.preventDefault();
    const targetEl = getTargetEl();
    if (!targetEl) return;

    const handleEl = ev.currentTarget as HTMLElement;
    handleEl.setPointerCapture(ev.pointerId);

    const scale = getCoordScale(targetEl);
    const startClientX = ev.clientX;
    const startClientY = ev.clientY;
    const startX = typeof frame.x === "number" ? frame.x : targetEl.offsetLeft;
    const startY = typeof frame.y === "number" ? frame.y : targetEl.offsetTop;
    const startW = Math.max(MIN_SIZE, typeof frame.w === "number" ? frame.w : targetEl.offsetWidth);
    const startH = Math.max(MIN_SIZE, typeof frame.h === "number" ? frame.h : targetEl.offsetHeight);
    const rotate = typeof frame.rotate === "number" ? frame.rotate : 0;
    const rad = (rotate * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const aspect = startW / Math.max(1, startH);
    const isCorner = dir === "nw" || dir === "ne" || dir === "sw" || dir === "se";
    const startCx = startX + startW / 2;
    const startCy = startY + startH / 2;

    let rafId = 0;
    let latestNext: ElementFrame = { ...frame, w: startW, h: startH };

    const applyDom = (f: ElementFrame) => {
      if (isFreeformChild && typeof f.x === "number" && typeof f.y === "number") {
        targetEl.style.left = `${f.x}px`;
        targetEl.style.top = `${f.y}px`;
      }
      if (typeof f.w === "number") {
        targetEl.style.width = `${f.w}px`;
        if (!isFreeformChild) targetEl.style.maxWidth = "100%";
      }
      if (typeof f.h === "number") {
        targetEl.style.height = `${f.h}px`;
      }
      setHudText(`${Math.round(f.w ?? startW)} × ${Math.round(f.h ?? startH)}`);
    };

    const onMove = (moveEv: PointerEvent) => {
      const dx = (moveEv.clientX - startClientX) / scale;
      const dy = (moveEv.clientY - startClientY) / scale;
      const ldx = dx * cos + dy * sin;
      const ldy = -dx * sin + dy * cos;

      let nextW = startW;
      let nextH = startH;

      if (dir.includes("e")) nextW = Math.max(MIN_SIZE, Math.round(startW + ldx));
      if (dir.includes("w")) nextW = Math.max(MIN_SIZE, Math.round(startW - ldx));
      if (dir.includes("s")) nextH = Math.max(MIN_SIZE, Math.round(startH + ldy));
      if (dir.includes("n")) nextH = Math.max(MIN_SIZE, Math.round(startH - ldy));

      if (isCorner && (moveEv.shiftKey || frame.lockRatio)) {
        const dw = Math.abs(nextW - startW);
        const dh = Math.abs(nextH - startH) * aspect;
        if (dw >= dh) {
          nextH = Math.max(MIN_SIZE, Math.round(nextW / aspect));
        } else {
          nextW = Math.max(MIN_SIZE, Math.round(nextH * aspect));
        }
      }

      const dW = nextW - startW;
      const dH = nextH - startH;

      if (isFreeformChild) {
        const localShiftX = dir.includes("e") ? dW / 2 : dir.includes("w") ? -dW / 2 : 0;
        const localShiftY = dir.includes("s") ? dH / 2 : dir.includes("n") ? -dH / 2 : 0;
        const worldShiftX = localShiftX * cos - localShiftY * sin;
        const worldShiftY = localShiftX * sin + localShiftY * cos;
        const nextX = Math.round(startCx + worldShiftX - nextW / 2);
        const nextY = Math.round(startCy + worldShiftY - nextH / 2);

        latestNext = {
          ...frame,
          x: nextX,
          y: nextY,
          w: dir === "n" || dir === "s" ? startW : nextW,
          h: dir === "e" || dir === "w" ? startH : nextH,
          rotate,
        };
      } else {
        latestNext = {
          ...frame,
          ...(dir !== "n" && dir !== "s" ? { w: nextW } : {}),
          ...(dir !== "e" && dir !== "w" ? { h: nextH } : {}),
          rotate,
        };
      }

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => applyDom(latestNext));
    };

    const onUp = (upEv: PointerEvent) => {
      if (rafId) cancelAnimationFrame(rafId);
      try {
        handleEl.releasePointerCapture(upEv.pointerId);
      } catch {
        // ignore
      }
      handleEl.removeEventListener("pointermove", onMove);
      handleEl.removeEventListener("pointerup", onUp);
      handleEl.removeEventListener("pointercancel", onUp);
      setHudText(null);
      commitFrame(latestNext);
    };

    handleEl.addEventListener("pointermove", onMove);
    handleEl.addEventListener("pointerup", onUp);
    handleEl.addEventListener("pointercancel", onUp);
  };

  const handleBodyMovePointerDown = (ev: React.PointerEvent) => {
    if (isLocked || !isFreeformChild) return;
    if (ev.button !== 0) return;
    ev.stopPropagation();

    const targetEl = getTargetEl();
    if (!targetEl) return;

    const surfaceEl = ev.currentTarget as HTMLElement;
    surfaceEl.setPointerCapture(ev.pointerId);

    const scale = getCoordScale(targetEl);
    const startClientX = ev.clientX;
    const startClientY = ev.clientY;
    const startX = typeof frame.x === "number" ? frame.x : targetEl.offsetLeft;
    const startY = typeof frame.y === "number" ? frame.y : targetEl.offsetTop;
    const w = typeof frame.w === "number" ? frame.w : targetEl.offsetWidth;
    const h = typeof frame.h === "number" ? frame.h : targetEl.offsetHeight;
    const snapTargets = snapEnabled ? collectSnapTargets(targetEl) : null;

    let didDrag = false;
    let rafId = 0;
    let latestX = startX;
    let latestY = startY;
    let activeVGuide: number | null = null;
    let activeHGuide: number | null = null;

    const updateGuides = (vx: number | null, hy: number | null, currX: number, currY: number) => {
      if (vGuideRef.current && snapTargets) {
        if (vx !== null) {
          vGuideRef.current.style.display = "block";
          vGuideRef.current.style.left = `${vx - currX}px`;
          vGuideRef.current.style.top = `${-currY}px`;
          vGuideRef.current.style.height = `${Math.max(400, snapTargets.frameH)}px`;
        } else {
          vGuideRef.current.style.display = "none";
        }
      }
      if (hGuideRef.current && snapTargets) {
        if (hy !== null) {
          hGuideRef.current.style.display = "block";
          hGuideRef.current.style.top = `${hy - currY}px`;
          hGuideRef.current.style.left = `${-currX}px`;
          hGuideRef.current.style.width = `${Math.max(600, snapTargets.frameW)}px`;
        } else {
          hGuideRef.current.style.display = "none";
        }
      }
    };

    const onMove = (moveEv: PointerEvent) => {
      const dxPx = moveEv.clientX - startClientX;
      const dyPx = moveEv.clientY - startClientY;
      if (!didDrag && Math.hypot(dxPx, dyPx) < DRAG_CLICK_SUPPRESS_PX) return;
      didDrag = true;

      let nx = Math.round(startX + dxPx / scale);
      let ny = Math.round(startY + dyPx / scale);

      if (snapTargets && !moveEv.altKey) {
        const sx = computeSnapAxis(nx, w, snapTargets.x);
        const sy = computeSnapAxis(ny, h, snapTargets.y);
        nx = sx.snappedPos;
        ny = sy.snappedPos;
        activeVGuide = sx.guide;
        activeHGuide = sy.guide;
      } else {
        activeVGuide = null;
        activeHGuide = null;
      }

      latestX = nx;
      latestY = ny;

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        targetEl.style.left = `${latestX}px`;
        targetEl.style.top = `${latestY}px`;
        updateGuides(activeVGuide, activeHGuide, latestX, latestY);
        setHudText(`X: ${latestX}  Y: ${latestY}`);
      });
    };

    const onUp = (upEv: PointerEvent) => {
      if (rafId) cancelAnimationFrame(rafId);
      try {
        surfaceEl.releasePointerCapture(upEv.pointerId);
      } catch {
        // ignore
      }
      surfaceEl.removeEventListener("pointermove", onMove);
      surfaceEl.removeEventListener("pointerup", onUp);
      surfaceEl.removeEventListener("pointercancel", onUp);
      if (vGuideRef.current) vGuideRef.current.style.display = "none";
      if (hGuideRef.current) hGuideRef.current.style.display = "none";
      setHudText(null);

      if (didDrag) {
        const suppressClick = (clickEv: MouseEvent) => {
          clickEv.preventDefault();
          clickEv.stopPropagation();
        };
        targetEl.ownerDocument.addEventListener("click", suppressClick, {
          capture: true,
          once: true,
        });
        setTimeout(() => {
          targetEl.ownerDocument.removeEventListener("click", suppressClick, {
            capture: true,
          });
        }, 80);

        commitFrame({
          ...frame,
          x: latestX,
          y: latestY,
          w,
          h,
        });
      }
    };

    surfaceEl.addEventListener("pointermove", onMove);
    surfaceEl.addEventListener("pointerup", onUp);
    surfaceEl.addEventListener("pointercancel", onUp);
  };

  const handleRotatePointerDown = (ev: React.PointerEvent) => {
    if (isLocked) return;
    ev.stopPropagation();
    ev.preventDefault();
    const targetEl = getTargetEl();
    if (!targetEl) return;

    const btnEl = ev.currentTarget as HTMLElement;
    btnEl.setPointerCapture(ev.pointerId);

    const rect = targetEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let rafId = 0;
    let latestDeg = typeof frame.rotate === "number" ? frame.rotate : 0;

    const onMove = (moveEv: PointerEvent) => {
      const angleRad = Math.atan2(moveEv.clientY - cy, moveEv.clientX - cx);
      let deg = Math.round((angleRad * 180) / Math.PI + 90);
      if (deg > 180) deg -= 360;
      if (deg < -180) deg += 360;
      if (moveEv.shiftKey) {
        deg = Math.round(deg / 15) * 15;
      } else if (Math.abs(deg) <= 3) {
        deg = 0;
      }
      latestDeg = deg;

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        targetEl.style.transform = deg === 0 ? "" : `rotate(${deg}deg)`;
        targetEl.style.transformOrigin = "center center";
        setHudText(`${deg}°`);
      });
    };

    const onUp = (upEv: PointerEvent) => {
      if (rafId) cancelAnimationFrame(rafId);
      try {
        btnEl.releasePointerCapture(upEv.pointerId);
      } catch {
        // ignore
      }
      btnEl.removeEventListener("pointermove", onMove);
      btnEl.removeEventListener("pointerup", onUp);
      btnEl.removeEventListener("pointercancel", onUp);
      setHudText(null);
      commitFrame({
        ...frame,
        rotate: latestDeg,
      });
    };

    btnEl.addEventListener("pointermove", onMove);
    btnEl.addEventListener("pointerup", onUp);
    btnEl.addEventListener("pointercancel", onUp);
  };

  const handleSurfaceDoubleClick = (ev: React.MouseEvent) => {
    ev.stopPropagation();
    if (isLocked) return;
    if (componentType === "ImageBlock") {
      setCroppingId(componentId);
      return;
    }
    const targetEl = getTargetEl();
    const inlineTrigger = targetEl?.querySelector<HTMLElement>('[title*="Nhấp đúp"]');
    if (inlineTrigger) {
      inlineTrigger.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    }
  };

  if (isLocked) {
    return (
      <div
        ref={overlayRef}
        data-puck-overlay-portal="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          outline: "2px dashed #f59e0b",
        }}
      >
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: "absolute",
            top: 6,
            left: 6,
            pointerEvents: "auto",
          }}
          className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white shadow"
        >
          Đã khóa
          <button
            type="button"
            onClick={() => {
              const api = getPuck();
              const currItem = api.getItemById(componentId);
              const currSel = api.getSelectorForId(componentId);
              if (!currItem || !currSel) return;
              const currProps = (currItem.props ?? {}) as Record<string, unknown>;
              const currLayer = (currProps.layer as ElementLayerMeta | undefined) ?? {};
              api.dispatch({
                type: "replace",
                destinationIndex: currSel.index,
                destinationZone: currSel.zone,
                data: {
                  ...currItem,
                  props: {
                    ...currProps,
                    id: componentId,
                    layer: { ...currLayer, locked: false },
                  },
                },
                ui: { itemSelector: currSel },
              });
            }}
            className="rounded bg-white/25 px-1.5 py-0.5 text-[10px] hover:bg-white/40"
          >
            Mở khóa
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={overlayRef}
      data-puck-overlay-portal="true"
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
      }}
    >
      {/* Smart alignment guides */}
      <div
        ref={vGuideRef}
        style={{
          display: "none",
          position: "absolute",
          width: 1,
          backgroundColor: "#ec4899",
          pointerEvents: "none",
          zIndex: 70,
        }}
      />
      <div
        ref={hGuideRef}
        style={{
          display: "none",
          position: "absolute",
          height: 1,
          backgroundColor: "#ec4899",
          pointerEvents: "none",
          zIndex: 70,
        }}
      />

      {/* Freeform body drag surface (yields pointer events while inline text editing is active) */}
      {isFreeformChild && !inlineEditing && (
        <div
          onPointerDown={handleBodyMovePointerDown}
          onDoubleClick={handleSurfaceDoubleClick}
          title="Kéo để di chuyển • Nhấp đúp để sửa chữ / cắt ảnh"
          style={{
            position: "absolute",
            inset: 0,
            cursor: "move",
            pointerEvents: "auto",
          }}
        />
      )}

      {/* 8 Resize handles */}
      {HANDLES.map((h) => {
        const clampedStyle = { ...h.style };
        if (!isFreeformChild) {
          if (clampedStyle.left === -5) clampedStyle.left = 1;
          if (clampedStyle.right === -5) clampedStyle.right = 1;
        }
        return (
          <div
            key={h.dir}
            onPointerDown={(e) => handleResizePointerDown(h.dir, e)}
            title="Kéo để đổi kích thước (giữ Shift để khóa tỷ lệ)"
            style={{
              position: "absolute",
              width: 10,
              height: 10,
              backgroundColor: "#ffffff",
              border: "2px solid #3b82f6",
              borderRadius: h.dir.length === 1 ? 4 : 2,
              cursor: h.cursor,
              pointerEvents: "auto",
              zIndex: 55,
              boxShadow: "0 1px 3px rgba(15,23,42,0.28)",
              ...clampedStyle,
            }}
          />
        );
      })}

      {/* Rotate handle */}
      <div
        onPointerDown={handleRotatePointerDown}
        title="Kéo để xoay (giữ Shift xoay từng 15°)"
        style={{
          position: "absolute",
          bottom: -26,
          left: "50%",
          transform: "translateX(-50%)",
          pointerEvents: "auto",
          cursor: "grab",
          zIndex: 55,
        }}
        className="flex h-5 w-5 items-center justify-center rounded-full border border-blue-500 bg-white text-blue-600 shadow-md hover:bg-blue-50"
      >
        <BsIcon name="arrow-clockwise" className="h-3 w-3" />
      </div>

      {/* Live drag HUD */}
      {hudText && (
        <div
          style={{
            position: "absolute",
            bottom: -28,
            right: 0,
            pointerEvents: "none",
            zIndex: 75,
          }}
          className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap text-white shadow-lg"
        >
          {hudText}
        </div>
      )}
    </div>
  );
});
