import { isoDate, lunarText, monthLabel, monthWeeks, toLunar, weekdayHeaders } from "./calendar";
import { framePath } from "./frames";
import { drawPaper, inkLine, rng } from "./handdrawn";
import { calendarBackdrop, cleanGridGeometry, computeLayout, frameOf, handdrawnGridGeometry, photoPlacement } from "./layout";
import { KOREAN_FALLBACK_FONT, THEMES, safeArea } from "./presets";
import type { CalendarDoc, Holiday, Rect } from "./types";

export interface RenderOptions {
  pxPerMm: number;
  /** imageId → 그릴 수 있는 이미지 (미리보기용 축소본 또는 원본) */
  images: Record<string, CanvasImageSource | undefined>;
  holidays: Map<string, Holiday[]>;
  /** 미리보기 전용 표시(빈 사진 안내, 재단선) */
  preview?: boolean;
}

type Ctx = CanvasRenderingContext2D;

export function pageSizePx(doc: CalendarDoc, pxPerMm: number) {
  const b = doc.paper.bleedMm;
  return {
    width: Math.round((doc.paper.widthMm + 2 * b) * pxPerMm),
    height: Math.round((doc.paper.heightMm + 2 * b) * pxPerMm),
  };
}

/** 페이지에 쓰이는 모든 웹폰트 */
export function docFonts(doc: CalendarDoc) {
  return [doc.fonts.title, doc.fonts.body, KOREAN_FALLBACK_FONT];
}

/** 영문 전용 폰트에 없는 한글은 KOREAN_FALLBACK_FONT로 그려진다 */
function font(weight: number, size: number, family: string) {
  return `${weight} ${size}px "${family}", "${KOREAN_FALLBACK_FONT}", "Noto Sans KR", sans-serif`;
}

/** 폭을 넘으면 글자 크기를 줄인다 */
function fitFont(ctx: Ctx, text: string, weight: number, size: number, family: string, maxW: number) {
  ctx.font = font(weight, size, family);
  const w = ctx.measureText(text).width;
  if (w > maxW) ctx.font = font(weight, (size * maxW) / w, family);
}

type Measure = Pick<CanvasRenderingContext2D, "measureText">;

/** 날짜 숫자 아래 보조 글자 크기. 너무 작아 인쇄에서 안 읽히지 않게 숫자 크기에 비례해서 정한다. */
export const SUB_TEXT_RATIO = {
  clean: { name: 0.45, lunar: 0.38 },
  handdrawn: { name: 0.55, lunar: 0.45 },
} as const;
export const LINE_HEIGHT = 1.15;

export function subTextSizes(numSize: number, grid: keyof typeof SUB_TEXT_RATIO) {
  const r = SUB_TEXT_RATIO[grid];
  return { name: numSize * r.name, lunar: numSize * r.lunar };
}

/** 폭에 맞춰 줄을 나눈다(한글은 글자 단위). maxLines를 넘으면 마지막 줄을 …으로 줄인다. */
export function wrapLines(ctx: Measure, text: string, maxW: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of text) {
    if (line && ctx.measureText(line + ch).width > maxW) {
      lines.push(line.trimEnd());
      line = ch === " " ? "" : ch;
      if (lines.length === maxLines) break;
    } else line += ch;
  }
  if (lines.length < maxLines && line) lines.push(line.trimEnd());
  const used = lines.join("").replace(/\s/g, "").length;
  if (used < text.replace(/\s/g, "").length) {
    lines[maxLines - 1] = truncate(ctx, lines[maxLines - 1], maxW);
  }
  return lines;
}

/** 끝에 …을 붙여 폭 안에 들어오게 자른다 */
function truncate(ctx: Measure, text: string, maxW: number) {
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}

