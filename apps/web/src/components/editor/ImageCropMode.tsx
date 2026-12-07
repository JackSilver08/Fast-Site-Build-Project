"use client";

import { useEffect, useRef, useState } from "react";
import { registerOverlayPortal, useGetPuck } from "@puckeditor/core";
import { BsIcon } from "./bs-icons";
import { useCanvasOverlay } from "./CanvasOverlayState";

export function ImageCropMode({ componentId }: { componentId: string }) {
  const getPuck = useGetPuck();
  const { setCroppingId } = useCanvasOverlay();
  const rootRef = useRef<HTMLDivElement | null>(null);

  const initialApi = getPuck();
  const item = initialApi.getItemById(componentId);
  const selector = initialApi.getSelectorForId(componentId);
  const props = (item?.props ?? {}) as Record<string, unknown>;

  const [zoom, setZoom] = useState<number>(
    typeof props.cropZoom === "number" ? props.cropZoom : 1
  );
  const [focusX, setFocusX] = useState<number>(
    typeof props.focusX === "number" ? props.focusX : 50
  );
  const [focusY, setFocusY] = useState<number>(
    typeof props.focusY === "number" ? props.focusY : 50
  );
  const [fit, setFit] = useState<"fill" | "fit">(
    props.fit === "fit" ? "fit" : "fill"
  );

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const cleanup = registerOverlayPortal(el, { disableDrag: true });
    return () => {
      if (typeof cleanup === "function") cleanup();
    };
  }, [componentId]);

  if (!item || !selector) return null;

  const previewInDom = (nx: number, ny: number, nz: number, nfit: "fill" | "fit") => {
    const box = rootRef.current?.ownerDocument.getElementById(componentId);
    const img = box?.querySelector("img");
    if (!img) return;
    img.style.objectFit = nfit === "fit" ? "contain" : "cover";
    img.style.objectPosition = `${nx}% ${ny}%`;
    img.style.transform = nz > 1 ? `scale(${nz})` : "";
    img.style.transformOrigin = `${nx}% ${ny}%`;
  };

  const commitAndExit = (
    nx = focusX,
    ny = focusY,
    nz = zoom,
    nfit = fit
  ) => {
    const api = getPuck();
    const currItem = api.getItemById(componentId);
    const currSel = api.getSelectorForId(componentId);
    if (!currItem || !currSel) {
      setCroppingId(null);
      return;
    }
    api.dispatch({
      type: "replace",
      destinationIndex: currSel.index,
      destinationZone: currSel.zone,
      data: {
        ...currItem,
        props: {
          ...currItem.props,
          id: componentId,
          cropZoom: nz,
          focusX: Math.round(nx),
          focusY: Math.round(ny),
          fit: nfit,
        },
      },
      ui: { itemSelector: currSel },
    });
    setCroppingId(null);
  };

  const handlePanPointerDown = (ev: React.PointerEvent) => {
    ev.stopPropagation();
    ev.preventDefault();
    const el = ev.currentTarget as HTMLElement;
    el.setPointerCapture(ev.pointerId);
    const startX = ev.clientX;
    const startY = ev.clientY;
    const baseFx = focusX;
    const baseFy = focusY;
    const w = Math.max(80, el.offsetWidth);
    const h = Math.max(80, el.offsetHeight);

    let currX = baseFx;
    let currY = baseFy;

    const onMove = (mEv: PointerEvent) => {
      const dxPct = ((mEv.clientX - startX) / w) * -100;
      const dyPct = ((mEv.clientY - startY) / h) * -100;
      currX = Math.max(0, Math.min(100, Math.round(baseFx + dxPct)));
      currY = Math.max(0, Math.min(100, Math.round(baseFy + dyPct)));
      setFocusX(currX);
      setFocusY(currY);
      previewInDom(currX, currY, zoom, fit);
    };

    const onUp = (uEv: PointerEvent) => {
      try {
        el.releasePointerCapture(uEv.pointerId);
      } catch {
        // ignore
      }
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
  };

  return (
    <div
      ref={rootRef}
      data-puck-overlay-portal="true"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "auto",
        zIndex: 65,
      }}
      className="ring-2 ring-emerald-400"
    >
      {/* Pan surface to adjust image focal position */}
      <div
        onPointerDown={handlePanPointerDown}
        style={{ position: "absolute", inset: 0, cursor: "grab" }}
        className="bg-slate-950/20"
        title="Kéo để căn vùng ảnh hiển thị trong khung"
      >
        <div className="pointer-events-none absolute top-2 left-2 rounded bg-slate-900/80 px-2 py-0.5 text-[10px] font-semibold text-white">
          Kéo ảnh để căn khung • Tâm: {focusX}%, {focusY}%
        </div>
      </div>

      {/* Crop controls bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: -44,
          zIndex: 70,
        }}
        className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/95 px-2.5 py-1.5 text-[11px] font-medium text-white shadow-2xl"
      >
        <div className="flex items-center rounded-md border border-slate-700 bg-slate-800 p-0.5 text-[10px]">
          <button
            type="button"
            onClick={() => {
              setFit("fill");
              previewInDom(focusX, focusY, zoom, "fill");
            }}
            className={`rounded px-1.5 py-0.5 ${
              fit === "fill" ? "bg-emerald-600 text-white" : "text-slate-300"
            }`}
          >
            Phủ đầy
          </button>
          <button
            type="button"
            onClick={() => {
              setFit("fit");
              previewInDom(focusX, focusY, zoom, "fit");
            }}
            className={`rounded px-1.5 py-0.5 ${
              fit === "fit" ? "bg-emerald-600 text-white" : "text-slate-300"
            }`}
          >
            Vừa khung
          </button>
        </div>

        <label className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-300">Zoom</span>
          <input
            type="range"
            min={1}
            max={4}
            step={0.1}
            value={zoom}
            onChange={(e) => {
              const nz = Number(e.target.value);
              setZoom(nz);
              previewInDom(focusX, focusY, nz, fit);
            }}
            className="w-20 accent-emerald-400"
          />
          <span className="w-7 font-mono text-[10px]">{zoom.toFixed(1)}x</span>
        </label>

        <button
          type="button"
          title="Đặt lại cắt ảnh"
          onClick={() => {
            setZoom(1);
            setFocusX(50);
            setFocusY(50);
            setFit("fill");
            previewInDom(50, 50, 1, "fill");
          }}
          className="rounded border border-slate-700 p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <BsIcon name="arrow-clockwise" className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => commitAndExit()}
          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
        >
          <BsIcon name="check" className="h-3 w-3" />
          Xong
        </button>
      </div>
    </div>
  );
}
