"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { ensureFonts } from "@/lib/fonts";
import { computeHolidays, holidayIndex } from "@/lib/holidays";
import { loadPreview } from "@/lib/images";
import { docFonts, docText } from "@/lib/render";
import { useAssets, useDoc } from "@/lib/store";
import type { Holiday } from "@/lib/types";

export function useHydrated() {
  useEffect(() => {
    void useDoc.persist.rehydrate();
  }, []);
  return useSyncExternalStore(
    (cb) => useDoc.persist.onFinishHydration(cb),
    () => useDoc.persist.hasHydrated(),
    () => false,
  );
}

/** 공휴일, 사진 축소본, 웹폰트를 문서 상태에 맞춰 불러온다 */
export function useAssetLoader() {
  const year = useDoc((s) => s.doc.year);
  const imageIds = useDoc((s) => Object.keys(s.doc.images).join(","));
  const fontKey = useDoc((s) => docFonts(s.doc).join("|"));
  const coverTitle = useDoc((s) => s.doc.cover.title);
  const custom = useDoc((s) => s.doc.customHolidays);
  const holidays = useAssets((s) => s.holidays);

  useEffect(() => {
    let alive = true;
    fetch(`/api/holidays?year=${year}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: { source: "api" | "computed"; holidays: Holiday[] }) => ({ source: j.source, list: j.holidays }))
      .catch(() => ({ source: "computed" as const, list: computeHolidays(year) }))
      .then((h) => alive && useAssets.setState({ holidays: { year, ...h } }));
    return () => {
      alive = false;
    };
  }, [year]);

  useEffect(() => {
    for (const id of imageIds.split(",").filter(Boolean)) {
      if (useAssets.getState().previews[id]) continue;
      void loadPreview(id).then((img) => {
        if (img) useAssets.setState((s) => ({ previews: { ...s.previews, [id]: img } }));
      });
    }
  }, [imageIds]);

  useEffect(() => {
    let alive = true;
    const doc = useDoc.getState().doc;
    void ensureFonts(fontKey.split("|"), docText(doc, holidays?.list ?? [])).then(
      () => alive && useAssets.setState((s) => ({ fontsVersion: s.fontsVersion + 1 })),
    );
    return () => {
      alive = false;
    };
  }, [fontKey, coverTitle, custom, holidays]);
}

export function useHolidayMap() {
  const year = useDoc((s) => s.doc.year);
  const custom = useDoc((s) => s.doc.customHolidays);
  const holidays = useAssets((s) => s.holidays);
  return useMemo(
    () => holidayIndex(year, holidays?.year === year ? holidays.list : [], custom),
    [year, holidays, custom],
  );
}
