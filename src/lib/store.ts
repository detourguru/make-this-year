import { createStore as createIdb, del, get, set } from "idb-keyval";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { deleteImage } from "./images";
import { applyTheme, defaultDoc, emptySlot } from "./presets";
import type { CalendarDoc, CustomHoliday, Holiday, ImageMeta, PhotoSlot } from "./types";

let idb: ReturnType<typeof createIdb> | null = null;
const stateStore = () => (idb ??= createIdb("make-this-year-state", "state"));

interface DocState {
  doc: CalendarDoc;
  page: number;
  setPage: (page: number) => void;
  update: (patch: Partial<CalendarDoc>) => void;
  updatePaper: (patch: Partial<CalendarDoc["paper"]>) => void;
  updateColors: (patch: Partial<CalendarDoc["colors"]>) => void;
  updateSlot: (index: number, patch: Partial<PhotoSlot>) => void;
  setImage: (index: number, meta: ImageMeta) => void;
  removeImage: (index: number) => void;
  addCustomHoliday: (h: Omit<CustomHoliday, "id">) => void;
  removeCustomHoliday: (id: string) => void;
  reset: () => void;
}

/** 아무 페이지도 쓰지 않는 원본 사진을 IndexedDB에서 지운다 */
function collectGarbage(doc: CalendarDoc): CalendarDoc {
  const used = new Set(doc.photos.map((p) => p.imageId).filter(Boolean));
  const images = { ...doc.images };
  for (const id of Object.keys(images)) {
    if (!used.has(id)) {
      delete images[id];
      void deleteImage(id);
    }
  }
  return { ...doc, images };
}

export const useDoc = create<DocState>()(
  persist(
    (setState) => {
      const mutate = (fn: (d: CalendarDoc) => CalendarDoc) => setState((s) => ({ doc: fn(s.doc) }));
      return {
        doc: defaultDoc(),
        page: 1,
        setPage: (page) => setState({ page }),
        update: (patch) => mutate((d) => ({ ...d, ...patch })),
        updatePaper: (patch) => mutate((d) => ({ ...d, paper: { ...d.paper, ...patch } })),
        updateColors: (patch) => mutate((d) => ({ ...d, colors: { ...d.colors, ...patch } })),
        updateSlot: (index, patch) =>
          mutate((d) => ({
            ...d,
            photos: d.photos.map((p, i) => (i === index ? { ...p, ...patch } : p)),
          })),
        setImage: (index, meta) =>
          mutate((d) =>
            collectGarbage({
              ...d,
              images: { ...d.images, [meta.id]: meta },
              photos: d.photos.map((p, i) =>
                i === index ? { ...p, imageId: meta.id, scale: 1, offsetX: 0, offsetY: 0 } : p,
              ),
            }),
          ),
        removeImage: (index) =>
          mutate((d) =>
            collectGarbage({
              ...d,
              photos: d.photos.map((p, i) => (i === index ? { ...emptySlot(), frame: p.frame } : p)),
            }),
          ),
        addCustomHoliday: (h) =>
          mutate((d) => ({
            ...d,
            customHolidays: [...d.customHolidays, { ...h, id: crypto.randomUUID() }].sort(
              (a, b) => a.month - b.month || a.day - b.day,
            ),
          })),
        removeCustomHoliday: (id) =>
          mutate((d) => ({ ...d, customHolidays: d.customHolidays.filter((h) => h.id !== id) })),
        reset: () => setState((s) => ({ doc: collectGarbage({ ...defaultDoc(), images: s.doc.images }), page: 1 })),
      };
    },
    {
      name: "doc",
      version: 3,
      migrate: (persisted, version) => {
        const p = persisted as { doc?: CalendarDoc };
        // v2: 테마 추가. 이전 문서는 빈티지 저널 테마로 옮긴다.
        if (version < 2 && p?.doc) p.doc = applyTheme({ ...defaultDoc(), ...p.doc }, "vintage");
        // v3: 요일 표기를 따로 고른다. 예전에 보이던 대로 채운다.
        if (version < 3 && p?.doc) p.doc = { ...p.doc, weekdayLabel: legacyWeekdayLabel(p.doc) };
        return p as DocState;
      },
      storage: createJSONStorage(() => ({
        getItem: async (k) => (await get<string>(k, stateStore())) ?? null,
        setItem: (k, v) => set(k, v, stateStore()),
        removeItem: (k) => del(k, stateStore()),
      })),
      // 서버 렌더링 중엔 IndexedDB가 없으므로 클라이언트에서 rehydrate()로 불러온다
      skipHydration: true,
      partialize: (s) => ({ doc: s.doc }),
      merge: (persisted, current) => {
        const p = persisted as { doc?: CalendarDoc } | undefined;
        if (!p?.doc) return current;
        const base = defaultDoc();
        return { ...current, doc: { ...base, ...p.doc, colors: { ...base.colors, ...p.doc.colors } } };
      },
    },
  ),
);

/** 저장하지 않는 런타임 자원: 사진 축소본, 공휴일, 폰트 로딩 상태 */
interface AssetState {
  previews: Record<string, CanvasImageSource | undefined>;
  holidays: { year: number; source: "api" | "computed"; list: Holiday[] } | null;
  fontsVersion: number;
}

export const useAssets = create<AssetState>()(() => ({
  previews: {},
  holidays: null,
  fontsVersion: 0,
}));

/** v3 이전 규칙: 빈티지는 항상 영어, 다른 테마는 월 표기가 한글일 때만 한글 */
export function legacyWeekdayLabel(doc: Pick<CalendarDoc, "theme" | "monthLabel">): CalendarDoc["weekdayLabel"] {
  return doc.theme === "vintage" || doc.monthLabel !== "ko" ? "en" : "ko";
}
