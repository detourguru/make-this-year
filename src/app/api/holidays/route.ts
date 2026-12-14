import { cacheLife } from "next/cache";
import type { NextRequest } from "next/server";
import { isoDate } from "@/lib/calendar";
import { computeHolidays } from "@/lib/holidays";
import type { Holiday } from "@/lib/types";

const ENDPOINT = "https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo";

interface ApiItem {
  dateName: string;
  isHoliday: "Y" | "N";
  locdate: number;
}

async function fetchHolidays(year: number, key: string): Promise<Holiday[]> {
  "use cache";
  cacheLife("days");

  const params = new URLSearchParams({
    solYear: String(year),
    numOfRows: "100",
    _type: "json",
    ServiceKey: key,
  });
  const res = await fetch(`${ENDPOINT}?${params}`);
  if (!res.ok) throw new Error(`holiday api ${res.status}`);
  const json = await res.json();
  const raw = json?.response?.body?.items?.item;
  // 결과가 한 건이면 배열이 아니라 객체로 온다
  const items: ApiItem[] = raw ? (Array.isArray(raw) ? raw : [raw]) : [];
  return items.map((it) => {
    const s = String(it.locdate);
    return {
      date: isoDate(+s.slice(0, 4), +s.slice(4, 6), +s.slice(6, 8)),
      name: it.dateName,
      isOff: it.isHoliday === "Y",
    };
  });
}

export async function GET(request: NextRequest) {
  const year = Number(request.nextUrl.searchParams.get("year"));
  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    return Response.json({ error: "invalid year" }, { status: 400 });
  }

  const key = process.env.HOLIDAY_API_KEY;
  if (key) {
    try {
      const holidays = await fetchHolidays(year, key);
      if (holidays.length) return Response.json({ source: "api", holidays });
    } catch (e) {
      console.warn("holiday api failed, using computed values", e);
    }
  }
  return Response.json({ source: "computed", holidays: computeHolidays(year) });
}
