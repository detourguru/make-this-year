import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "..", "globals.css"), "utf8");

describe("iOS 입력 칸 자동 확대 방지", () => {
  const block = css.slice(css.indexOf("@media (pointer: coarse)"));

  it("터치 기기에서 입력 칸·선택 상자·텍스트 영역 글자를 16px 이상으로", () => {
    expect(block).not.toBe("");
    for (const sel of ["input", "select", "textarea"]) expect(block).toContain(sel);
    const size = Number(/font-size:\s*(\d+)px\s*!important/.exec(block)?.[1]);
    expect(size).toBeGreaterThanOrEqual(16);
  });

  it("체크박스·라디오·슬라이더·색 선택은 건드리지 않는다", () => {
    for (const t of ["checkbox", "radio", "range", "color"]) expect(block).toContain(`[type="${t}"]`);
  });

  it("사용자 확대(핀치)는 막지 않는다: maximum-scale / user-scalable 설정 없음", () => {
    const layout = readFileSync(join(__dirname, "..", "layout.tsx"), "utf8");
    expect(layout).not.toMatch(/maximumScale|maximum-scale|userScalable|user-scalable/);
  });
});
