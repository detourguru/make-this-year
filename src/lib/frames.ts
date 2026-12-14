import type { FrameShape, Rect } from "./types";

/** 정비율로 그려야 자연스러운 도형 */
const SQUARE_SHAPES: FrameShape[] = ["circle", "triangle", "heart", "star", "hexagon"];

/** 프레임 영역 안에서 도형이 실제로 차지하는 박스 */
/** 타원의 긴 변 : 짧은 변 */
export const OVAL_RATIO = 1.5;

export function shapeBox(shape: FrameShape, area: Rect): Rect {
  if (shape === "oval") {
    // 영역 비율을 그대로 따르면 정사각형에 가까운 영역에서 원처럼 보여서, 비율을 고정하고 긴 쪽 방향으로 눕힌다
    const wide = area.w >= area.h;
    const long = wide ? Math.min(area.w, area.h * OVAL_RATIO) : Math.min(area.h, area.w * OVAL_RATIO);
    const w = wide ? long : long / OVAL_RATIO;
    const h = wide ? long / OVAL_RATIO : long;
    return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
  }
  if (!SQUARE_SHAPES.includes(shape)) return area;
  const s = Math.min(area.w, area.h);
  return { x: area.x + (area.w - s) / 2, y: area.y + (area.h - s) / 2, w: s, h: s };
}

function poly(b: Rect, pts: [number, number][]) {
  return (
    pts.map(([u, v], i) => `${i ? "L" : "M"}${b.x + u * b.w} ${b.y + v * b.h}`).join(" ") + " Z"
  );
}

/** SVG path 문자열. 캔버스(Path2D)와 아이콘(SVG)에서 같이 쓴다. b는 shapeBox 결과. */
export function framePath(shape: FrameShape, b: Rect): string {
  const { x, y, w, h } = b;
  switch (shape) {
    case "rect":
    case "page":
      return `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
    case "rounded": {
      const r = Math.min(w, h) * 0.08;
      return `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`;
    }
    case "circle":
    case "oval": {
      const rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
      return `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    }
    case "triangle":
      return poly(b, [[0.5, 0.03], [1, 0.95], [0, 0.95]]);
    case "hexagon":
      return poly(b, [[0.5, 0], [0.94, 0.25], [0.94, 0.75], [0.5, 1], [0.06, 0.75], [0.06, 0.25]]);
    case "star": {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.22 : 0.5;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        pts.push([0.5 + r * Math.cos(a), 0.53 + r * Math.sin(a)]);
      }
      return poly(b, pts);
    }
    case "heart": {
      const p = (u: number, v: number) => `${x + u * w} ${y + v * h}`;
      return `M${p(0.5, 0.96)} C${p(0.16, 0.72)} ${p(0, 0.52)} ${p(0, 0.31)} C${p(0, 0.12)} ${p(0.14, 0.02)} ${p(0.29, 0.02)} C${p(0.4, 0.02)} ${p(0.48, 0.09)} ${p(0.5, 0.18)} C${p(0.52, 0.09)} ${p(0.6, 0.02)} ${p(0.71, 0.02)} C${p(0.86, 0.02)} ${p(1, 0.12)} ${p(1, 0.31)} C${p(1, 0.52)} ${p(0.84, 0.72)} ${p(0.5, 0.96)} Z`;
    }
    case "arch": {
      const r = Math.min(w / 2, h);
      return `M${x} ${y + h} V${y + r} A${w / 2} ${r} 0 0 1 ${x + w} ${y + r} V${y + h} Z`;
    }
  }
}
