import type { Rect } from "./types";

const TAU = Math.PI * 2;

/** 시드 고정 난수(mulberry32). 미리보기와 내보내기에서 같은 선이 나와야 해서 Math.random을 쓰지 않는다. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface InkOptions {
  width: number;
  /** 선이 옆으로 흔들리는 정도(mm) */
  wobble: number;
  /** 교차점을 넘거나 못 미치는 정도(mm) */
  overshoot: number;
}

/**
 * 손으로 그은 잉크 선. 낮은 주파수로 살짝 휘고, 굵기가 조금씩 변하고, 양 끝은 가늘어진다.
 * stroke가 아니라 폭이 변하는 리본 모양을 채워서 그린다.
 */
export function inkLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rand: () => number,
  { width, wobble, overshoot }: InkOptions,
) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (!len) return;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const nx = -uy;
  const ny = ux;

  const s0 = -(rand() * 1.4 - 0.4) * overshoot;
  const s1 = len + (rand() * 1.4 - 0.4) * overshoot;
  const t0 = (rand() - 0.5) * wobble * 2;
  const t1 = (rand() - 0.5) * wobble * 2;
  const a1 = wobble * (0.5 + rand() * 0.5);
  const a2 = wobble * 0.3;
  const f1 = 0.6 + rand() * 1.6;
  const f2 = 3 + rand() * 4;
  const p1 = rand() * TAU;
  const p2 = rand() * TAU;
  const wp = rand() * TAU;
  const wf = 1.5 + rand() * 2.5;
  const wBase = width * (0.85 + rand() * 0.3);

  const n = Math.max(10, Math.ceil((s1 - s0) / 1));
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const s = s0 + (s1 - s0) * u;
    const off = t0 + (t1 - t0) * u + a1 * Math.sin(TAU * f1 * u + p1) + a2 * Math.sin(TAU * f2 * u + p2);
    const taper = Math.min(1, Math.min(u, 1 - u) * 14 + 0.3);
    const w = wBase * (0.82 + 0.18 * Math.sin(TAU * wf * u + wp) + 0.08 * (rand() - 0.5)) * taper;
    const cx = x1 + ux * s + nx * off;
    const cy = y1 + uy * s + ny * off;
    left.push([cx + (nx * w) / 2, cy + (ny * w) / 2]);
    right.push([cx - (nx * w) / 2, cy - (ny * w) / 2]);
  }

  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (const [x, y] of left) ctx.lineTo(x, y);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fill();
}

const TILE_PX = 256;
/** 결 타일 하나가 덮는 실제 크기. 300DPI에서 거의 1:1이 되도록 잡았다. */
const TILE_MM = 22;
let grainTile: HTMLCanvasElement | null = null;

function grain() {
  if (grainTile) return grainTile;
  const c = document.createElement("canvas");
  c.width = c.height = TILE_PX;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(TILE_PX, TILE_PX);
  const rand = rng(1987);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rand();
    const light = v > 0.82;
    img.data[i] = light ? 255 : 60;
    img.data[i + 1] = light ? 252 : 45;
    img.data[i + 2] = light ? 240 : 25;
    img.data[i + 3] = light ? (v - 0.82) * 160 : v * 22;
  }
  ctx.putImageData(img, 0, 0);
  grainTile = c;
  return c;
}

/** 살짝 바랜 미색 종이: 바탕색 + 미세한 결 + 고르지 않은 톤 + 섬유 + 작은 잉크 점 */
export function drawPaper(ctx: CanvasRenderingContext2D, r: Rect, color: string, ink: string, seed: number) {
  const rand = rng(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();

  ctx.fillStyle = color;
  ctx.fillRect(r.x, r.y, r.w, r.h);

  const pattern = ctx.createPattern(grain(), "repeat");
  if (pattern) {
    pattern.setTransform(new DOMMatrix().translate(r.x, r.y).scale(TILE_MM / TILE_PX));
    ctx.fillStyle = pattern;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }

  // 고르지 않은 종이 톤
  const area = r.w * r.h;
  for (let i = 0; i < 5; i++) {
    const cx = r.x + rand() * r.w;
    const cy = r.y + rand() * r.h;
    const rad = Math.max(r.w, r.h) * (0.2 + rand() * 0.35);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const dark = rand() > 0.4;
    g.addColorStop(0, dark ? "rgba(120,90,40,0.045)" : "rgba(255,252,240,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }

  // 종이 섬유
  ctx.strokeStyle = "rgb(110,85,50)";
  ctx.lineWidth = 0.06;
  for (let i = 0, n = Math.round(area / 260); i < n; i++) {
    const x = r.x + rand() * r.w;
    const y = r.y + rand() * r.h;
    const a = rand() * TAU;
    const l = 0.6 + rand() * 2.2;
    ctx.globalAlpha = 0.05 + rand() * 0.07;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(a) * l * 0.5 + (rand() - 0.5) * 0.6,
      y + Math.sin(a) * l * 0.5 + (rand() - 0.5) * 0.6,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
    );
    ctx.stroke();
  }

  // 인쇄 얼룩 같은 작은 점
  ctx.fillStyle = ink;
  for (let i = 0, n = Math.round(area / 420); i < n; i++) {
    ctx.globalAlpha = 0.06 + rand() * 0.16;
    ctx.beginPath();
    ctx.arc(r.x + rand() * r.w, r.y + rand() * r.h, 0.04 + rand() * rand() * 0.22, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