export function renderPage(ctx: Ctx, doc: CalendarDoc, pageIndex: number, opts: RenderOptions) {
  const { pxPerMm } = opts;
  const W = doc.paper.widthMm;
  const H = doc.paper.heightMm;
  const b = doc.paper.bleedMm;
  const c = doc.colors;
  const theme = THEMES[doc.theme];
  const paper = theme.paper;
  const layout = computeLayout(doc, pageIndex);
  const seed = doc.year * 100 + pageIndex;
  const fullPage = { x: -b, y: -b, w: W + 2 * b, h: H + 2 * b };

  ctx.save();
  ctx.setTransform(pxPerMm, 0, 0, pxPerMm, b * pxPerMm, b * pxPerMm);
  if (paper) drawPaper(ctx, fullPage, c.background, c.line, seed);
  else {
    ctx.fillStyle = c.background;
    ctx.fillRect(fullPage.x, fullPage.y, fullPage.w, fullPage.h);
  }

  drawPhoto(ctx, doc, pageIndex, opts);

  const backdrop = calendarBackdrop(doc, pageIndex);
  if (backdrop) {
    if (paper) drawPaper(ctx, backdrop, c.background, c.line, seed + 50);
    else {
      ctx.fillStyle = c.background;
      ctx.fillRect(backdrop.x, backdrop.y, backdrop.w, backdrop.h);
    }
  }

  if (pageIndex === 0) drawCover(ctx, doc, layout.title!);
  else {
    drawHeader(ctx, doc, pageIndex, layout.header!);
    if (theme.grid === "handdrawn") drawHanddrawnGrid(ctx, doc, pageIndex, layout.grid!, opts.holidays);
    else drawCleanGrid(ctx, doc, pageIndex, layout.grid!, opts.holidays);
  }

  if (opts.preview && b > 0) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,0,90,0.8)";
    ctx.lineWidth = 1 / pxPerMm;
    ctx.setLineDash([4 / pxPerMm, 3 / pxPerMm]);
    ctx.strokeRect(0, 0, W, H);
    ctx.restore();
  }
  if (opts.preview) drawSafeAreaGuide(ctx, doc, pxPerMm);
  ctx.restore();
}

/** 편집 화면에서만: 기기 UI에 가려지는 위·아래를 회색 띠와 이름으로 보여준다 (내보내기에는 안 나옴) */
export function safeAreaBands(doc: CalendarDoc): { rect: Rect; label: string }[] {
  const s = safeArea(doc.paper);
  if (!s) return [];
  const W = doc.paper.widthMm;
  const H = doc.paper.heightMm;
  return [
    { rect: { x: 0, y: 0, w: W, h: s.topMm }, label: s.topLabel },
    { rect: { x: 0, y: H - s.bottomMm, w: W, h: s.bottomMm }, label: s.bottomLabel },
  ].filter((band) => band.rect.h > 0);
}

function drawSafeAreaGuide(ctx: Ctx, doc: CalendarDoc, pxPerMm: number) {
  const bands = safeAreaBands(doc);
  if (!bands.length) return;
  ctx.save();
  for (const { rect: r, label } of bands) {
    ctx.fillStyle = "rgba(60,60,70,0.16)";
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = "rgba(60,60,70,0.55)";
    ctx.lineWidth = 1 / pxPerMm;
    ctx.setLineDash([4 / pxPerMm, 3 / pxPerMm]);
    const edge = r.y === 0 ? r.y + r.h : r.y;
    ctx.beginPath();
    ctx.moveTo(r.x, edge);
    ctx.lineTo(r.x + r.w, edge);
    ctx.stroke();
    if (label) {
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(40,40,50,0.7)";
      ctx.font = font(500, Math.min(r.h * 0.22, r.w * 0.045), "sans-serif");
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2);
    }
  }
  ctx.restore();
}

/** close()된 ImageBitmap은 크기가 0이 되고 drawImage에서 예외가 난다 */
export function isDrawable(img: CanvasImageSource | undefined): img is CanvasImageSource {
  if (!img) return false;
  if (typeof ImageBitmap !== "undefined" && img instanceof ImageBitmap) return img.width > 0 && img.height > 0;
  return true;
}

