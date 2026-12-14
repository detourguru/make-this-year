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

  it("요일 머리 10%, 나머지는 전부 격자 (달력 아래 연도 자리 없음)", () => {
    const g = handdrawnGridGeometry(r, 5);
    expect(g.headH).toBeCloseTo(12);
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

describe("깔끔 테마 격자 정렬", () => {
  const recorder = () => {
    const calls: { text: string; x: number; align: string }[] = [];
    const ctx = {
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      globalAlpha: 1,
      textAlign: "left",
      textBaseline: "alphabetic",
      measureText: (t: string) => ({ width: [...t].length * 1 }),
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      fill() {},
      roundRect() {},
      fillText(this: { textAlign: string }, text: string, x: number) {
        calls.push({ text, x, align: this.textAlign });
      },
    };
    return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
  };
  // 좁은 휴대폰 배경 비율의 격자
  const r = { x: 4, y: 0, w: 70, h: 60 };
  const cellW = r.w / 7;

  const draw = async () => {
    const { drawCleanGrid } = await import("../render");
    const { ctx, calls } = recorder();
    // 2027년 5월: 5일 어린이날(이름 표시), 일요일 시작
    const d = { ...defaultDoc(), theme: "clean" as const, weekdayLabel: "ko" as const, year: 2027, weekStart: 0 as const, showHolidayNames: true };
    drawCleanGrid(ctx, d, 5, r, new Map([["2027-05-05", [h({ date: "2027-05-05", name: "어린이날", isOff: true })]]]));
    return calls;
  };

  it("요일 머리는 칸 가운데", async () => {
    const calls = await draw();
    const heads = calls.filter((c) => ["일", "월", "화", "수", "목", "금", "토"].includes(c.text));
    expect(heads).toHaveLength(7);
    heads.forEach((c, i) => {
      expect(c.align).toBe("center");
      expect(c.x).toBeCloseTo(r.x + i * cellW + cellW / 2);
    });
  });

  it("날짜는 요일과 같은 세로축: 두 자리 폭을 칸 가운데 두고 오른쪽 정렬", async () => {
    const calls = await draw();
    const dates = calls.filter((c) => /^\d+$/.test(c.text));
    expect(dates.length).toBe(31);
    expect(dates.every((c) => c.align === "right")).toBe(true);
    // 가짜 measureText는 글자당 1 → "00" 폭 2, 반폭 1
    const center = (col: number) => r.x + col * cellW + cellW / 2;
    const at = (d: string) => dates.find((c) => c.text === d)!.x;
    expect(at("1")).toBeCloseTo(center(6) + 1); // 2027-05-01 토요일
    expect(at("8")).toBeCloseTo(at("1")); // 같은 열은 같은 x (한 자리·두 자리 일의 자리 맞춤)
    expect(at("15")).toBeCloseTo(at("1"));
    expect(at("12")).toBeCloseTo(center(3) + 1);
    // 마지막 열도 오른쪽이 비지 않게 칸 가운데 근처
    expect(r.x + r.w - at("1")).toBeCloseTo(cellW / 2 - 1);
  });

  it("기념일 이름은 요일과 같은 가운데 축", async () => {
    const calls = await draw();
    const name = calls.find((c) => c.text.startsWith("어린이"))!;
    expect(name.align).toBe("center");
    expect(name.x).toBeCloseTo(r.x + 3 * cellW + cellW / 2); // 5일은 수요일
  });

  it("요일 글자는 날짜 숫자에 비례 (좁은 페이지에서도 너무 작아지지 않게)", async () => {
    const { cleanHeaderSize } = await import("../render");
    expect(cleanHeaderSize(100, 10)).toBeCloseTo(8);
    expect(cleanHeaderSize(5, 10)).toBeCloseTo(3.1);
  });
});

describe("요일 표기는 월 표기와 따로 고른다", () => {
  const heads = async (patch: Partial<ReturnType<typeof defaultDoc>>) => {
    const { drawCleanGrid } = await import("../render");
    const texts: string[] = [];
    const ctx = new Proxy({ measureText: (t: string) => ({ width: t.length }), fillText: (t: string) => texts.push(t) } as Record<string, unknown>, {
      get: (o, k) => (k in o ? o[k as string] : () => {}),
      set: () => true,
    });
    drawCleanGrid(ctx as unknown as CanvasRenderingContext2D, { ...defaultDoc(), year: 2027, weekStart: 0, ...patch }, 5, { x: 0, y: 0, w: 70, h: 60 }, new Map());
    return texts.slice(0, 7);
  };

  it("월은 한글이어도 요일은 영어로", async () => {
    expect(await heads({ monthLabel: "ko", weekdayLabel: "en" })).toEqual(["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]);
  });
  it("월은 영어여도 요일은 한글로", async () => {
    expect(await heads({ monthLabel: "en", weekdayLabel: "ko" })).toEqual(["일", "월", "화", "수", "목", "금", "토"]);
  });
});

describe("요일 머리 글자 크기", () => {
  it("A4 세로·가로 모두 요일 글자가 날짜 숫자의 70% 이상 (깔끔)", async () => {
    const { cleanHeaderSize } = await import("../render");
    const { computeLayout, cleanGridGeometry } = await import("../layout");
    for (const [w, hh] of [[210, 297], [297, 210]]) {
      const d = { ...defaultDoc(), paper: { ...defaultDoc().paper, widthMm: w, heightMm: hh } };
      const g = computeLayout(d, 1).grid!;
      const { headH, cellW, cellH } = cleanGridGeometry(g, 6);
      const num = Math.min(cellH * 0.34, cellW * 0.36);
      expect(cleanHeaderSize(headH, num) / num, `${w}x${hh}`).toBeGreaterThanOrEqual(0.7);
    }
  });

  it("손그림 테마 요일은 머리 높이와 칸 폭 안에서 커진다", async () => {
    const { handdrawnHeaderSize } = await import("../render");
    const { computeLayout } = await import("../layout");
    for (const [w, hh] of [[210, 297], [297, 210]]) {
      const d = { ...defaultDoc(), paper: { ...defaultDoc().paper, widthMm: w, heightMm: hh } };
      const g = computeLayout(d, 1).grid!;
      const { headH, cellW } = handdrawnGridGeometry(g, 6);
      expect(handdrawnHeaderSize(headH, cellW), `${w}x${hh}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(handdrawnHeaderSize(100, 10)).toBeCloseTo(3); // 좁은 칸이면 칸 폭이 한계
  });
});
