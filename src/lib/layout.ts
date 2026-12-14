import { shapeBox } from "./frames";
import { safeArea, THEMES } from "./presets";
import type { CalendarDoc, FrameShape, Rect } from "./types";

export interface PageLayout {
  /** 사진 프레임이 들어갈 영역 */
  photo: Rect;
  header?: Rect;
  grid?: Rect;
  /** 표지 제목 영역 */
  title?: Rect;
}

/** 바깥 여백 비율(짧은 변 기준). 화면 배경은 재단할 일이 없어서 좁게 잡아 사진을 크게 보여준다. */
export const MARGIN_RATIO = { print: 0.07, screen: 0.04 } as const;

export function pageMargin(doc: CalendarDoc): number {
  const { widthMm: W, heightMm: H, pixels } = doc.paper;
  return Math.min(W, H) * (pixels ? MARGIN_RATIO.screen : MARGIN_RATIO.print);
}

/**
 * 월 페이지에서 사진이 차지하는 높이 비율. 가로 페이지는 높이가 낮아 55%를 그대로 쓰면
 * 날짜 칸이 납작해지고 글씨가 너무 작아져서(A4 가로 기준 숫자 약 3mm) 달력에 높이를 더 준다.
 */
export const PHOTO_RATIO = { portrait: 0.55, landscape: 0.4 } as const;

export function photoRatio(doc: CalendarDoc): number {
  const c = contentArea(doc);
  return c.w > c.h ? PHOTO_RATIO.landscape : PHOTO_RATIO.portrait;
}

/**
 * 사진 프레임·달력을 놓는 영역. 인쇄용은 페이지 전체,
 * 화면 배경은 기기 UI(휴대폰 시계·카메라 버튼, 노트북 메뉴 막대·Dock)에 가리는 위·아래를 뺀 곳.
 */
export function contentArea(doc: CalendarDoc): Rect {
  const s = safeArea(doc.paper);
  const top = s?.topMm ?? 0;
  return { x: 0, y: top, w: doc.paper.widthMm, h: doc.paper.heightMm - top - (s?.bottomMm ?? 0) };
}

/** 사진 위 · 달력 아래 레이아웃. 모든 좌표는 mm, 재단선 왼쪽 위가 원점 */
export function computeLayout(doc: CalendarDoc, pageIndex: number): PageLayout {
  const { y: y0, w: W, h: H } = contentArea(doc);
  const m = pageMargin(doc);

  if (pageIndex === 0) {
    const titleH = H * 0.16;
    return {
      photo: { x: m, y: y0 + m, w: W - 2 * m, h: H - 2 * m - titleH },
      title: { x: m, y: y0 + H - m - titleH, w: W - 2 * m, h: titleH },
    };
  }

  const photoH = H * photoRatio(doc) - m;
  const headerY = y0 + m + photoH + m * 0.5;
  const headerH = H * 0.075;
  return {
    photo: { x: m, y: y0 + m, w: W - 2 * m, h: photoH },
    header: { x: m, y: headerY, w: W - 2 * m, h: headerH },
    grid: { x: m, y: headerY + headerH, w: W - 2 * m, h: y0 + H - m - headerY - headerH },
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
 * 손그림 격자(빈티지 저널, 손글씨 테마): 요일 머리 10% · 나머지는 날짜 칸.
 * 주 수(4~6)가 달라도 전체 높이는 같고 행 높이만 바뀐다.
 */
export function handdrawnGridGeometry(r: Rect, rows: number) {
  const headH = r.h * 0.1;
  const grid: Rect = { x: r.x, y: r.y + headH, w: r.w, h: r.h - headH };
  return { headH, grid, cellW: grid.w / 7, cellH: grid.h / rows };
}

/** 깔끔 테마 격자: 요일 머리 높이는 칸 폭에 맞춰 제한 */
export function cleanGridGeometry(r: Rect, rows: number) {
  const cellW = r.w / 7;
  const headH = Math.min(r.h * 0.12, cellW * 0.45);
  const grid: Rect = { x: r.x, y: r.y + headH, w: r.w, h: r.h - headH };
  return { headH, grid, cellW, cellH: grid.h / rows };
}

/** 날짜 칸들이 차지하는 영역(요일 머리 제외). 표지는 null. */
export function dateCellsArea(doc: CalendarDoc, pageIndex: number): Rect | null {
  const g = pageIndex === 0 ? undefined : computeLayout(doc, pageIndex).grid;
  if (!g) return null;
  return (THEMES[doc.theme].grid === "handdrawn" ? handdrawnGridGeometry(g, 1) : cleanGridGeometry(g, 1)).grid;
}

/**
 * 달력 뒤에 까는 불투명 판: '페이지 전체' 프레임일 때 날짜 칸만 가린다.
 * 나머지(월 제목, 요일, 여백, 표지)는 투명하게 사진이 보이고, transparentCells를 켜면 날짜 칸도 가리지 않는다.
 */
export function calendarBackdrop(doc: CalendarDoc, pageIndex: number): Rect | null {
  if (frameOf(doc, pageIndex) !== "page" || doc.transparentCells) return null;
  return dateCellsArea(doc, pageIndex);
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
