import { isoDate, lunarToSolar } from "./calendar";
import type { CustomHoliday, Holiday } from "./types";

type Base = { date: Date; name: string; rule: "none" | "sunday" | "weekend" };

function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function key(d: Date) {
  return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/**
 * API를 쓸 수 없을 때 쓰는 계산값.
 * 양력/음력 공휴일과 현행(2023~) 대체공휴일 규칙만 반영하고, 선거일 같은 임시공휴일은 없다.
 */
export function computeHolidays(year: number): Holiday[] {
  const base: Base[] = [];
  const fixed = (m: number, d: number, name: string, rule: Base["rule"]) =>
    base.push({ date: new Date(year, m - 1, d), name, rule });

  fixed(1, 1, "신정", "none");
  fixed(3, 1, "삼일절", "weekend");
  fixed(5, 5, "어린이날", "weekend");
  fixed(6, 6, "현충일", "none");
  fixed(8, 15, "광복절", "weekend");
  fixed(10, 3, "개천절", "weekend");
  fixed(10, 9, "한글날", "weekend");
  fixed(12, 25, "기독탄신일", "weekend");

  const seol = lunarToSolar(year, 1, 1);
  if (seol) {
    base.push({ date: addDays(seol, -1), name: "설날 연휴", rule: "sunday" });
    base.push({ date: seol, name: "설날", rule: "sunday" });
    base.push({ date: addDays(seol, 1), name: "설날 연휴", rule: "sunday" });
  }
  const buddha = lunarToSolar(year, 4, 8);
  if (buddha) base.push({ date: buddha, name: "부처님오신날", rule: "weekend" });
  const chuseok = lunarToSolar(year, 8, 15);
  if (chuseok) {
    base.push({ date: addDays(chuseok, -1), name: "추석 연휴", rule: "sunday" });
    base.push({ date: chuseok, name: "추석", rule: "sunday" });
    base.push({ date: addDays(chuseok, 1), name: "추석 연휴", rule: "sunday" });
  }

  const byDate = new Map<string, Base[]>();
  for (const h of base) {
    const k = key(h.date);
    byDate.set(k, [...(byDate.get(k) ?? []), h]);
  }

  const taken = new Set(byDate.keys());
  const subs: Date[] = [];
  const dates = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b));
  for (const [, list] of dates) {
    const d = list[0].date;
    const dow = d.getDay();
    let lost = 0;
    if (dow === 0 && list.some((h) => h.rule !== "none")) lost++;
    else if (dow === 6 && list.some((h) => h.rule === "weekend")) lost++;
    if (list.length > 1 && list.some((h) => h.rule !== "none")) lost += list.length - 1;
    let cursor = d;
    for (let i = 0; i < lost; i++) {
      do cursor = addDays(cursor, 1);
      while (cursor.getDay() === 0 || cursor.getDay() === 6 || taken.has(key(cursor)));
      taken.add(key(cursor));
      subs.push(cursor);
    }
  }

  return [
    ...base.map((h) => ({ date: key(h.date), name: h.name, isOff: true })),
    ...subs.map((d) => ({ date: key(d), name: "대체공휴일", isOff: true })),
  ]
    .filter((h) => h.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** 날짜(YYYY-MM-DD)별 공휴일 + 커스텀 기념일 */
export function holidayIndex(year: number, holidays: Holiday[], custom: CustomHoliday[]) {
  const map = new Map<string, Holiday[]>();
  const add = (h: Holiday) => map.set(h.date, [...(map.get(h.date) ?? []), h]);
  holidays.forEach(add);
  for (const c of custom) {
    add({ date: isoDate(year, c.month, c.day), name: c.name, isOff: c.isOff });
  }
  return map;
}