function drawPhoto(ctx: Ctx, doc: CalendarDoc, pageIndex: number, opts: RenderOptions) {
  const slot = doc.photos[pageIndex];
  const meta = slot.imageId ? doc.images[slot.imageId] : undefined;
  const candidate = slot.imageId ? opts.images[slot.imageId] : undefined;
  const img = isDrawable(candidate) ? candidate : undefined;
  const { box, rect } = photoPlacement(doc, pageIndex, meta?.width ?? 1, meta?.height ?? 1);
  const path = new Path2D(framePath(frameOf(doc, pageIndex), box));

  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = THEMES[doc.theme].paper ? "#e2d9c6" : "#e8e6e1";
  ctx.fillRect(box.x, box.y, box.w, box.h);
  if (img && meta) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h);
  } else if (opts.preview) {
    ctx.fillStyle = "#9a978f";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = font(400, Math.min(box.w, box.h) * 0.07, "Noto Sans KR");
    ctx.fillText(meta ? "불러오는 중…" : "사진을 올려 주세요", box.x + box.w / 2, box.y + box.h / 2);
  }
  ctx.restore();
}

function drawCover(ctx: Ctx, doc: CalendarDoc, r: Rect) {
  const { title: tf, body: bf } = doc.fonts;
  const cx = r.x + r.w / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = doc.colors.accent;
  if (doc.cover.title.trim()) {
    fitFont(ctx, doc.cover.title, 700, r.h * 0.42, tf, r.w);
    ctx.fillText(doc.cover.title, cx, r.y + r.h * 0.38);
    ctx.fillStyle = doc.colors.muted;
    ctx.font = font(400, r.h * 0.2, bf);
    spacedText(ctx, String(doc.year), cx, r.y + r.h * 0.78, r.h * 0.2 * 0.5);
  } else {
    fitFont(ctx, String(doc.year), 700, r.h * 0.6, tf, r.w);
    ctx.fillText(String(doc.year), cx, r.y + r.h / 2);
  }
}

/** 자간을 넓혀 가운데 정렬. letterSpacing을 지원하지 않는 브라우저도 있어서 글자를 하나씩 그린다. */
function spacedText(ctx: Ctx, text: string, cx: number, y: number, gap: number) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, w) => a + w, 0) + gap * (chars.length - 1);
  const align = ctx.textAlign;
  ctx.textAlign = "left";
  let x = cx - total / 2;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x, y);
    x += widths[i] + gap;
  });
  ctx.textAlign = align;
}

/** 월 제목만 왼쪽에 크게. 연도와 보조 월 이름은 넣지 않는다(연도는 표지에). */
export function drawHeader(ctx: Ctx, doc: CalendarDoc, month: number, r: Rect) {
  const label = monthLabel(month, doc.monthLabel);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = doc.colors.accent;
  fitFont(ctx, label, 700, r.h * 0.7, doc.fonts.title, r.w);
  ctx.fillText(label, r.x, r.y + r.h * 0.78);
}

function dayColor(doc: CalendarDoc, dow: number, off: boolean) {
  const c = doc.colors;
  return off || dow === 0 ? c.sunday : dow === 6 ? c.saturday : c.text;
}

/** 날짜 칸 하나의 색. 커스텀 기념일 색이 요일·휴일 색보다 우선한다. */
export function dateStyle(doc: CalendarDoc, dow: number, hs: Holiday[]) {
  const off = hs.some((h) => h.isOff);
  const custom = hs.find((h) => h.textColor)?.textColor;
  return {
    number: custom ?? dayColor(doc, dow, off),
    name: custom ?? (off ? doc.colors.sunday : doc.colors.muted),
    bg: hs.find((h) => h.bgColor)?.bgColor,
  };
}

function holidayNames(hs: Holiday[]) {
  return [...new Set(hs.map((h) => h.name))].join(" · ");
}

function showLunar(doc: CalendarDoc, month: number, day: number) {
  if (doc.lunar === "off") return false;
  return doc.lunar === "all" || [1, 15].includes(toLunar(doc.year, month, day).day);
}

