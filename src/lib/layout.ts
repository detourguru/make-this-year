import { shapeBox } from "./frames";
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

export function frameOf(doc: CalendarDoc, pageIndex: number): FrameShape {
  return doc.photos[pageIndex]?.frame ?? doc.frame;
}

/** 사진이 실제로 그려지는 위치(mm) */
export function photoPlacement(doc: CalendarDoc, pageIndex: number, imgW: number, imgH: number) {
  const slot = doc.photos[pageIndex];
  const box = shapeBox(frameOf(doc, pageIndex), computeLayout(doc, pageIndex).photo);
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
