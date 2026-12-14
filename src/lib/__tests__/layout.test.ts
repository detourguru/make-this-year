import { describe, expect, it } from "vitest";
import { framePath, OVAL_RATIO, shapeBox } from "../frames";
import { rng } from "../handdrawn";
import { calendarBackdrop, computeLayout, dateCellsArea, handdrawnGridGeometry, usesPageFrame, dpiLevel, effectiveDpi, photoArea, photoPlacement } from "../layout";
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

describe("'페이지 전체' 프레임", () => {
  const docWith = (layout: CalendarDoc["layout"], frame: FrameShape = "page", bleed = 3): CalendarDoc => ({
    ...defaultDoc(),
    layout,
    frame,
    paper: { presetId: "a4", widthMm: 210, heightMm: 297, bleedMm: bleed },
  });
  const page = { x: -3, y: -3, w: 216, h: 303 };

  it("프레임 목록에 있다", () => {
    expect(FRAMES.find((f) => f.id === "page")?.label).toBe("페이지 전체");
  });

  it("어떤 레이아웃이든 사진 영역이 재단 여백까지 포함한 페이지 전체", () => {
    for (const l of LAYOUTS) {
      for (let i = 0; i <= 12; i++) expect(photoArea(docWith(l.id), i)).toEqual(page);
    }
  });

  it("다른 프레임은 레이아웃의 사진 영역을 그대로 쓴다", () => {
    const doc = docWith("photo-top", "rect");
    expect(photoArea(doc, 1)).toEqual(computeLayout(doc, 1).photo);
  });

  it("페이지별로만 켤 수도 있다", () => {
    const doc = docWith("photo-top", "rect");
    doc.photos[5] = { ...doc.photos[5], frame: "page" };
    expect(photoArea(doc, 5)).toEqual(page);
    expect(photoArea(doc, 4)).toEqual(computeLayout(doc, 4).photo);
  });

  it("사진이 페이지를 꽉 채우고, 넓게 인쇄되니 DPI가 낮아진다", () => {
    const withImage = (frame: FrameShape) => {
      const doc = docWith("photo-top", frame);
      doc.images = { img: { id: "img", name: "a.jpg", width: 4000, height: 6000 } };
      doc.photos[1] = { ...doc.photos[1], imageId: "img" };
      return doc;
    };
    const { rect } = photoPlacement(withImage("page"), 1, 4000, 6000);
    expect(rect.w).toBeGreaterThanOrEqual(page.w - 1e-9);
    expect(rect.h).toBeGreaterThanOrEqual(page.h - 1e-9);
    expect(effectiveDpi(withImage("page"), 1)!).toBeLessThan(effectiveDpi(withImage("rect"), 1)!);
  });

  it("'페이지 전체'면 날짜 칸만 불투명 판으로 가린다", () => {
    for (const l of LAYOUTS) {
      for (const theme of ["clean", "vintage"] as const) {
        const doc = { ...docWith(l.id), theme };
        const b = calendarBackdrop(doc, 1)!;
        expect(b.kind, `${l.id} ${theme}`).toBe("cells");
        expect(b.rect).toEqual(dateCellsArea(doc, 1));
      }
    }
  });

  it("날짜 칸 판은 월 제목과 요일 줄을 덮지 않는다(그쪽은 사진이 보인다)", () => {
    for (const theme of ["clean", "vintage", "handwriting"] as const) {
      const doc = { ...docWith("photo-top"), theme };
      const { header, grid } = computeLayout(doc, 1);
      const cells = calendarBackdrop(doc, 1)!.rect;
      expect(cells.y).toBeGreaterThan(grid!.y); // 요일 줄 아래부터
      expect(cells.y).toBeGreaterThanOrEqual(header!.y + header!.h);
      expect(cells.y + cells.h).toBeCloseTo(grid!.y + grid!.h); // 격자 끝까지
      expect(cells.x).toBe(grid!.x);
      expect(cells.w).toBe(grid!.w);
    }
  });

  it("손그림 테마는 손그림 격자와 같은 날짜 칸 영역을 쓴다", () => {
    const doc = { ...docWith("photo-top"), theme: "vintage" as const };
    expect(dateCellsArea(doc, 1)).toEqual(handdrawnGridGeometry(computeLayout(doc, 1).grid!, 5).grid);
  });

  it("표지에는 날짜가 없어서 판도 없다(전체 투명)", () => {
    expect(calendarBackdrop(docWith("photo-top"), 0)).toBeNull();
    expect(calendarBackdrop(docWith("full-bleed"), 0)).toBeNull();
  });

  it("다른 프레임의 전면 사진 레이아웃은 기존처럼 판(panel)이 있다", () => {
    const doc = docWith("full-bleed", "rect");
    expect(calendarBackdrop(doc, 1)).toEqual({ rect: computeLayout(doc, 1).panel, kind: "panel" });
  });

  it("판이 없는 레이아웃은 그대로 판이 없다", () => {
    expect(calendarBackdrop(docWith("photo-top", "rect"), 1)).toBeNull();
  });
});

describe("날짜 칸도 투명하게 옵션", () => {
  const doc = (patch: Partial<CalendarDoc> = {}): CalendarDoc => ({ ...defaultDoc(), frame: "page", ...patch });

  it("기본값은 꺼짐(날짜 칸 불투명)", () => {
    expect(defaultDoc().transparentCells).toBe(false);
    expect(calendarBackdrop(doc(), 1)?.kind).toBe("cells");
  });

  it("켜면 날짜 칸 판도 없어진다", () => {
    for (const layout of LAYOUTS) expect(calendarBackdrop(doc({ transparentCells: true, layout: layout.id }), 1)).toBeNull();
  });

  it("'페이지 전체'가 아닌 프레임에는 영향이 없다", () => {
    const d = doc({ frame: "rect", layout: "full-bleed", transparentCells: true });
    expect(calendarBackdrop(d, 1)?.kind).toBe("panel");
  });

  it("usesPageFrame: 기본 프레임이나 페이지별 프레임 중 하나라도 '페이지 전체'면 true", () => {
    expect(usesPageFrame({ ...defaultDoc(), frame: "rect" })).toBe(false);
    expect(usesPageFrame(doc())).toBe(true);
    const d = { ...defaultDoc(), frame: "rect" as const };
    d.photos = d.photos.map((p, i) => (i === 7 ? { ...p, frame: "page" as const } : p));
    expect(usesPageFrame(d)).toBe(true);
  });
});
