import { describe, expect, it } from "vitest";
import { defaultExportOptions, exportPxPerMm, hasOutput, pageFiles, pageIndexes, pageName, safeDpi } from "../export";
import { defaultDoc, PAPER_PRESETS, paperForPreset, swapOrientation, withPixels } from "../presets";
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

describe("화면 배경 크기 (정확한 픽셀)", () => {
  const screens = PAPER_PRESETS.filter((p) => p.px);

  it("iOS·Android 대표 기종과 노트북이 있다", () => {
    const byId = Object.fromEntries(screens.map((p) => [p.id, p.px]));
    expect(byId["iphone-pro"]).toEqual([1206, 2622]);
    expect(byId["galaxy-s25"]).toEqual([1080, 2340]);
    expect(byId["macbook-air-13"]).toEqual([2560, 1664]);
    expect(byId["laptop-fhd"]).toEqual([1920, 1080]);
  });

  it("고른 기기의 픽셀 그대로 내보낸다 (방향을 바꿔도)", () => {
    for (const p of screens) {
      for (const flip of [false, true]) {
        let paper = paperForPreset(p.id, defaultDoc().paper);
        if (flip) paper = swapOrientation(paper);
        const doc = { ...defaultDoc(), paper };
        const [w, h] = flip ? [p.px![1], p.px![0]] : p.px!;
        expect(pageSizePx(doc, exportPxPerMm(doc, 300)), `${p.id} flip=${flip}`).toEqual({ width: w, height: h });
        // DPI 선택과 상관없다
        expect(pageSizePx(doc, exportPxPerMm(doc, 150))).toEqual({ width: w, height: h });
      }
    }
  });

  it("화면 크기는 기기 고유 방향 그대로, 재단 여백 없음", () => {
    const landscape = { ...defaultDoc().paper, widthMm: 297, heightMm: 210, bleedMm: 3 };
    const phone = paperForPreset("galaxy-s25", landscape);
    expect(phone.heightMm).toBeGreaterThan(phone.widthMm);
    expect(phone.bleedMm).toBe(0);
    const laptop = paperForPreset("macbook-air-13", defaultDoc().paper);
    expect(laptop.widthMm).toBeGreaterThan(laptop.heightMm);
  });

  it("픽셀 직접 입력", () => {
    const paper = withPixels(defaultDoc().paper, 1440, 3120);
    expect(paper.presetId).toBe("custom-screen");
    expect(pageSizePx({ ...defaultDoc(), paper }, exportPxPerMm({ ...defaultDoc(), paper }, 300))).toEqual({ width: 1440, height: 3120 });
  });

  it("인쇄 크기로 돌아가면 픽셀 정보가 없어지고 DPI 기준으로 돌아간다", () => {
    const phone = paperForPreset("iphone-pro", defaultDoc().paper);
    const a4 = paperForPreset("a4", phone);
    expect(a4.pixels).toBeUndefined();
    expect(pageSizePx({ ...defaultDoc(), paper: a4 }, exportPxPerMm({ ...defaultDoc(), paper: a4 }, 300))).toEqual({ width: 2480, height: 3508 });
  });

  it("인쇄용 방향 유지 규칙은 그대로 (가로로 쓰던 중 A4 → 가로 A4)", () => {
    const landscape = { ...defaultDoc().paper, widthMm: 297, heightMm: 210 };
    expect(paperForPreset("a4", landscape)).toMatchObject({ widthMm: 297, heightMm: 210 });
  });
});

describe("PNG 내보내기", () => {
  it("페이지 이미지는 PNG", () => {
    expect(pageFiles(1)).toEqual({ png: "images/01-january.png", pdf: "pdf/01-january.pdf" });
  });

  it("기본 선택: 화면 배경은 PNG만, 인쇄용은 합본 PDF + PNG", () => {
    expect(defaultExportOptions({ ...defaultDoc(), paper: paperForPreset("iphone-pro", defaultDoc().paper) })).toMatchObject({
      pngs: true,
      combinedPdf: false,
      pagePdfs: false,
    });
    expect(defaultExportOptions(defaultDoc())).toMatchObject({ pngs: true, combinedPdf: true });
  });

  it("아무것도 안 고르면 내보낼 수 없다", () => {
    expect(hasOutput({ dpi: 300, combinedPdf: false, pagePdfs: false, pngs: false })).toBe(false);
    expect(hasOutput({ dpi: 300, combinedPdf: false, pagePdfs: false, pngs: true })).toBe(true);
  });
});
