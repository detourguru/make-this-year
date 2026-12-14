import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultDoc, THEMES } from "../presets";
import { handdrawnGridGeometry } from "../layout";
import { dateStyle, docFonts, drawHeader, isDrawable, subTextSizes, wrapLines } from "../render";
import type { Holiday } from "../types";

const doc = defaultDoc();
const c = THEMES.vintage.colors;
const h = (patch: Partial<Holiday> = {}): Holiday => ({ date: "2027-04-01", name: "x", isOff: false, ...patch });

describe("dateStyle", () => {
  it("평일·일요일·토요일 기본 색", () => {
    expect(dateStyle(doc, 3, []).number).toBe(c.text);
    expect(dateStyle(doc, 0, []).number).toBe(c.sunday);
    expect(dateStyle(doc, 6, []).number).toBe(c.saturday);
  });

  it("휴일이면 일요일 색, 휴일 이름도 일요일 색", () => {
    const st = dateStyle(doc, 3, [h({ isOff: true })]);
    expect(st.number).toBe(c.sunday);
    expect(st.name).toBe(c.sunday);
  });

  it("휴일이 아닌 기념일 이름은 보조 글자색", () => {
    expect(dateStyle(doc, 3, [h()]).name).toBe(c.muted);
  });

  it("기념일 글자색이 요일·휴일 색보다 우선한다", () => {
    const st = dateStyle(doc, 0, [h({ isOff: true }), h({ textColor: "#00ff00" })]);
    expect(st.number).toBe("#00ff00");
    expect(st.name).toBe("#00ff00");
    expect(st.bg).toBeUndefined();
  });

  it("배경색은 글자색을 바꾸지 않는다", () => {
    const st = dateStyle(doc, 3, [h({ bgColor: "#ffeeaa" })]);
    expect(st.bg).toBe("#ffeeaa");
    expect(st.number).toBe(c.text);
  });
});

describe("handdrawnGridGeometry", () => {
  const r = { x: 10, y: 100, w: 190, h: 120 };

  it("요일 머리 8%, 나머지는 전부 격자 (달력 아래 연도 자리 없음)", () => {
    const g = handdrawnGridGeometry(r, 5);
    expect(g.headH).toBeCloseTo(9.6);
    expect(g.grid.y + g.grid.h).toBeCloseTo(r.y + r.h);
    expect(g.grid.w).toBe(r.w);
  });

  it("주 수가 달라도 전체 높이는 같고 행 높이만 바뀐다", () => {
    for (const rows of [4, 5, 6]) {
      const g = handdrawnGridGeometry(r, rows);
      expect(g.cellH * rows).toBeCloseTo(g.grid.h);
    }
  });
});

describe("달력 아래 연도 표시 기능 제거", () => {
  it("문서에 연도 표시 옵션이 없다", () => {
    expect("showYearFooter" in defaultDoc()).toBe(false);
  });
});

describe("isDrawable (닫힌 ImageBitmap 'detached' 오류 회귀)", () => {
  class FakeBitmap {
    constructor(
      public width: number,
      public height: number,
    ) {}
  }
  afterEach(() => vi.unstubAllGlobals());

  it("close()되어 크기가 0인 비트맵은 그리지 않는다", () => {
    vi.stubGlobal("ImageBitmap", FakeBitmap);
    expect(isDrawable(new FakeBitmap(0, 0) as unknown as ImageBitmap)).toBe(false);
    expect(isDrawable(new FakeBitmap(4000, 3000) as unknown as ImageBitmap)).toBe(true);
  });

  it("캔버스 같은 다른 이미지 소스는 그대로 그린다", () => {
    vi.stubGlobal("ImageBitmap", FakeBitmap);
    expect(isDrawable({ width: 10, height: 10 } as unknown as HTMLCanvasElement)).toBe(true);
    expect(isDrawable(undefined)).toBe(false);
  });
});

