import { describe, expect, it } from "vitest";
import { daysInMonth, isoDate, lunarText, monthLabel, monthSubLabel, monthWeeks, toLunar, weekdayHeaders } from "../calendar";

describe("daysInMonth", () => {
  it("윤년을 반영한다", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2027, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
  });

  it("달마다 길이가 맞다", () => {
    const lengths = Array.from({ length: 12 }, (_, i) => daysInMonth(2027, i + 1));
    expect(lengths).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
  });
});

describe("monthWeeks", () => {
  const flat = (w: (number | null)[][]) => w.flat();

  it("모든 날짜를 빠짐없이 순서대로 담는다", () => {
    for (let m = 1; m <= 12; m++) {
      const days = flat(monthWeeks(2027, m, 0)).filter((d) => d !== null);
      expect(days).toEqual(Array.from({ length: daysInMonth(2027, m) }, (_, i) => i + 1));
    }
  });

  it("주마다 7칸이다", () => {
    for (const ws of [0, 1] as const) {
      monthWeeks(2027, 5, ws).forEach((w) => expect(w).toHaveLength(7));
    }
  });

  it("1일이 맞는 요일 칸에 들어간다 (2027-01-01은 금요일)", () => {
    expect(monthWeeks(2027, 1, 0)[0].indexOf(1)).toBe(5);
    expect(monthWeeks(2027, 1, 1)[0].indexOf(1)).toBe(4);
  });

  it("주 수가 4~6주로 달라진다", () => {
    // 2026년 2월: 일요일 시작, 28일 → 일요일 시작이면 딱 4주
    expect(monthWeeks(2026, 2, 0)).toHaveLength(4);
    expect(monthWeeks(2026, 2, 1)).toHaveLength(5);
    // 2027년 5월: 토요일 시작, 31일 → 6주
    expect(monthWeeks(2027, 5, 0)).toHaveLength(6);
  });
});

describe("labels", () => {
  it("요일 머리를 시작 요일에 맞춰 돌린다", () => {
    expect(weekdayHeaders("en", 0).map(([l]) => l)).toEqual(["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]);
    expect(weekdayHeaders("ko", 1).map(([l, dow]) => `${l}${dow}`)).toEqual(["월1", "화2", "수3", "목4", "금5", "토6", "일0"]);
  });

  it("월 표기 3가지", () => {
    expect(monthLabel(3, "ko")).toBe("3월");
    expect(monthLabel(3, "en")).toBe("March");
    expect(monthLabel(3, "num")).toBe("03");
    expect(monthSubLabel(3, "en")).toBe("03");
    expect(monthSubLabel(3, "ko")).toBe("March");
  });

  it("isoDate는 0을 채운다", () => {
    expect(isoDate(2027, 2, 9)).toBe("2027-02-09");
  });
});

describe("음력", () => {
  it("2027년 설날은 양력 2월 7일", () => {
    expect(toLunar(2027, 2, 7)).toMatchObject({ month: 1, day: 1, leap: false });
  });

  it("음력 표기", () => {
    expect(lunarText(2027, 2, 7)).toBe("1.1");
  });
});
