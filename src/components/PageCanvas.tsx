"use client";

import { useEffect, useRef, useState } from "react";
import { photoPlacement } from "@/lib/layout";
import { pageSizePx, renderPage } from "@/lib/render";
import { useAssets, useDoc } from "@/lib/store";
import { useHolidayMap } from "./hooks";

interface Props {
  pageIndex: number;
  /** 드래그/휠로 사진을 옮기고 확대할 수 있게 한다 */
  interactive?: boolean;
  /** 썸네일처럼 자주 다시 그릴 필요 없는 곳에서 렌더를 늦춘다 */
  debounceMs?: number;
}

const ZOOM_MIN = 0.3;
const ZOOM_MAX = 5;

export function PageCanvas({ pageIndex, interactive, debounceMs = 0 }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [hoverPhoto, setHoverPhoto] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const doc = useDoc((s) => s.doc);
  const updateSlot = useDoc((s) => s.updateSlot);
  const previews = useAssets((s) => s.previews);
  const fontsVersion = useAssets((s) => s.fontsVersion);
  const holidays = useHolidayMap();

  const pageW = doc.paper.widthMm + 2 * doc.paper.bleedMm;
  const pageH = doc.paper.heightMm + 2 * doc.paper.bleedMm;

  // 컨테이너에 맞춰 종이 비율을 유지하는 표시 크기(CSS px)
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const s = Math.min(width / pageW, (height || Infinity) / pageH);
      setBox({ w: Math.floor(pageW * s), h: Math.floor(pageH * s) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [pageW, pageH]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !box.w) return;
    const draw = () => {
      const pxPerMm = (box.w * window.devicePixelRatio) / pageW;
      Object.assign(canvas, pageSizePx(doc, pxPerMm));
      renderPage(canvas.getContext("2d")!, doc, pageIndex, { pxPerMm, images: previews, holidays, preview: true });
    };
    if (!debounceMs) {
      const raf = requestAnimationFrame(draw);
      return () => cancelAnimationFrame(raf);
    }
    const t = setTimeout(draw, debounceMs);
    return () => clearTimeout(t);
  }, [doc, pageIndex, previews, holidays, fontsVersion, box, pageW, debounceMs]);

  /** 화면 좌표 → 재단선 기준 mm 좌표 */
  const toMm = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const s = pageW / r.width;
    return { x: (e.clientX - r.left) * s - doc.paper.bleedMm, y: (e.clientY - r.top) * s - doc.paper.bleedMm };
  };

  const photoBox = () => {
    const slot = doc.photos[pageIndex];
    const meta = slot.imageId ? doc.images[slot.imageId] : undefined;
    return meta ? photoPlacement(doc, pageIndex, meta.width, meta.height).box : null;
  };

  const hitPhoto = (e: { clientX: number; clientY: number }) => {
    const b = photoBox();
    if (!b) return false;
    const p = toMm(e);
    return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  };

  // 휠 확대/축소: 페이지 스크롤을 막아야 해서 passive가 아닌 리스너로 붙인다
  const wheelState = useRef({ doc, pageIndex, updateSlot, hitPhoto });
  useEffect(() => {
    wheelState.current = { doc, pageIndex, updateSlot, hitPhoto };
  });
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      const { doc, pageIndex, updateSlot, hitPhoto } = wheelState.current;
      if (!hitPhoto(e)) return;
      e.preventDefault();
      const scale = doc.photos[pageIndex].scale * Math.exp(-e.deltaY * 0.0015);
      updateSlot(pageIndex, { scale: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale)) });
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [interactive]);

  const handlers = interactive
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          if (!hitPhoto(e)) return;
          const slot = doc.photos[pageIndex];
          drag.current = { ...toMm(e), ox: slot.offsetX, oy: slot.offsetY };
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e: React.PointerEvent) => {
          if (!drag.current) {
            setHoverPhoto(hitPhoto(e));
            return;
          }
          const b = photoBox();
          if (!b) return;
          const p = toMm(e);
          updateSlot(pageIndex, {
            offsetX: drag.current.ox + (p.x - drag.current.x) / b.w,
            offsetY: drag.current.oy + (p.y - drag.current.y) / b.h,
          });
        },
        onPointerUp: () => {
          drag.current = null;
          setDragging(false);
        },
        onPointerLeave: () => setHoverPhoto(false),
      }
    : {};

  return (
    <div ref={wrapRef} className="flex size-full items-center justify-center">
      <canvas
        ref={canvasRef}
        {...handlers}
        style={{ width: box.w, height: box.h }}
        className={`touch-none bg-white shadow-[0_2px_16px_rgba(0,0,0,0.12)] ${
          interactive && (dragging ? "cursor-grabbing" : hoverPhoto ? "cursor-grab" : "")
        }`}
      />
    </div>
  );
}

export { ZOOM_MAX, ZOOM_MIN };
