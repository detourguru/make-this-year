"use client";

import { monthLabel } from "@/lib/calendar";
import { pageIndexes } from "@/lib/export";
import { dpiLevel, effectiveDpi } from "@/lib/layout";
import { useDoc } from "@/lib/store";
import { PageCanvas } from "./PageCanvas";

export function Thumbnails() {
  const doc = useDoc((s) => s.doc);
  const page = useDoc((s) => s.page);
  const setPage = useDoc((s) => s.setPage);

  return (
    <div className="flex shrink-0 gap-2 overflow-x-auto border-t border-stone-200 bg-stone-50 px-3 py-2 md:gap-3 md:px-5 md:py-3">
      {pageIndexes(doc).map((i) => {
        const level = dpiLevel(effectiveDpi(doc, i));
        const empty = !doc.photos[i].imageId;
        return (
          <button
            key={i}
            type="button"
            onClick={() => setPage(i)}
            className={`flex shrink-0 flex-col items-center gap-1 rounded-lg p-1.5 transition ${i === page ? "bg-stone-200" : "hover:bg-stone-100"}`}
          >
            <div className="h-16 w-14 md:h-24 md:w-20">
              <PageCanvas pageIndex={i} debounceMs={250} />
            </div>
            <span className="flex items-center gap-1 text-[11px] text-stone-600">
              {i === 0 ? "표지" : monthLabel(i, "ko")}
              {empty ? (
                <span className="size-1.5 rounded-full bg-stone-300" title="사진 없음" />
              ) : level === "bad" || level === "warn" ? (
                <span className={`size-1.5 rounded-full ${level === "bad" ? "bg-red-500" : "bg-amber-400"}`} title="해상도 주의" />
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
