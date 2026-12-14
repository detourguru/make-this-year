"use client";

import { useEffect, useRef, useState } from "react";
import { distance, pinchScale, type Point } from "@/lib/gesture";
import { shapeBox } from "@/lib/frames";
import { frameOf, photoArea, photoPlacement } from "@/lib/layout";
import { pageSizePx, renderPage } from "@/lib/render";
import { useAssets, useDoc } from "@/lib/store";
import { useHolidayMap } from "./hooks";

interface Props {
  pageIndex: number;
  /** 드래그/휠로 사진을 옮기고 확대할 수 있게 한다 */
  interactive?: boolean;
  /** 썸네일처럼 자주 다시 그릴 필요 없는 곳에서 렌더를 늦춘다 */
  debounceMs?: number;
  /** 사진이 없는 프레임("사진을 올려 주세요")을 누르면 호출. 파일 선택 창을 띄우는 데 쓴다. */
  onPickPhoto?: () => void;
}

const ZOOM_MIN = 0.3;
const ZOOM_MAX = 5;

export function PageCanvas({ pageIndex, interactive, debounceMs = 0, onPickPhoto }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [hoverPhoto, setHoverPhoto] = useState(false);
  const [hoverEmpty, setHoverEmpty] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  // 화면을 누르고 있는 손가락(포인터)들. 두 개면 핀치로 확대·축소한다.
  const pointers = useRef(new Map<number, Point>());
  const pinch = useRef<{ dist: number; scale: number } | null>(null);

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

  /** 사진이 아직 없는 프레임 위인지 */
  const hitEmptyFrame = (e: { clientX: number; clientY: number }) => {
    if (!onPickPhoto || doc.photos[pageIndex].imageId) return false;
    const b = shapeBox(frameOf(doc, pageIndex), photoArea(doc, pageIndex));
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

  const endPointer = (id: number) => {
    pointers.current.delete(id);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) {
      drag.current = null;
      setDragging(false);
    } else if (pointers.current.size === 1 && !drag.current) {
      // 핀치하던 손가락 하나만 남으면 그 손가락으로 이어서 드래그
      const [p] = [...pointers.current.values()];
      const slot = doc.photos[pageIndex];
      drag.current = { ...toMm({ clientX: p.x, clientY: p.y }), ox: slot.offsetX, oy: slot.offsetY };
    }
  };

  const handlers = interactive
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          if (!photoBox()) return;
          if (pointers.current.size === 0 && !hitPhoto(e)) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          e.currentTarget.setPointerCapture(e.pointerId);
          const slot = doc.photos[pageIndex];
          if (pointers.current.size === 2) {
            // 두 번째 손가락: 드래그를 멈추고 핀치 시작
            const [a, b] = [...pointers.current.values()];
            pinch.current = { dist: distance(a, b), scale: slot.scale };
            drag.current = null;
          } else if (pointers.current.size === 1) {
            drag.current = { ...toMm(e), ox: slot.offsetX, oy: slot.offsetY };
          }
          setDragging(true);
        },
        onPointerMove: (e: React.PointerEvent) => {
          if (!pointers.current.has(e.pointerId)) {
            setHoverPhoto(hitPhoto(e));
            setHoverEmpty(hitEmptyFrame(e));
            return;
          }
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pinch.current && pointers.current.size >= 2) {
            const [a, b] = [...pointers.current.values()];
            updateSlot(pageIndex, { scale: pinchScale(pinch.current.scale, pinch.current.dist, distance(a, b), ZOOM_MIN, ZOOM_MAX) });
            return;
          }
          const box = photoBox();
          if (!drag.current || !box) return;
          const p = toMm(e);
          updateSlot(pageIndex, {
            offsetX: drag.current.ox + (p.x - drag.current.x) / box.w,
            offsetY: drag.current.oy + (p.y - drag.current.y) / box.h,
          });
        },
        onPointerUp: (e: React.PointerEvent) => endPointer(e.pointerId),
        onPointerCancel: (e: React.PointerEvent) => endPointer(e.pointerId),
        onPointerLeave: () => {
          setHoverPhoto(false);
          setHoverEmpty(false);
        },
        // 파일 창은 사용자 동작(click) 안에서 열어야 브라우저가 막지 않는다
        onClick: (e: React.MouseEvent) => {
          if (hitEmptyFrame(e)) onPickPhoto?.();
        },
      }
    : {};

  return (
    <div ref={wrapRef} className="flex size-full items-center justify-center">
      <canvas
        ref={canvasRef}
        {...handlers}
        style={{ width: box.w, height: box.h }}
        className={`touch-none bg-white shadow-[0_2px_16px_rgba(0,0,0,0.12)] ${
          interactive && (dragging ? "cursor-grabbing" : hoverPhoto ? "cursor-grab" : hoverEmpty ? "cursor-pointer" : "")
        }`}
      />
    </div>
  );
}

export { ZOOM_MAX, ZOOM_MIN };
