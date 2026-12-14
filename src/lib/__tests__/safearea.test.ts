import { describe, expect, it } from "vitest";
import { computeLayout, contentArea, photoArea } from "../layout";
import { applyTheme, defaultDoc, LAPTOP_SAFE, MAC_SAFE, PAPER_PRESETS, paperForPreset, PHONE_SAFE, safeArea, swapOrientation, withPixels } from "../presets";
import { renderPage, safeAreaBands } from "../render";
import type { CalendarDoc } from "../types";

const docFor = (id: string): CalendarDoc => ({ ...defaultDoc(), paper: paperForPreset(id, defaultDoc().paper) });

describe("기기 화면 가림 영역", () => {
  it("인쇄용은 가림 영역이 없고 레이아웃도 그대로", () => {
    expect(safeArea(defaultDoc().paper)).toBeNull();
    expect(contentArea(defaultDoc())).toEqual({ x: 0, y: 0, w: 210, h: 297 });
    expect(safeAreaBands(defaultDoc())).toEqual([]);
  });

  it("휴대폰은 위 시계·위젯, 아래 손전등·카메라 버튼", () => {
    for (const id of ["iphone-pro", "galaxy-s25"]) {
      const s = safeArea(docFor(id).paper)!;
      expect(s.top, id).toBeGreaterThanOrEqual(0.2);
      expect(s.bottom, id).toBeGreaterThanOrEqual(0.1);
      expect(s.topLabel).toContain("시계");
    }
    expect(safeArea(docFor("iphone-pro").paper)!.bottomLabel).toContain("카메라");
  });

  it("노트북은 아래 Dock(맥은 위 메뉴 막대도)", () => {
    expect(safeArea(docFor("macbook-air-13").paper)).toMatchObject({ top: MAC_SAFE.top, bottom: MAC_SAFE.bottom, bottomLabel: "Dock" });
    const fhd = safeArea(docFor("laptop-fhd").paper)!;
    expect(fhd.bottom).toBeGreaterThan(0);
    expect(fhd.bottomLabel).toContain("Dock");
  });

  it("모든 화면 프리셋에 가림 영역이 정해져 있다", () => {
    for (const p of PAPER_PRESETS.filter((x) => x.px)) expect(p.safe, p.id).toBeDefined();
  });

  it("직접 입력이나 방향을 돌린 화면은 세로=휴대폰, 가로=노트북 기준", () => {
    expect(safeArea(withPixels(defaultDoc().paper, 1440, 3120))).toMatchObject({ top: PHONE_SAFE.top, bottom: PHONE_SAFE.bottom });
    expect(safeArea(withPixels(defaultDoc().paper, 3024, 1964))).toMatchObject({ top: LAPTOP_SAFE.top, bottom: LAPTOP_SAFE.bottom });
    expect(safeArea(swapOrientation(docFor("iphone-pro").paper))).toMatchObject({ bottom: LAPTOP_SAFE.bottom });
    expect(safeArea(swapOrientation(docFor("macbook-air-13").paper))).toMatchObject({ top: PHONE_SAFE.top });
  });
});

describe("화면 배경 레이아웃은 가림 영역을 피한다", () => {
  const ids = PAPER_PRESETS.filter((p) => p.px).map((p) => p.id);

  it("사진 프레임·월 제목·달력이 모두 가림 영역 사이에 들어간다 (표지 포함)", () => {
    for (const id of ids) {
      const doc = docFor(id);
      const s = safeArea(doc.paper)!;
      const H = doc.paper.heightMm;
      for (const i of [0, 1, 12]) {
        const l = computeLayout(doc, i);
        const rects = [l.photo, l.header, l.grid, l.title].filter(Boolean);
        for (const r of rects) {
          expect(r!.y, `${id} p${i} top`).toBeGreaterThanOrEqual(s.topMm - 1e-9);
          expect(r!.y + r!.h, `${id} p${i} bottom`).toBeLessThanOrEqual(H - s.bottomMm + 1e-9);
          expect(r!.h, `${id} p${i} h`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("휴대폰은 가림 영역을 빼도 세로 비율 레이아웃(사진 55%)", () => {
    const doc = docFor("iphone-pro");
    const c = contentArea(doc);
    expect(c.h).toBeGreaterThan(c.w);
    const l = computeLayout(doc, 1);
    expect(l.photo.h).toBeCloseTo(c.h * 0.55 - l.photo.x);
  });

  it("'페이지 전체' 프레임 사진은 가림 영역까지 화면 전체를 덮는다", () => {
    const doc = { ...docFor("iphone-pro"), frame: "page" as const };
    const r = photoArea(doc, 1);
    expect(r.x).toBeCloseTo(0);
    expect(r.y).toBeCloseTo(0);
    expect(r.w).toBeCloseTo(doc.paper.widthMm);
    expect(r.h).toBeCloseTo(doc.paper.heightMm);
  });
});

describe("가림 영역 안내는 편집 화면에서만", () => {
  const recorder = () => {
    const texts: string[] = [];
    const ctx = new Proxy({ measureText: (t: string) => ({ width: t.length }), fillText: (t: string) => texts.push(t) } as Record<string, unknown>, {
      get: (o, k) => (k in o ? o[k as string] : () => {}),
      set: () => true,
    });
    return { ctx: ctx as unknown as CanvasRenderingContext2D, texts };
  };

  it("미리보기에는 띠 이름이 그려지고, 내보내기에는 안 그려진다", () => {
    globalThis.Path2D ??= class {} as never; // 프레임 모양 클립용, node에는 없다
    // 깔끔 테마: 종이 결 텍스처(document 필요) 없이 그린다
    const doc = applyTheme(docFor("iphone-pro"), "clean");
    const opts = { pxPerMm: 1, images: {}, holidays: new Map() };
    const a = recorder();
    renderPage(a.ctx, doc, 1, { ...opts, preview: true });
    expect(a.texts).toEqual(expect.arrayContaining(["시계·위젯", "손전등·카메라 버튼"]));
    const b = recorder();
    renderPage(b.ctx, doc, 1, { ...opts, preview: false });
    expect(b.texts).not.toContain("시계·위젯");
  });

  it("띠 위치: 위는 0부터, 아래는 화면 끝까지", () => {
    const doc = docFor("macbook-air-13");
    const [top, bottom] = safeAreaBands(doc);
    expect(top.rect.y).toBe(0);
    expect(bottom.rect.y + bottom.rect.h).toBeCloseTo(doc.paper.heightMm);
    expect(bottom.label).toBe("Dock");
  });
});
