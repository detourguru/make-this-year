import { shapeBox } from "./frames";
import { THEMES } from "./presets";
import type { CalendarDoc, FrameShape, Rect } from "./types";

export interface PageLayout {
  /** 사진 프레임이 들어갈 영역 */
  photo: Rect;
  /** 전면 사진 레이아웃에서 달력 뒤에 깔리는 패널 */
  panel?: Rect;
  header?: Rect;
  grid?: Rect;
  /** 표지 제목 영역 */
  title?: Rect;
}

/** 모든 좌표는 mm, 재단선 왼쪽 위가 원점 */
export function computeLayout(doc: CalendarDoc, pageIndex: number): PageLayout {
  const W = doc.paper.widthMm;
  const H = doc.paper.heightMm;
  const b = doc.paper.bleedMm;
  const m = Math.min(W, H) * 0.07;
  const full: Rect = { x: -b, y: -b, w: W + 2 * b, h: H + 2 * b };

  if (pageIndex === 0) {
    if (doc.layout === "full-bleed") {
      return { photo: full, title: { x: m, y: H * 0.78, w: W - 2 * m, h: H * 0.22 - m } };
    }
    const titleH = H * 0.16;
    return {
      photo: { x: m, y: m, w: W - 2 * m, h: H - 2 * m - titleH },
      title: { x: m, y: H - m - titleH, w: W - 2 * m, h: titleH },
    };
  }

  if (doc.layout === "split") {
    const half = W / 2;
    const content = { x: half + m * 0.5, y: m, w: half - m * 1.5, h: H - 2 * m };
    const headerH = content.h * 0.16;
    return {
      photo: { x: m, y: m, w: half - m * 1.5, h: H - 2 * m },
      header: { ...content, h: headerH },
      grid: { ...content, y: content.y + headerH, h: content.h - headerH },
    };
  }

  if (doc.layout === "full-bleed") {
    const panel = { x: m * 0.7, y: H * 0.5, w: W - m * 1.4, h: H * 0.5 - m * 0.7 };
    const pad = Math.min(panel.w, panel.h) * 0.06;
    const inner = { x: panel.x + pad, y: panel.y + pad, w: panel.w - 2 * pad, h: panel.h - 2 * pad };
    const headerH = inner.h * 0.18;
    return {
      photo: full,
      panel,
      header: { ...inner, h: headerH },
      grid: { ...inner, y: inner.y + headerH, h: inner.h - headerH },
    };
  }

  // photo-top
  const photoH = H * 0.55 - m;
  const headerY = m + photoH + m * 0.5;
  const headerH = H * 0.075;
  return {
    photo: { x: m, y: m, w: W - 2 * m, h: photoH },
    header: { x: m, y: headerY, w: W - 2 * m, h: headerH },
    grid: { x: m, y: headerY + headerH, w: W - 2 * m, h: H - m - headerY - headerH },
  };
}

/** 재단 여백까지 포함한 페이지 전체 */
export function fullPage(doc: CalendarDoc): Rect {
  const b = doc.paper.bleedMm;
  return { x: -b, y: -b, w: doc.paper.widthMm + 2 * b, h: doc.paper.heightMm + 2 * b };
}

/** 사진 프레임이 놓이는 영역. '페이지 전체' 프레임이면 레이아웃과 상관없이 페이지 전체. */
export function photoArea(doc: CalendarDoc, pageIndex: number): Rect {
  return frameOf(doc, pageIndex) === "page" ? fullPage(doc) : computeLayout(doc, pageIndex).photo;
}

/**
 * 손그림 격자(빈티지 저널, 손글씨 테마): 요일 머리 8% · 나머지는 날짜 칸.
 * 주 수(4~6)가 달라도 전체 높이는 같고 행 높이만 바뀐다.
 */
export function handdrawnGridGeometry(r: Rect, rows: number) {
  const headH = r.h * 0.08;
  const grid: Rect = { x: r.x, y: r.y + headH, w: r.w, h: r.h - headH };
  return { headH, grid, cellW: grid.w / 7, cellH: grid.h / rows };
}

/** 깔끔 테마 격자: 요일 머리 높이는 칸 폭에 맞춰 제한 */
export function cleanGridGeometry(r: Rect, rows: number) {
  const cellW = r.w / 7;
  const headH = Math.min(r.h * 0.09, cellW * 0.45);
  const grid: Rect = { x: r.x, y: r.y + headH, w: r.w, h: r.h - headH };
  return { headH, grid, cellW, cellH: grid.h / rows };
}

/** 날짜 칸들이 차지하는 영역(요일 머리 제외). 표지는 null. */
export function dateCellsArea(doc: CalendarDoc, pageIndex: number): Rect | null {
  const g = pageIndex === 0 ? undefined : computeLayout(doc, pageIndex).grid;
  if (!g) return null;
  return (THEMES[doc.theme].grid === "handdrawn" ? handdrawnGridGeometry(g, 1) : cleanGridGeometry(g, 1)).grid;
}

export interface Backdrop {
  rect: Rect;
  /** panel: 전면 사진 레이아웃의 판 / cells: '페이지 전체' 사진 위 날짜 칸만 가리는 판 */
  kind: "panel" | "cells";
}

/**
 * 달력 뒤에 까는 불투명 판.
 * '페이지 전체' 프레임이면 날짜 칸만 가리고 나머지(월 제목, 요일, 여백)는 투명하게 사진이 보인다.
 * transparentCells를 켜면 날짜 칸도 가리지 않는다.
 */
export function calendarBackdrop(doc: CalendarDoc, pageIndex: number): Backdrop | null {
  if (frameOf(doc, pageIndex) === "page") {
    if (doc.transparentCells) return null;
    const cells = dateCellsArea(doc, pageIndex);
    return cells ? { rect: cells, kind: "cells" } : null;
  }
  const panel = computeLayout(doc, pageIndex).panel;
  return panel ? { rect: panel, kind: "panel" } : null;
}

/** 한 페이지라도 '페이지 전체' 프레임을 쓰는지 */
export function usesPageFrame(doc: CalendarDoc) {
  return doc.photos.some((_, i) => frameOf(doc, i) === "page");
}

export function frameOf(doc: CalendarDoc, pageIndex: number): FrameShape {
  return doc.photos[pageIndex]?.frame ?? doc.frame;
}

/** 사진이 실제로 그려지는 위치(mm) */
export function photoPlacement(doc: CalendarDoc, pageIndex: number, imgW: number, imgH: number) {
  const slot = doc.photos[pageIndex];
  const box = shapeBox(frameOf(doc, pageIndex), photoArea(doc, pageIndex));
  const cover = Math.max(box.w / imgW, box.h / imgH);
  const s = cover * slot.scale;
  const w = imgW * s;
  const h = imgH * s;
  const cx = box.x + box.w / 2 + slot.offsetX * box.w;
  const cy = box.y + box.h / 2 + slot.offsetY * box.h;
  return { box, rect: { x: cx - w / 2, y: cy - h / 2, w, h } };
}

/** 원본 해상도 기준 실제 인쇄 DPI */
export function effectiveDpi(doc: CalendarDoc, pageIndex: number) {
  const id = doc.photos[pageIndex]?.imageId;
  const meta = id ? doc.images[id] : undefined;
  if (!meta) return null;
  const { rect } = photoPlacement(doc, pageIndex, meta.width, meta.height);
  return Math.round(meta.width / (rect.w / 25.4));
}

export function dpiLevel(dpi: number | null): "ok" | "warn" | "bad" | null {
  if (dpi == null) return null;
  if (dpi < 150) return "bad";
  if (dpi < 220) return "warn";
  return "ok";
}
