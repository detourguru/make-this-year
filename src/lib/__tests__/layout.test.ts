import { describe, expect, it } from "vitest";
import { framePath, OVAL_RATIO, shapeBox } from "../frames";
import { rng } from "../handdrawn";
import { calendarBackdrop, cleanGridGeometry, computeLayout, dateCellsArea, handdrawnGridGeometry, usesPageFrame, dpiLevel, effectiveDpi, photoArea, photoPlacement } from "../layout";
import { applyTheme, defaultDoc, FRAMES, THEMES } from "../presets";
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

describe("computeLayout (사진 위 · 달력 아래)", () => {
  const sizes = [[210, 297], [297, 210], [100, 148]];
  const docOf = (w: number, h: number): CalendarDoc => ({ ...defaultDoc(), paper: { presetId: "custom", widthMm: w, heightMm: h, bleedMm: 3 } });

  it("사진·달력 영역이 재단선 안에 있다", () => {
    for (const [w, h] of sizes) {
      const doc = docOf(w, h);
      const trim = { x: 0, y: 0, w, h };
      for (let i = 0; i <= 12; i++) {
        const r = computeLayout(doc, i);
        for (const rect of [r.photo, r.header, r.grid, r.title]) {
          if (rect) expect(inside(rect, trim), `${w}x${h} page ${i}`).toBe(true);
        }
      }
    }
  });

  it("월 페이지: 사진이 위, 월 제목 · 격자가 차례로 아래에 겹치지 않게", () => {
    for (const [w, h] of sizes) {
      const { photo, header, grid } = computeLayout(docOf(w, h), 1);
      expect(photo.y + photo.h).toBeLessThanOrEqual(header!.y);
      expect(header!.y + header!.h).toBeLessThanOrEqual(grid!.y + 1e-9);
    }
  });

  it("표지: 사진 아래에 제목", () => {
    const { photo, title, grid } = computeLayout(docOf(210, 297), 0);
    expect(photo.y + photo.h).toBeLessThanOrEqual(title!.y + 1e-9);
    expect(grid).toBeUndefined();
  });

  it("레이아웃 선택 기능이 없다 (사진 위 · 달력 아래 하나뿐)", () => {
    expect("layout" in defaultDoc()).toBe(false);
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
  const docWith = (frame: FrameShape = "page", bleed = 3): CalendarDoc => ({
    ...defaultDoc(),
    frame,
    paper: { presetId: "a4", widthMm: 210, heightMm: 297, bleedMm: bleed },
  });
  const page = { x: -3, y: -3, w: 216, h: 303 };

  it("프레임 목록에 있다", () => {
    expect(FRAMES.find((f) => f.id === "page")?.label).toBe("페이지 전체");
  });

  it("모든 페이지에서 사진 영역이 재단 여백까지 포함한 페이지 전체", () => {
    for (let i = 0; i <= 12; i++) expect(photoArea(docWith(), i)).toEqual(page);
  });

  it("다른 프레임은 레이아웃의 사진 영역을 그대로 쓴다", () => {
    const doc = docWith("rect");
    expect(photoArea(doc, 1)).toEqual(computeLayout(doc, 1).photo);
  });

  it("페이지별로만 켤 수도 있다", () => {
    const doc = docWith("rect");
    doc.photos[5] = { ...doc.photos[5], frame: "page" };
    expect(photoArea(doc, 5)).toEqual(page);
    expect(photoArea(doc, 4)).toEqual(computeLayout(doc, 4).photo);
  });

  it("사진이 페이지를 꽉 채우고, 넓게 인쇄되니 DPI가 낮아진다", () => {
    const withImage = (frame: FrameShape) => {
      const doc = docWith(frame);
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
    for (const theme of ["clean", "vintage", "handwriting"] as const) {
      const doc = { ...docWith(), theme };
      expect(calendarBackdrop(doc, 1), theme).toEqual(dateCellsArea(doc, 1));
    }
  });

  it("날짜 칸 판은 월 제목과 요일 줄을 덮지 않는다(그쪽은 사진이 보인다)", () => {
    for (const theme of ["clean", "vintage", "handwriting"] as const) {
      const doc = { ...docWith(), theme };
      const { header, grid } = computeLayout(doc, 1);
      const cells = calendarBackdrop(doc, 1)!;
      expect(cells.y).toBeGreaterThan(grid!.y); // 요일 줄 아래부터
      expect(cells.y).toBeGreaterThanOrEqual(header!.y + header!.h);
      expect(cells.y + cells.h).toBeCloseTo(grid!.y + grid!.h); // 격자 끝까지
      expect(cells.x).toBe(grid!.x);
      expect(cells.w).toBe(grid!.w);
    }
  });

  it("손그림 테마는 손그림 격자와 같은 날짜 칸 영역을 쓴다", () => {
    const doc = { ...docWith(), theme: "vintage" as const };
    expect(dateCellsArea(doc, 1)).toEqual(handdrawnGridGeometry(computeLayout(doc, 1).grid!, 5).grid);
  });

  it("표지에는 날짜가 없어서 판도 없다(전체 투명)", () => {
    expect(calendarBackdrop(docWith(), 0)).toBeNull();
  });

  it("다른 프레임에는 판이 없다", () => {
    for (const f of FRAMES.filter((f) => f.id !== "page")) {
      for (let i = 0; i <= 12; i++) expect(calendarBackdrop(docWith(f.id), i)).toBeNull();
    }
  });
});

describe("날짜 칸도 투명하게 옵션", () => {
  const doc = (patch: Partial<CalendarDoc> = {}): CalendarDoc => ({ ...defaultDoc(), frame: "page", ...patch });

  it("기본값은 꺼짐(날짜 칸 불투명)", () => {
    expect(defaultDoc().transparentCells).toBe(false);
    expect(calendarBackdrop(doc(), 1)).toEqual(dateCellsArea(doc(), 1));
  });

  it("켜면 날짜 칸 판도 없어진다", () => {
    for (let i = 0; i <= 12; i++) expect(calendarBackdrop(doc({ transparentCells: true }), i)).toBeNull();
  });

  it("usesPageFrame: 기본 프레임이나 페이지별 프레임 중 하나라도 '페이지 전체'면 true", () => {
    expect(usesPageFrame({ ...defaultDoc(), frame: "rect" })).toBe(false);
    expect(usesPageFrame(doc())).toBe(true);
    const d = { ...defaultDoc(), frame: "rect" as const };
    d.photos = d.photos.map((p, i) => (i === 7 ? { ...p, frame: "page" as const } : p));
    expect(usesPageFrame(d)).toBe(true);
  });
});

describe("화면 배경은 바깥 여백이 좁다", () => {
  it("화면 배경 여백 비율이 인쇄보다 작고, 사진이 더 크게 들어간다", async () => {
    const { MARGIN_RATIO, pageMargin } = await import("../layout");
    const { paperForPreset } = await import("../presets");
    expect(MARGIN_RATIO.screen).toBeLessThan(MARGIN_RATIO.print);

    const phone = { ...defaultDoc(), paper: paperForPreset("iphone-pro", defaultDoc().paper) };
    // 같은 mm 크기의 인쇄용 종이와 비교
    const printSame: CalendarDoc = { ...phone, paper: { ...phone.paper, presetId: "custom", pixels: undefined } };
    expect(pageMargin(phone)).toBeCloseTo(phone.paper.widthMm * MARGIN_RATIO.screen);
    expect(pageMargin(printSame)).toBeCloseTo(phone.paper.widthMm * MARGIN_RATIO.print);

    for (const i of [0, 1, 12]) {
      const a = computeLayout(phone, i).photo;
      const b = computeLayout(printSame, i).photo;
      // 좌우 여백이 좁아 사진 폭이 넓다 (위아래는 기기 가림 영역 때문에 따로 줄어든다)
      expect(a.w).toBeGreaterThan(b.w);
      expect(a.x).toBeCloseTo(pageMargin(phone));
    }
  });

  it("인쇄용 여백은 그대로 (A4 짧은 변의 7%)", async () => {
    const { pageMargin } = await import("../layout");
    expect(pageMargin(defaultDoc())).toBeCloseTo(210 * 0.07);
  });
});

describe("요일 표기 기본값", () => {
  it("테마를 고르면 그 테마의 요일 표기로 맞춰진다 (빈티지·영어 / 깔끔·손글씨·한글)", () => {
    expect(defaultDoc().weekdayLabel).toBe("en");
    expect(applyTheme(defaultDoc(), "clean").weekdayLabel).toBe("ko");
    expect(applyTheme(defaultDoc(), "handwriting").weekdayLabel).toBe("ko");
    expect(applyTheme({ ...defaultDoc(), weekdayLabel: "ko" }, "vintage").weekdayLabel).toBe("en");
  });

  it("예전 문서는 예전에 보이던 요일 표기로 옮긴다", async () => {
    const { legacyWeekdayLabel } = await import("../store");
    expect(legacyWeekdayLabel({ theme: "vintage", monthLabel: "ko" })).toBe("en");
    expect(legacyWeekdayLabel({ theme: "clean", monthLabel: "ko" })).toBe("ko");
    expect(legacyWeekdayLabel({ theme: "clean", monthLabel: "num" })).toBe("en");
  });
});

describe("가로 페이지는 달력 칸을 키운다", () => {
  it("가로면 사진 비율이 작아지고 날짜 칸이 높아진다", async () => {
    const { photoRatio, PHOTO_RATIO } = await import("../layout");
    const portrait = defaultDoc();
    const landscape: CalendarDoc = { ...portrait, paper: { ...portrait.paper, widthMm: 297, heightMm: 210 } };
    expect(photoRatio(portrait)).toBe(PHOTO_RATIO.portrait);
    expect(photoRatio(landscape)).toBe(PHOTO_RATIO.landscape);

    const g = computeLayout(landscape, 1).grid!;
    // 6주짜리 달 칸 높이가 A4 가로에서 12mm 이상 (예전 비율이면 약 8.6mm)
    const { cellH } = cleanGridGeometry(g, 6);
    expect(cellH).toBeGreaterThan(12);
    // 그래도 레이아웃은 페이지 안에 다 들어간다
    expect(g.y + g.h).toBeLessThanOrEqual(210 + 1e-9);
  });

  it("세로 페이지는 그대로", () => {
    const p = computeLayout(defaultDoc(), 1).photo;
    expect(p.h).toBeCloseTo(297 * 0.55 - 210 * 0.07);
  });
});
