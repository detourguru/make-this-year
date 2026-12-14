import { describe, expect, it } from "vitest";
import { distance, pinchScale } from "../gesture";

describe("gesture", () => {
  it("두 점 사이 거리", () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("손가락 사이가 두 배로 벌어지면 두 배 확대", () => {
    expect(pinchScale(1, 100, 200, 0.3, 5)).toBe(2);
    expect(pinchScale(1.5, 100, 50, 0.3, 5)).toBe(0.75);
  });

  it("최소·최대로 제한", () => {
    expect(pinchScale(1, 100, 1000, 0.3, 5)).toBe(5);
    expect(pinchScale(1, 100, 1, 0.3, 5)).toBe(0.3);
  });

  it("시작 거리가 0이면 그대로", () => {
    expect(pinchScale(1.2, 0, 50, 0.3, 5)).toBe(1.2);
  });
});
