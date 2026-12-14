import KoreanLunarCalendar from "korean-lunar-calendar";
import { MONTH_NAMES_EN } from "./presets";
import type { MonthLabelStyle } from "./types";

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function isoDate(y: number, m: number, d: number) {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

/** 주 단위 배열. 달에 속하지 않는 칸은 null. */
export function monthWeeks(year: number, month: number, weekStart: 0 | 1): (number | null)[][] {
  const first = new Date(year, month - 1, 1).getDay();
  const lead = (first - weekStart + 7) % 7;
  const total = daysInMonth(year, month);
  const cells: (number | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];
const WEEKDAYS_EN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** 화면 순서대로 [라벨, 실제 요일(0=일)] */
export function weekdayHeaders(style: MonthLabelStyle, weekStart: 0 | 1): [string, number][] {
  const names = style === "ko" ? WEEKDAYS_KO : WEEKDAYS_EN;
  return Array.from({ length: 7 }, (_, i) => {
    const dow = (i + weekStart) % 7;
    return [names[dow], dow];
  });
}

export function monthLabel(month: number, style: MonthLabelStyle) {
  if (style === "ko") return `${month}월`;
  if (style === "en") return MONTH_NAMES_EN[month - 1];
  return pad2(month);
}

/** 보조 표기: 한글/숫자일 땐 영문, 영문일 땐 숫자 */
export function monthSubLabel(month: number, style: MonthLabelStyle) {
  if (style === "en") return pad2(month);
  return MONTH_NAMES_EN[month - 1];
}

const lunarCal = new KoreanLunarCalendar();

export function toLunar(y: number, m: number, d: number) {
  lunarCal.setSolarDate(y, m, d);
  const l = lunarCal.getLunarCalendar();
  return { year: l.year, month: l.month, day: l.day, leap: !!l.intercalation };
}

/** 음력 날짜를 양력으로. 범위 밖이면 null */
export function lunarToSolar(y: number, m: number, d: number): Date | null {
  if (!lunarCal.setLunarDate(y, m, d, false)) return null;
  const s = lunarCal.getSolarCalendar();
  return new Date(s.year, s.month - 1, s.day);
}

export function lunarText(y: number, m: number, d: number) {
  const l = toLunar(y, m, d);
  return `${l.leap ? "윤" : ""}${l.month}.${l.day}`;
}