describe("날짜 아래 보조 글자 크기", () => {
  it("손그림 테마: A4 기준 기념일 이름이 2.5mm(약 7pt) 이상", () => {
    // A4 사진 위 레이아웃의 날짜 숫자 크기 ≈ 5.3mm
    const s = subTextSizes(5.3, "handdrawn");
    expect(s.name).toBeGreaterThanOrEqual(2.5);
    expect(s.lunar).toBeGreaterThanOrEqual(2.2);
  });

  it("이전보다 커졌다 (이름 0.42→0.55, 음력 0.36→0.45 / 깔끔 0.36→0.45, 0.32→0.38)", () => {
    expect(subTextSizes(10, "handdrawn")).toEqual({ name: 5.5, lunar: 4.5 });
    expect(subTextSizes(10, "clean").name).toBeCloseTo(4.5);
    expect(subTextSizes(10, "clean").lunar).toBeCloseTo(3.8);
  });

  it("이름이 음력보다 크고 숫자보다 작다", () => {
    for (const g of ["clean", "handdrawn"] as const) {
      const s = subTextSizes(10, g);
      expect(s.name).toBeGreaterThan(s.lunar);
      expect(s.name).toBeLessThan(10);
    }
  });
});

describe("wrapLines", () => {
  // 글자 하나 = 폭 1
  const ctx = { measureText: (t: string) => ({ width: [...t].length }) as TextMetrics };

  it("들어가면 한 줄", () => {
    expect(wrapLines(ctx, "어린이날", 10, 2)).toEqual(["어린이날"]);
  });

  it("넘치면 두 줄로 나누고 줄 앞뒤 공백을 지운다", () => {
    expect(wrapLines(ctx, "설날 연휴 · 엄마 생일", 7, 2)).toEqual(["설날 연휴 ·", "엄마 생일"]);
  });

  it("두 줄도 넘치면 마지막 줄 끝을 …으로 줄인다", () => {
    const lines = wrapLines(ctx, "가나다라마바사아자차카타파하", 5, 2);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("가나다라마");
    expect(lines[1].endsWith("…")).toBe(true);
    expect(ctx.measureText(lines[1]).width).toBeLessThanOrEqual(5);
  });

  it("딱 두 줄에 맞으면 …을 붙이지 않는다", () => {
    expect(wrapLines(ctx, "가나다라", 2, 2)).toEqual(["가나", "다라"]);
  });
});

describe("drawHeader (월 제목)", () => {
  /** fillText 호출만 기록하는 가짜 캔버스 */
  const recorder = () => {
    const texts: { text: string; x: number }[] = [];
    const ctx = {
      font: "",
      fillStyle: "",
      textAlign: "left",
      textBaseline: "alphabetic",
      measureText: (t: string) => ({ width: [...t].length * 5 }),
      fillText: (text: string, x: number) => texts.push({ text, x }),
    };
    return { ctx: ctx as unknown as CanvasRenderingContext2D, texts };
  };
  const r = { x: 10, y: 0, w: 190, h: 20 };

  it("월 제목 하나만 그린다: 오른쪽 연도·영문 월 이름 없음", () => {
    for (const monthLabel of ["ko", "en", "num"] as const) {
      const { ctx, texts } = recorder();
      drawHeader(ctx, { ...defaultDoc(), year: 2027, monthLabel }, 1, r);
      expect(texts.map((t) => t.text)).toEqual([{ ko: "1월", en: "January", num: "01" }[monthLabel]]);
      expect(texts.some((t) => t.text.includes("2027"))).toBe(false);
    }
  });

  it("월 제목은 왼쪽 끝에서 시작한다", () => {
    const { ctx, texts } = recorder();
    drawHeader(ctx, defaultDoc(), 3, r);
    expect(texts[0].x).toBe(r.x);
  });
});

describe("빈 칸 NOTES 라벨 기능 제거", () => {
  it("문서에 NOTES 옵션이 없다", () => {
    expect("showNotes" in defaultDoc()).toBe(false);
  });

  it("NOTES 라벨 전용 폰트를 더 불러오지 않는다", () => {
    for (const theme of ["clean", "vintage", "handwriting"] as const) {
      expect(docFonts({ ...defaultDoc(), theme })).not.toContain("Archivo Black");
    }
  });
});
