import { describe, expect, it } from "vitest";
import { framePath, OVAL_RATIO, shapeBox } from "../frames";
import { rng } from "../handdrawn";
import { computeLayout, dpiLevel, effectiveDpi, photoPlacement } from "../layout";
import { applyTheme, defaultDoc, FRAMES, LAYOUTS, THEMES } from "../presets";
import type { CalendarDoc, FrameShape, Rect } from "../types";

const inside = (inner: Rect, outer: Rect) =>
  inner.x >= outer.x - 1e-9 &&
  inner.y >= outer.y - 1e-9 &&
  inner.x + inner.w <= outer.x + outer.w + 1e-9 &&
  inner.y + inner.h <= outer.y + outer.h + 1e-9;

describe("shapeBox", () => {
  const areas: Rect[] = [
    { x: 0, y: 0, w: 180, h: 150 }, // A4 사진 위 영역 (정사각형에 가까움)
    { x: 0, y: 0, w: 80, h: 260 }, // 세로로 긴 영역
    { x: 10, y: 10, w: 100, h: 100 },
  ];

  it("타원은 영역 비율과 상관없이 1.5:1이라 원처럼 보이지 않는다", () => {
    for (const a of areas) {
      const b = shapeBox("oval", a);
      expect(Math.max(b.w, b.h) / Math.min(b.w, b.h)).toBeCloseTo(OVAL_RATIO);
      expect(inside(b, a)).toBe(true);
    }
  });

  it("타원은 영역의 긴 쪽 방향으로 눕는다", () => {
    const wide = shapeBox("oval", areas[0]);
    const tall = shapeBox("oval", areas[1]);
    expect(wide.w).toBeGreaterThan(wide.h);
    expect(tall.h).toBeGreaterThan(tall.w);
  });

  it("원·하트·별 등은 정사각형으로 가운데 정렬", () => {
    for (const s of ["circle", "heart", "star", "hexagon", "triangle"] as FrameShape[]) {
      const b = shapeBox(s, areas[0]);
      expect(b.w).toBe(b.h);
      expect(b.x + b.w / 2).toBeCloseTo(90);
    }
  });

  it("모든 프레임이 SVG path를 만든다", () => {
    for (const f of FRAMES) {
      const d = framePath(f.id, shapeBox(f.id, areas[0]));
      expect(d).toMatch(/^M/);
      expect(d).not.toContain("NaN");
    }
  });
});

describe("computeLayout", () => {
  it("모든 레이아웃에서 사진·달력 영역이 페이지 안에 있다", () => {
    for (const l of LAYOUTS) {
      for (const [w, h] of [[210, 297], [297, 210], [100, 148]]) {
        const doc: CalendarDoc = { ...defaultDoc(), layout: l.id, paper: { presetId: "custom", widthMm: w, heightMm: h, bleedMm: 3 } };
        const page = { x: -3, y: -3, w: w + 6, h: h + 6 };
        for (let i = 0; i <= 12; i++) {
          const r = computeLayout(doc, i);
          for (const rect of [r.photo, r.header, r.grid, r.title, r.panel]) {
            if (rect) expect(inside(rect, page), `${l.id} ${w}x${h} page ${i}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("사진 배치와 해상도", () => {
  const withPhoto = (scale: number, width = 4000, height = 3000): CalendarDoc => {
    const doc = defaultDoc();
    doc.images = { img: { id: "img", name: "a.jpg", width, height } };
    doc.photos[1] = { imageId: "img", scale, offsetX: 0, offsetY: 0, frame: null };
    return doc;
  };

  it("scale 1이면 프레임을 꽉 채운다(cover)", () => {
    const doc = withPhoto(1);
    const { box, rect } = photoPlacement(doc, 1, 4000, 3000);
    expect(rect.w).toBeGreaterThanOrEqual(box.w - 1e-9);
    expect(rect.h).toBeGreaterThanOrEqual(box.h - 1e-9);
    expect(Math.min(rect.w - box.w, rect.h - box.h)).toBeCloseTo(0);
  });

  it("확대하면 실제 인쇄 DPI가 떨어진다", () => {
    const base = effectiveDpi(withPhoto(1), 1)!;
    expect(effectiveDpi(withPhoto(2), 1)).toBeCloseTo(base / 2, -1);
  });

  it("DPI = 원본 픽셀 / 인쇄되는 인치", () => {
    const doc = withPhoto(1);
    const { rect } = photoPlacement(doc, 1, 4000, 3000);
    expect(effectiveDpi(doc, 1)).toBe(Math.round(4000 / (rect.w / 25.4)));
  });

  it("사진이 없으면 DPI도 없다", () => {
    expect(effectiveDpi(defaultDoc(), 1)).toBeNull();
  });

  it("dpiLevel 기준: 150 미만 부족, 220 미만 주의", () => {
    expect(dpiLevel(149)).toBe("bad");
    expect(dpiLevel(150)).toBe("warn");
    expect(dpiLevel(219)).toBe("warn");
    expect(dpiLevel(220)).toBe("ok");
    expect(dpiLevel(null)).toBeNull();
  });
});

describe("테마", () => {
  it("테마를 고르면 그 테마의 폰트·색상이 들어간다", () => {
    const doc = applyTheme({ ...defaultDoc(), colors: { ...defaultDoc().colors, background: "#000000" } }, "clean");
    expect(doc.theme).toBe("clean");
    expect(doc.fonts).toEqual(THEMES.clean.fonts);
    expect(doc.colors).toEqual(THEMES.clean.colors);
  });

  it("테마 색상을 복사해서 넣는다(원본 테마가 바뀌지 않음)", () => {
    const doc = applyTheme(defaultDoc(), "vintage");
    doc.colors.background = "#000000";
    expect(THEMES.vintage.colors.background).toBe("#F2EBDD");
  });
});

describe("rng", () => {
  it("같은 시드면 같은 수열이라 미리보기와 내보내기의 손그림 선이 같다", () => {
    const a = rng(42);
    const b = rng(42);
    const seqA = Array.from({ length: 50 }, a);
    expect(Array.from({ length: 50 }, b)).toEqual(seqA);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(Array.from({ length: 50 }, rng(43))).not.toEqual(seqA);
  });
});
