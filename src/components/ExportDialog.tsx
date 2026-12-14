"use client";

import { useState } from "react";
import {
  defaultExportOptions,
  downloadName,
  exportDownload,
  hasOutput,
  pageIndexes,
  plannedFiles,
  safeDpi,
  selectedPages,
  type ExportOptions,
} from "@/lib/export";
import { monthLabel } from "@/lib/calendar";
import { dpiLevel, effectiveDpi } from "@/lib/layout";
import { useAssets, useDoc } from "@/lib/store";
import { computeHolidays } from "@/lib/holidays";
import { HelpTip } from "./ui";

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const doc = useDoc((s) => s.doc);
  const holidays = useAssets((s) => s.holidays);
  const [opts, setOpts] = useState<ExportOptions>(() => defaultExportOptions(doc));
  const screenPx = doc.paper.pixels;
  const current = useDoc((s) => s.page);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const allPages = pageIndexes(doc);
  const pages = selectedPages(doc, opts);
  const files = plannedFiles(doc, opts);
  const single = files.length === 1;
  const empty = pages.filter((i) => !doc.photos[i].imageId).length;
  const lowRes = pages.filter((i) => dpiLevel(effectiveDpi(doc, i)) === "bad").length;
  const actualDpi = safeDpi(doc, opts.dpi);
  const busy = progress !== null;
  const nothing = !hasOutput(opts);

  const run = async () => {
    setError(null);
    setProgress({ done: 0, total: pages.length });
    try {
      const list = holidays?.year === doc.year ? holidays.list : computeHolidays(doc.year);
      const { blob, filename } = await exportDownload(doc, list, opts, (done, total) => setProgress({ done, total }));
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "내보내기에 실패했어요");
    } finally {
      setProgress(null);
    }
  };

  const check = (key: "combinedPdf" | "pagePdfs" | "pngs", label: string, sub: string) => (
    <div className="flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2.5 hover:border-stone-400">
      <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-[13px] text-stone-900">
        <input type="checkbox" checked={opts[key]} onChange={(e) => setOpts({ ...opts, [key]: e.target.checked })} />
        {label}
      </label>
      <HelpTip label={`${label} 도움말`}>{sub}</HelpTip>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={busy ? undefined : onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal>
        <h2 className="text-lg font-semibold text-stone-900">내보내기</h2>
        <p className="mt-1 text-[13px] text-stone-500">
          {pages.length}페이지 ·{" "}
          {screenPx ? (
            `${screenPx.width}×${screenPx.height}px`
          ) : (
            <>
              {doc.paper.widthMm}×{doc.paper.heightMm}mm
              {doc.paper.bleedMm > 0 && ` + 재단 여백 ${doc.paper.bleedMm}mm`}
            </>
          )}
        </p>

        <div className="mt-5">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-stone-900">
            페이지
            <HelpTip label="페이지 선택 도움말">
              고른 결과가 파일 하나뿐이면(예: 한 달만 PNG) ZIP 없이 그 파일을 바로 받아요. 여러 개면 ZIP으로 묶어요.
            </HelpTip>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-1 text-[13px]" role="radiogroup" aria-label="내보낼 페이지">
            {(
              [
                [false, "전체 페이지"],
                [true, "고른 페이지만"],
              ] as const
            ).map(([pick, label]) => {
              const on = (opts.pages !== undefined) === pick;
              return (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setOpts({ ...opts, pages: pick ? (opts.pages ?? [current]) : undefined })}
                  className={`rounded-md py-1.5 ${on ? "bg-white font-medium text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {opts.pages && (
            <div className="mt-2 grid grid-cols-5 gap-1.5 sm:grid-cols-7" role="group" aria-label="고른 페이지">
              {allPages.map((i) => {
                const on = opts.pages!.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setOpts({ ...opts, pages: on ? opts.pages!.filter((p) => p !== i) : [...opts.pages!, i] })}
                    className={`rounded-md border py-1.5 text-[12px] ${
                      on ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 text-stone-600 hover:border-stone-400"
                    }`}
                  >
                    {i === 0 ? "표지" : monthLabel(i, "ko")}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {check("combinedPdf", "합본 PDF", `calendar-${doc.year}.pdf, 고른 페이지를 하나로`)}
          {check("pagePdfs", "페이지별 PDF", "pdf/ 폴더")}
          {check("pngs", "페이지별 PNG 이미지", "images/ 폴더. 무손실이라 화면 배경이나 인쇄 원본으로 쓰기 좋아요.")}
        </div>

        {!screenPx && (
          <label className="mt-4 flex items-center justify-between text-[13px] text-stone-700">
            해상도
            <select
              className="rounded-lg border border-stone-200 px-2 py-1"
              value={opts.dpi}
              onChange={(e) => setOpts({ ...opts, dpi: +e.target.value })}
            >
              <option value={150}>150 DPI (가벼움)</option>
              <option value={200}>200 DPI</option>
              <option value={300}>300 DPI (인쇄 권장)</option>
            </select>
          </label>
        )}
        {!screenPx && actualDpi < opts.dpi && (
          <p className="mt-1 text-[11px] text-amber-700">용지가 커서 브라우저 한계 때문에 {actualDpi} DPI로 만들어져요.</p>
        )}

        {(empty > 0 || lowRes > 0) && (
          <ul className="mt-4 list-disc rounded-lg bg-amber-50 py-2 pr-3 pl-7 text-[12px] text-amber-800">
            {empty > 0 && <li>사진이 없는 페이지가 {empty}개 있어요.</li>}
            {lowRes > 0 && <li>해상도가 부족한 사진이 {lowRes}장 있어요.</li>}
          </ul>
        )}
        {error && <p className="mt-3 text-[12px] text-red-600">{error}</p>}

        {busy && (
          <div className="mt-5">
            <div className="h-1.5 overflow-hidden rounded-full bg-stone-100">
              <div className="h-full bg-stone-900 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
            <p className="mt-1.5 text-[12px] text-stone-500">
              {progress.done < progress.total ? `${progress.done + 1} / ${progress.total} 페이지 만드는 중…` : single ? "파일 저장하는 중…" : "ZIP으로 묶는 중…"}
            </p>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-lg px-4 py-2 text-[13px] text-stone-600 hover:bg-stone-100 disabled:opacity-40">
            취소
          </button>
          <button
            type="button"
            onClick={run}
            disabled={busy || nothing}
            className="rounded-lg bg-stone-900 px-4 py-2 text-[13px] font-medium text-white hover:bg-stone-700 disabled:opacity-40"
          >
            {busy ? "만드는 중…" : single ? `${downloadName(doc, files).split(".").pop()!.toUpperCase()} 다운로드` : "ZIP 다운로드"}
          </button>
        </div>
      </div>
    </div>
  );
}