export function drawCleanGrid(ctx: Ctx, doc: CalendarDoc, month: number, r: Rect, holidays: Map<string, Holiday[]>) {
  const { body: bf } = doc.fonts;
  const c = doc.colors;
  const weeks = monthWeeks(doc.year, month, doc.weekStart);
  const headers = weekdayHeaders(doc.weekdayLabel, doc.weekStart);
  const { headH, cellW, cellH } = cleanGridGeometry(r, weeks.length);
  const pad = cellW * 0.1;
  const numSize = Math.min(cellH * 0.34, cellW * 0.36);
  // 세로선이 없는 격자라 요일과 날짜가 같은 세로축에 있어야 반듯해 보인다.
  // 요일은 칸 가운데, 날짜는 두 자리("00") 폭을 칸 가운데에 두고 그 안에서 오른쪽 정렬
  // → 두 자리 날짜는 요일 바로 아래, 한 자리 날짜는 일의 자리끼리 맞는다.
  const cx = (i: number) => r.x + i * cellW + cellW / 2;
  ctx.font = font(400, numSize, bf);
  const numHalf = ctx.measureText("00").width / 2;
  const rx = (i: number) => cx(i) + numHalf;

  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = font(700, cleanHeaderSize(headH, numSize), bf);
  headers.forEach(([label, dow], i) => {
    ctx.fillStyle = dayColor(doc, dow, false);
    ctx.fillText(label, cx(i), r.y + headH / 2);
  });

  ctx.strokeStyle = c.line;
  ctx.lineWidth = Math.max(0.15, cellH * 0.012);
  weeks.forEach((week, wi) => {
    const y = r.y + headH + wi * cellH;
    ctx.globalAlpha = 0.15;
    ctx.beginPath();
    ctx.moveTo(r.x, y);
    ctx.lineTo(r.x + r.w, y);
    ctx.stroke();
    ctx.globalAlpha = 1;

    week.forEach((day, di) => {
      if (!day) return;
      const x = r.x + di * cellW;
      const hs = holidays.get(isoDate(doc.year, month, day)) ?? [];
      const st = dateStyle(doc, headers[di][1], hs);

      if (st.bg) {
        const inset = Math.min(cellW, cellH) * 0.04;
        ctx.fillStyle = st.bg;
        ctx.beginPath();
        ctx.roundRect(x + inset, y + inset, cellW - 2 * inset, cellH - 2 * inset, Math.min(cellW, cellH) * 0.08);
        ctx.fill();
      }

      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillStyle = st.number;
      ctx.font = font(400, numSize, bf);
      ctx.fillText(String(day), rx(di), y + cellH * 0.12);

      if (doc.showHolidayNames && hs.length) {
        ctx.fillStyle = st.name;
        const size = subTextSizes(numSize, "clean").name;
        ctx.font = font(400, size, bf);
        ctx.textAlign = "center";
        wrapLines(ctx, holidayNames(hs), cellW - pad * 2, 2).forEach((l, i) =>
          ctx.fillText(l, cx(di), y + cellH * 0.12 + numSize * 1.12 + i * size * LINE_HEIGHT),
        );
      }
      if (showLunar(doc, month, day)) {
        ctx.textBaseline = "bottom";
        ctx.textAlign = "center";
        ctx.fillStyle = c.muted;
        ctx.font = font(400, subTextSizes(numSize, "clean").lunar, bf);
        ctx.fillText(lunarText(doc.year, month, day), cx(di), y + cellH * 0.94);
      }
    });
  });
  ctx.textAlign = "left";
}

/** 깔끔 테마 요일 글자 크기: 머리 높이 안에서, 날짜 숫자의 80%로 맞춘다(가로·좁은 페이지에서도 요일이 작아지지 않게) */
export function cleanHeaderSize(headH: number, numSize: number): number {
  return Math.min(headH * 0.62, numSize * 0.8);
}

/** 손그림 테마 요일 글자 크기: 머리 높이 안에서, 칸 폭을 넘지 않게(영문 세 글자 기준) */
export function handdrawnHeaderSize(headH: number, cellW: number): number {
  return Math.min(headH * 0.58, cellW * 0.3);
}

