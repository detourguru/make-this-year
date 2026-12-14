import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultDoc, THEMES } from "../presets";
import { dateStyle, handdrawnGridGeometry, isDrawable } from "../render";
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
