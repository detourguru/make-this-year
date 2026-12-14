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

const DPI_SHORT = { ok: "좋음", warn: "주의", bad: "부족" } as const;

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
    <div className="relative flex h-14 shrink-0 items-center gap-x-5 border-t border-stone-200 bg-white px-5 py-3 text-[13px]">
      <strong className="w-16 shrink-0 text-stone-900">{page === 0 ? "표지" : monthLabel(page, "ko")}</strong>

      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => fileRef.current?.click()} className="rounded-lg bg-stone-900 px-3 py-1.5 text-white hover:bg-stone-700">
          {hasImage ? "사진 바꾸기" : "사진 올리기"}
        </button>
        <button
          type="button"
          onClick={() => removeImage(page)}
          disabled={!hasImage}
          className="rounded-lg border border-stone-200 px-3 py-1.5 text-stone-600 hover:border-stone-400 disabled:opacity-40 disabled:hover:border-stone-200"
        >
          삭제
        </button>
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

      {/* 사진이 없어도 자리를 지켜서 툴바 높이와 배치가 바뀌지 않게 한다 */}
      <fieldset disabled={!hasImage} className="contents">
        <label className={`flex items-center gap-2 text-stone-600 ${hasImage ? "" : "opacity-40"}`}>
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
            className="text-stone-500 underline-offset-2 hover:text-stone-900 hover:underline disabled:no-underline"
          >
            맞춤
          </button>
        </label>
      </fieldset>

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

      <span
        title={level ? DPI_TEXT[level] : "사진을 올리면 인쇄 해상도를 알려드려요"}
        className={`rounded-full px-2.5 py-1 text-[12px] tabular-nums ${level ? DPI_STYLE[level] : "bg-stone-100 text-stone-400"}`}
      >
        {level ? `${dpi} DPI · ${DPI_SHORT[level]}` : "— DPI"}
      </span>

      <span className="group relative ml-auto">
        <button
          type="button"
          aria-label="사진 편집 도움말"
          className="flex size-6 items-center justify-center rounded-full border border-stone-300 text-[12px] text-stone-500 hover:border-stone-500 hover:text-stone-800"
        >
          ?
        </button>
        <span
          role="tooltip"
          className="pointer-events-none absolute right-0 bottom-full z-20 mb-2 w-64 rounded-lg bg-stone-900 px-3 py-2 text-[12px] leading-relaxed text-white opacity-0 shadow-lg transition group-focus-within:opacity-100 group-hover:opacity-100"
        >
          사진을 드래그해서 옮기고, 휠이나 크기 슬라이더로 확대·축소하세요. 편집 화면에 사진 파일을 끌어다 놓아도 올라가요.
          <br />
          DPI는 실제 인쇄 해상도예요. 220 이상이면 좋고, 150 미만이면 흐려 보일 수 있어요.
        </span>
      </span>

      {error && (
        <span role="alert" className="absolute bottom-full left-5 mb-2 rounded-md bg-red-600 px-2.5 py-1 text-[12px] text-white shadow">
          {error}
        </span>
      )}
    </div>
  );
}
