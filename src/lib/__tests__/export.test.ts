import { describe, expect, it } from "vitest";
import { pageIndexes, pageName, safeDpi } from "../export";
import { defaultDoc } from "../presets";
import { pageSizePx } from "../render";
import type { CalendarDoc } from "../types";

const paper = (w: number, h: number, bleed = 0): CalendarDoc => ({
  ...defaultDoc(),
  paper: { presetId: "custom", widthMm: w, heightMm: h, bleedMm: bleed },
});

describe("pageIndexes / pageName", () => {
  it("표지를 켜면 13페이지, 끄면 12페이지", () => {
    const doc = defaultDoc();
    expect(pageIndexes({ ...doc, cover: { enabled: true, title: "" } })).toHaveLength(13);
    expect(pageIndexes({ ...doc, cover: { enabled: false, title: "" } })).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
  });

  it("파일 이름", () => {
    expect(pageName(0)).toBe("00-cover");
    expect(pageName(1)).toBe("01-january");
    expect(pageName(12)).toBe("12-december");
  });
});

describe("pageSizePx", () => {
  it("A4 300DPI는 2480×3508px", () => {
    expect(pageSizePx(paper(210, 297), 300 / 25.4)).toEqual({ width: 2480, height: 3508 });
  });

  it("재단 여백만큼 커진다", () => {
    const { width } = pageSizePx(paper(210, 297, 3), 300 / 25.4);
    expect(width).toBe(Math.round(216 * (300 / 25.4)));
  });
});

describe("safeDpi", () => {
  it("A4는 300DPI 그대로", () => {
    expect(safeDpi(paper(210, 297), 300)).toBe(300);
  });

  it("A3 + 재단 여백은 캔버스 한계 안으로 낮춘다", () => {
    const doc = paper(297, 420, 3);
    const dpi = safeDpi(doc, 300);
    expect(dpi).toBeLessThan(300);
    const { width, height } = pageSizePx(doc, dpi / 25.4);
    expect(width * height).toBeLessThanOrEqual(16_000_000);
  });
});
