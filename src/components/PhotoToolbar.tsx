"use client";

import { useRef } from "react";
import { monthLabel } from "@/lib/calendar";
import { dpiLevel, effectiveDpi, frameOf } from "@/lib/layout";
import { FRAMES } from "@/lib/presets";
import { useDoc } from "@/lib/store";
import { FrameIcon } from "./ui";
import { ZOOM_MAX, ZOOM_MIN } from "./PageCanvas";

const DPI_STYLE = {
  ok: "bg-emerald-50 text-emerald-700",
  warn: "bg-amber-50 text-amber-700",
  bad: "bg-red-50 text-red-700",
} as const;

const DPI_TEXT = {
  ok: "인쇄 품질 좋음",
  warn: "인쇄하면 약간 흐릴 수 있어요",
  bad: "해상도가 부족해요. 더 큰 사진을 쓰거나 축소하세요",
} as const;

export function PhotoToolbar({ onUpload, error }: { onUpload: (file: File) => void; error: string | null }) {
  const page = useDoc((s) => s.page);
  const doc = useDoc((s) => s.doc);
  const updateSlot = useDoc((s) => s.updateSlot);
  const removeImage = useDoc((s) => s.removeImage);
  const fileRef = useRef<HTMLInputElement>(null);

  const slot = doc.photos[page];
  const hasImage = !!slot.imageId;
  const dpi = effectiveDpi(doc, page);
  const level = dpiLevel(dpi);

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-stone-200 bg-white px-5 py-3 text-[13px]">
      <strong className="w-16 shrink-0 text-stone-900">{page === 0 ? "표지" : monthLabel(page, "ko")}</strong>

      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => fileRef.current?.click()} className="rounded-lg bg-stone-900 px-3 py-1.5 text-white hover:bg-stone-700">
          {hasImage ? "사진 바꾸기" : "사진 올리기"}
        </button>
        {hasImage && (
          <button type="button" onClick={() => removeImage(page)} className="rounded-lg border border-stone-200 px-3 py-1.5 text-stone-600 hover:border-stone-400">
            삭제
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUpload(f);
            e.target.value = "";
          }}
        />
      </div>

      {hasImage && (
        <label className="flex items-center gap-2 text-stone-600">
          크기
          <input
            type="range"
            min={ZOOM_MIN}
            max={ZOOM_MAX}
            step={0.01}
            value={slot.scale}
            onChange={(e) => updateSlot(page, { scale: +e.target.value })}
            className="w-32 accent-stone-900"
          />
          <span className="w-10 tabular-nums text-stone-500">{Math.round(slot.scale * 100)}%</span>
          <button
            type="button"
            onClick={() => updateSlot(page, { scale: 1, offsetX: 0, offsetY: 0 })}
            className="text-stone-500 underline-offset-2 hover:text-stone-900 hover:underline"
          >
            맞춤
          </button>
        </label>
      )}

      <div className="flex items-center gap-1">
        <span className="mr-1 text-stone-600">프레임</span>
        <button
          type="button"
          onClick={() => updateSlot(page, { frame: null })}
          className={`rounded-md px-2 py-1 ${slot.frame === null ? "bg-stone-900 text-white" : "text-stone-500 hover:bg-stone-100"}`}
        >
          기본
        </button>
        {FRAMES.map((f) => (
          <button
            key={f.id}
            type="button"
            title={f.label}
            aria-label={f.label}
            onClick={() => updateSlot(page, { frame: f.id })}
            className={`rounded-md p-1 ${
              slot.frame === f.id ? "bg-stone-900 text-white" : frameOf(doc, page) === f.id ? "text-stone-900" : "text-stone-300 hover:text-stone-600"
            }`}
          >
            <FrameIcon shape={f.id} className="size-5" />
          </button>
        ))}
      </div>

      {level && (
        <span className={`rounded-full px-2.5 py-1 text-[12px] ${DPI_STYLE[level]}`}>
          {dpi} DPI · {DPI_TEXT[level]}
        </span>
      )}
      {error && <span className="text-[12px] text-red-600">{error}</span>}
      {hasImage && <span className="ml-auto text-[11px] text-stone-400">사진을 드래그해 옮기고, 휠로 확대·축소하세요</span>}
    </div>
  );
}