function drawHanddrawnGrid(ctx: Ctx, doc: CalendarDoc, month: number, r: Rect, holidays: Map<string, Holiday[]>) {
  const { body: bf } = doc.fonts;
  const c = doc.colors;
  const rand = rng(doc.year * 1000 + month * 7 + doc.weekStart);
  const weeks = monthWeeks(doc.year, month, doc.weekStart);
  const headers = weekdayHeaders(doc.weekdayLabel, doc.weekStart);

  const { headH, grid: g, cellW, cellH } = handdrawnGridGeometry(r, weeks.length);
  const unit = Math.min(cellW, cellH);
  const pad = unit * 0.1;
  const numSize = Math.min(cellH * 0.24, cellW * 0.28);

  // 요일: 굵은 손글씨, 기준선과 각도가 아주 조금씩 다르다
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = font(700, handdrawnHeaderSize(headH, cellW), bf);
  headers.forEach(([label, dow], i) => {
    ctx.save();
    ctx.translate(g.x + (i + 0.5) * cellW, r.y + headH * (0.5 + (rand() - 0.5) * 0.08));
    ctx.rotate((rand() - 0.5) * 0.035);
    ctx.fillStyle = dow === 0 ? c.sunday : c.line;
    ctx.fillText(label, 0, 0);
    ctx.restore();
  });

  // 기념일 배경색은 선 아래에 깔아서 손그림 선이 가려지지 않게 한다
  weeks.forEach((week, wi) =>
    week.forEach((day, di) => {
      if (!day) return;
      const bg = dateStyle(doc, headers[di][1], holidays.get(isoDate(doc.year, month, day)) ?? []).bg;
      if (!bg) return;
      ctx.fillStyle = bg;
      ctx.fillRect(g.x + di * cellW, g.y + wi * cellH, cellW, cellH);
    }),
  );

  // 손그림 격자: 바깥선은 조금 더 굵게, 선마다 잉크 농도가 다르다
  const lw = Math.max(0.22, unit * 0.018);
  const ink = { width: lw, wobble: unit * 0.012, overshoot: lw * 2.2 };
  ctx.save();
  ctx.fillStyle = c.line;
  for (let j = 0; j <= weeks.length; j++) {
    const outer = j === 0 || j === weeks.length;
    const y = g.y + j * cellH;
    ctx.globalAlpha = 0.8 + rand() * 0.2;
    inkLine(ctx, g.x, y, g.x + g.w, y, rand, { ...ink, width: outer ? lw * 1.5 : lw });
  }
  for (let i = 0; i <= 7; i++) {
    const outer = i === 0 || i === 7;
    const x = g.x + i * cellW;
    ctx.globalAlpha = 0.8 + rand() * 0.2;
    inkLine(ctx, x, g.y, x, g.y + g.h, rand, { ...ink, width: outer ? lw * 1.5 : lw });
  }
  ctx.restore();

  // 날짜: 오른쪽 위, 크기와 위치는 일정하게
  weeks.forEach((week, wi) => {
    const y = g.y + wi * cellH;
    week.forEach((day, di) => {
      if (!day) return;
      const x = g.x + di * cellW;
      const right = x + cellW - pad;
      const hs = holidays.get(isoDate(doc.year, month, day)) ?? [];
      const st = dateStyle(doc, headers[di][1], hs);

      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillStyle = st.number;
      ctx.font = font(700, numSize, bf);
      ctx.fillText(String(day), right, y + pad * 0.9);

      if (doc.showHolidayNames && hs.length) {
        ctx.fillStyle = st.name;
        const size = subTextSizes(numSize, "handdrawn").name;
        ctx.font = font(400, size, bf);
        wrapLines(ctx, holidayNames(hs), cellW - pad * 2, 2).forEach((l, i) =>
          ctx.fillText(l, right, y + pad * 0.9 + numSize * 1.1 + i * size * LINE_HEIGHT),
        );
      }
      if (showLunar(doc, month, day)) {
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = c.muted;
        ctx.font = font(400, subTextSizes(numSize, "handdrawn").lunar, bf);
        ctx.fillText(lunarText(doc.year, month, day), x + pad, y + cellH - pad * 0.7);
      }
    });
  });

}

/** 폰트를 미리 불러올 때 쓸, 페이지에 들어갈 수 있는 모든 글자 */
export function docText(doc: CalendarDoc, holidays: Holiday[]) {
  return [
    "0123456789.·…윤월일화수목금토 SUNMOTEWDHFRIA",
    "JanuaryFebruaryMarchAprilMayJuneJulyAugustSeptemberOctoberNovemberDecember",
    doc.cover.title,
    ...holidays.map((h) => h.name),
    ...doc.customHolidays.map((h) => h.name),
  ].join("");
}
