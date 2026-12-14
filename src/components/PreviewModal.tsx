"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { monthLabel } from "@/lib/calendar";
import { pageIndexes } from "@/lib/export";
import { loadOriginal } from "@/lib/images";
import { pageSizePx, renderPage } from "@/lib/render";
import { useAssets, useDoc } from "@/lib/store";
import { useHolidayMap } from "./hooks";
import { HelpTip } from "./ui";

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 8;
const MAX_BACKING_AREA = 16_000_000;
/** CSS 기준 1mm = 96/25.4 px 이면 화면에서 실제 인쇄 크기 */
const CSS_PX_PER_MM = 96 / 25.4;

/** 전체 화면 미리보기. zoom은 '화면에 맞춤' 대비 배율. */
export function PreviewModal({ onClose }: { onClose: () => void }) {
  const doc = useDoc((s) => s.doc);
  const startPage = useDoc((s) => s.page);
  const previews = useAssets((s) => s.previews);
  const fontsVersion = useAssets((s) => s.fontsVersion);
  const holidays = useHolidayMap();

  const pages = pageIndexes(doc);
  const [page, setPage] = useState(pages.includes(startPage) ? startPage : pages[0]);
  const [zoom, setZoom] = useState(1);
  const [view, setView] = useState({ w: 0, h: 0 });
  const [original, setOriginal] = useState<{ id: string; img: ImageBitmap } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pan = useRef<{ x: number; y: number; sl: number; st: number } | null>(null);
  const anchor = useRef<{ fx: number; fy: number } | null>(null);

  const pageW = doc.paper.widthMm + 2 * doc.paper.bleedMm;
  const pageH = doc.paper.heightMm + 2 * doc.paper.bleedMm;
  const fit = view.w ? Math.min((view.w - 64) / pageW, (view.h - 64) / pageH) : 0;
  const cssPxPerMm = fit * zoom;

  useEffect(() => {
    const el = scrollRef.current!;
    const ro = new ResizeObserver(([e]) => setView({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 미리보기에서는 원본 사진으로 그려서 실제 인쇄 화질을 확인할 수 있게 한다
  const imageId = doc.photos[page].imageId;
  useEffect(() => {
    if (!imageId) return;
    let alive = true;
    let loaded: ImageBitmap | null = null;
    void loadOriginal(imageId).then((img) => {
      if (!img) return;
      if (!alive) return img.close();
      loaded = img;
      setOriginal({ id: imageId, img });
    });
    return () => {
      alive = false;
      if (loaded) {
        // 닫은 비트맵을 state에 남겨 두면 다음 렌더에서 drawImage가 "detached" 오류를 낸다
        const closed = loaded;
        setOriginal((cur) => (cur?.img === closed ? null : cur));
        closed.close();
      }
    };
  }, [imageId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !cssPxPerMm) return;
    const raf = requestAnimationFrame(() => {
      const wanted = cssPxPerMm * window.devicePixelRatio;
      const pxPerMm = Math.min(wanted, Math.sqrt(MAX_BACKING_AREA / (pageW * pageH)));
      Object.assign(canvas, pageSizePx(doc, pxPerMm));
      const images = original && original.id === imageId ? { ...previews, [imageId]: original.img } : previews;
      renderPage(canvas.getContext("2d")!, doc, page, { pxPerMm, images, holidays });
    });
    return () => cancelAnimationFrame(raf);
  }, [doc, page, previews, holidays, fontsVersion, original, imageId, cssPxPerMm, pageW, pageH]);

  /** 확대해도 보고 있던 지점이 화면 가운데에 남도록 */
  const zoomTo = (next: number) => {
    const el = scrollRef.current!;
    anchor.current = {
      fx: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      fy: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
    };
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next)));
  };
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const a = anchor.current;
    if (!el || !a) return;
    el.scrollLeft = a.fx * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = a.fy * el.scrollHeight - el.clientHeight / 2;
    anchor.current = null;
  }, [zoom]);

  const go = (dir: 1 | -1) => {
    const i = pages.indexOf(page) + dir;
    if (i >= 0 && i < pages.length) setPage(pages[i]);
  };

  const keys = useRef({ go, zoomTo, zoom, onClose });
  useEffect(() => {
    keys.current = { go, zoomTo, zoom, onClose };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (e.key === "Escape") k.onClose();
      else if (e.key === "ArrowLeft") k.go(-1);
      else if (e.key === "ArrowRight") k.go(1);
      else if (e.key === "+" || e.key === "=") k.zoomTo(k.zoom * 1.25);
      else if (e.key === "-") k.zoomTo(k.zoom / 1.25);
      else if (e.key === "0") k.zoomTo(1);
    };
    // ctrl/⌘ + 휠(트랙패드 핀치 포함)로 확대
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      keys.current.zoomTo(keys.current.zoom * Math.exp(-e.deltaY * 0.01));
    };
    const el = scrollRef.current!;
    window.addEventListener("keydown", onKey);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKey);
      el.removeEventListener("wheel", onWheel);
    };
  }, []);

  const pannable = zoom > 1;
  const btn = "rounded-md px-2.5 py-1.5 text-[13px] text-stone-200 hover:bg-white/10 disabled:opacity-30";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-stone-900/95" role="dialog" aria-modal aria-label="미리보기">
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-white/10 px-2 py-1.5 md:h-12 md:flex-nowrap md:px-3 md:py-0">
        <button type="button" className={btn} onClick={() => go(-1)} disabled={pages.indexOf(page) === 0} aria-label="이전 페이지">
          ←
        </button>
        <span className="w-20 text-center text-[13px] text-white">{page === 0 ? "표지" : monthLabel(page, "ko")}</span>
        <button type="button" className={btn} onClick={() => go(1)} disabled={pages.indexOf(page) === pages.length - 1} aria-label="다음 페이지">
          →
        </button>

        <div className="order-last flex w-full items-center justify-center gap-1 md:order-none md:mx-auto md:w-auto">
          <button type="button" className={btn} onClick={() => zoomTo(zoom / 1.25)} aria-label="축소">
            −
          </button>
          <span className="w-14 text-center text-[13px] tabular-nums text-stone-300">{Math.round(zoom * 100)}%</span>
          <button type="button" className={btn} onClick={() => zoomTo(zoom * 1.25)} aria-label="확대">
            +
          </button>
          <button type="button" className={btn} onClick={() => zoomTo(1)}>
            화면에 맞춤
          </button>
          <button type="button" className={btn} onClick={() => fit && zoomTo(CSS_PX_PER_MM / fit)} title="모니터에서 실제 인쇄 크기에 가깝게">
            실제 크기
          </button>
        </div>

        <HelpTip label="미리보기 단축키">
          ⌘/Ctrl+휠 또는 +/−: 확대·축소
          <br />
          더블클릭: 맞춤 ↔ 확대 · 드래그: 이동
          <br />
          ←→: 페이지 이동 · 0: 화면에 맞춤 · Esc: 닫기
        </HelpTip>
        <button type="button" className={`${btn} ml-auto md:ml-2`} onClick={onClose} aria-label="닫기">
          ✕
        </button>
      </div>

      <div
        ref={scrollRef}
        className={`min-h-0 flex-1 overflow-auto ${pannable ? "cursor-grab active:cursor-grabbing" : ""}`}
        onPointerDown={(e) => {
          if (!pannable) return;
          const el = scrollRef.current!;
          pan.current = { x: e.clientX, y: e.clientY, sl: el.scrollLeft, st: el.scrollTop };
          el.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const p = pan.current;
          if (!p) return;
          const el = scrollRef.current!;
          el.scrollLeft = p.sl - (e.clientX - p.x);
          el.scrollTop = p.st - (e.clientY - p.y);
        }}
        onPointerUp={() => (pan.current = null)}
        onDoubleClick={() => zoomTo(zoom > 1 ? 1 : 2.5)}
      >
        <div
          className="flex items-center justify-center p-8"
          style={{ minWidth: "100%", minHeight: "100%", width: pageW * cssPxPerMm + 64, height: pageH * cssPxPerMm + 64 }}
        >
          <canvas
            ref={canvasRef}
            style={{ width: pageW * cssPxPerMm, height: pageH * cssPxPerMm }}
            className="shrink-0 shadow-2xl"
          />
        </div>
      </div>
    </div>
  );
}
