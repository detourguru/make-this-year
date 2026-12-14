import { describe, expect, it } from "vitest";
import { isoDate, lunarToSolar } from "../calendar";
import { computeHolidays, customHolidayDates, holidayIndex } from "../holidays";

const dates = (year: number, name?: string) =>
  computeHolidays(year)
    .filter((h) => !name || h.name === name)
    .map((h) => h.date.slice(5));

describe("computeHolidays", () => {
  it("2027년 대체공휴일 (설날 일요일, 광복절·개천절 일요일, 한글날·성탄절 토요일)", () => {
    expect(dates(2027, "대체공휴일")).toEqual(["02-09", "08-16", "10-04", "10-11", "12-27"]);
  });

  it("2026년 대체공휴일 (삼일절·부처님오신날 일요일, 광복절·개천절 토요일)", () => {
    expect(dates(2026, "대체공휴일")).toEqual(["03-02", "05-25", "08-17", "10-05"]);
  });

  it("설날·추석이 토요일에 걸리면 대체공휴일이 없다 (2026 추석 9/24~26)", () => {
    expect(dates(2026)).toEqual(expect.arrayContaining(["09-24", "09-25", "09-26"]));
    expect(dates(2026, "대체공휴일")).not.toContain("09-28");
  });

  it("신정·현충일은 주말이어도 대체공휴일이 없다 (2027 현충일 일요일)", () => {
    expect(dates(2027)).toContain("06-06");
    expect(dates(2027, "대체공휴일")).not.toContain("06-07");
  });

  it("음력 공휴일을 양력으로 바꾼다", () => {
    expect(dates(2027, "설날")).toEqual(["02-07"]);
    expect(dates(2027, "부처님오신날")).toEqual(["05-13"]);
    expect(dates(2027, "추석")).toEqual(["09-15"]);
  });

  it("추석과 개천절이 겹치면 대체공휴일을 하나 준다 (2017: 10/3~5 → 10/6)", () => {
    expect(dates(2017, "대체공휴일")).toContain("10-06");
  });

  it("날짜 순으로 정렬되고 모두 휴일이다", () => {
    const list = computeHolidays(2027);
    expect(list.map((h) => h.date)).toEqual([...list.map((h) => h.date)].sort());
    expect(list.every((h) => h.isOff)).toBe(true);
  });
});

describe("holidayIndex", () => {
  it("공휴일과 커스텀 기념일을 날짜별로 합친다", () => {
    const map = holidayIndex(2027, computeHolidays(2027), [
      { id: "a", month: 5, day: 5, name: "조카 생일", isOff: false },
      { id: "b", month: 7, day: 1, name: "창립기념일", isOff: true },
    ]);
    expect(map.get("2027-05-05")?.map((h) => h.name)).toEqual(["어린이날", "조카 생일"]);
    expect(map.get("2027-07-01")).toEqual([{ date: "2027-07-01", name: "창립기념일", isOff: true }]);
  });
});

describe("customHolidayDates (양력/음력 기념일)", () => {
  const base = { id: "x", name: "생일", isOff: false };

  it("양력은 그대로", () => {
    expect(customHolidayDates(2027, { ...base, month: 3, day: 15 })).toEqual(["2027-03-15"]);
  });

  it("음력은 그 해 양력 날짜로 바꾼다 (2027 음력 1/1 = 양력 2/7)", () => {
    expect(customHolidayDates(2027, { ...base, month: 1, day: 1, calendar: "lunar" })).toEqual(["2027-02-07"]);
  });

  it("음력 12월은 전년 음력에서 와서 1월에 떨어진다 (음력 2026-12-20 = 양력 2027-01-27)", () => {
    // 음력 2027-12-20은 양력 2028년이라 2027 달력에는 하나만 나온다
    expect(customHolidayDates(2027, { ...base, month: 12, day: 20, calendar: "lunar" })).toEqual(["2027-01-27"]);
  });

  it("그 달에 없는 음력 30일은 29일로 본다 (2027 음력 1월은 29일까지)", () => {
    const d29 = lunarToSolar(2027, 1, 29)!;
    expect(lunarToSolar(2027, 1, 30)).toBeNull();
    expect(customHolidayDates(2027, { ...base, month: 1, day: 30, calendar: "lunar" })).toEqual([
      isoDate(d29.getFullYear(), d29.getMonth() + 1, d29.getDate()),
    ]);
  });
});

describe("holidayIndex 기념일 색", () => {
  const base = { id: "x", month: 4, day: 1, name: "기념일", isOff: false, color: "#123456" };

  it("글자색 모드면 textColor만", () => {
    const [h] = holidayIndex(2027, [], [{ ...base, colorMode: "text" }]).get("2027-04-01")!;
    expect(h.textColor).toBe("#123456");
    expect(h.bgColor).toBeUndefined();
  });

  it("배경색 모드면 bgColor만", () => {
    const [h] = holidayIndex(2027, [], [{ ...base, colorMode: "background" }]).get("2027-04-01")!;
    expect(h.bgColor).toBe("#123456");
    expect(h.textColor).toBeUndefined();
  });

  it("없음 모드나 예전 데이터(colorMode 없음)는 색을 넣지 않는다", () => {
    for (const c of [{ ...base, colorMode: "none" as const }, { id: "y", month: 4, day: 1, name: "옛 기념일", isOff: false }]) {
      const [h] = holidayIndex(2027, [], [c]).get("2027-04-01")!;
      expect(h.textColor ?? h.bgColor).toBeUndefined();
    }
  });

  it("음력 기념일도 색이 따라간다", () => {
    const map = holidayIndex(2027, [], [{ ...base, month: 1, day: 1, calendar: "lunar", colorMode: "background" }]);
    expect(map.get("2027-02-07")?.find((h) => h.name === "기념일")?.bgColor).toBe("#123456");
  });
});
