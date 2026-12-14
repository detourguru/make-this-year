"use client";

import { useState } from "react";
import { daysInMonth } from "@/lib/calendar";
import { useDoc } from "@/lib/store";
import type { CustomHoliday, DateColorMode } from "@/lib/types";
import { HelpTip, inputClass, Section } from "./ui";

type Draft = Omit<CustomHoliday, "id">;

const COLOR_MODES: { value: DateColorMode; label: string }[] = [
  { value: "none", label: "없음" },
  { value: "text", label: "글자색" },
  { value: "background", label: "배경색" },
];

/** 양력은 2/29까지(윤년 기준), 음력은 모든 달을 30일까지 고를 수 있다 */
export function maxDayOf(calendar: "solar" | "lunar", month: number) {
  return calendar === "lunar" ? 30 : daysInMonth(2024, month);
}

function Radio<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" className="flex items-center gap-3">
      {options.map((o) => (
        <label key={o.value} className="flex cursor-pointer items-center gap-1 text-[13px] text-stone-700">
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="accent-stone-900" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export function CustomHolidayForm({ onAdd }: { onAdd: (h: Draft) => void }) {
  const [form, setForm] = useState<Required<Draft>>({
    month: 1,
    day: 1,
    name: "",
    isOff: false,
    calendar: "solar",
    colorMode: "none",
    color: "#F4C9B8",
  });
  const maxDay = maxDayOf(form.calendar, form.month);
  const set = (patch: Partial<Draft>) => setForm((f) => ({ ...f, ...patch }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const { colorMode, color, ...rest } = form;
    onAdd({
      ...rest,
      name: form.name.trim(),
      day: Math.min(form.day, maxDay),
      colorMode,
      ...(colorMode !== "none" ? { color } : {}),
    });
    set({ name: "" });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2.5" aria-label="기념일 추가">
      <div className="flex items-center gap-2">
        <Radio
          name="holiday-calendar"
          value={form.calendar}
          options={[
            { value: "solar", label: "양력" },
            { value: "lunar", label: "음력" },
          ]}
          onChange={(calendar) => set({ calendar })}
        />
        <HelpTip label="양력·음력 도움말">
          음력으로 넣으면 고른 연도의 양력 날짜로 바꿔서 표시해요. 그 달에 없는 음력 30일은 29일로 표시해요.
        </HelpTip>
      </div>
      <div className="grid grid-cols-[1fr_1fr_2fr] gap-1.5">
        <select aria-label="월" className={inputClass} value={form.month} onChange={(e) => set({ month: +e.target.value })}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}월
            </option>
          ))}
        </select>
        <select aria-label="일" className={inputClass} value={Math.min(form.day, maxDay)} onChange={(e) => set({ day: +e.target.value })}>
          {Array.from({ length: maxDay }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}일
            </option>
          ))}
        </select>
        <input className={inputClass} placeholder="이름 (예: 엄마 생일)" value={form.name} onChange={(e) => set({ name: e.target.value })} />
      </div>

      <div className="flex items-center justify-between gap-2">
        <Radio name="holiday-color" value={form.colorMode} options={COLOR_MODES} onChange={(colorMode) => set({ colorMode })} />
        <input
          type="color"
          aria-label="기념일 색"
          value={form.color}
          disabled={form.colorMode === "none"}
          onChange={(e) => set({ color: e.target.value })}
          className="h-7 w-10 cursor-pointer rounded-md border border-stone-200 bg-white p-0.5 disabled:cursor-not-allowed disabled:opacity-30"
        />
      </div>

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-1.5 text-[13px] text-stone-600">
          <input type="checkbox" checked={form.isOff} onChange={(e) => set({ isOff: e.target.checked })} />
          휴일로 표시 (빨간 날)
        </label>
        <button type="submit" className="rounded-lg bg-stone-900 px-3 py-1.5 text-[13px] text-white disabled:opacity-40" disabled={!form.name.trim()}>
          추가
        </button>
      </div>
    </form>
  );
}

export function CustomHolidayList({ items, onRemove }: { items: CustomHoliday[]; onRemove: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <ul className="flex flex-col divide-y divide-stone-100 rounded-lg border border-stone-200">
      {items.map((h) => {
        const mode = h.colorMode ?? "none";
        return (
          <li key={h.id} className="flex items-center gap-2 px-2.5 py-1.5 text-[13px]">
            <span className="w-16 shrink-0 text-stone-500">
              {h.calendar === "lunar" && <span className="mr-0.5 text-[11px]">음</span>}
              {h.month}/{h.day}
            </span>
            <span
              className="flex size-5 shrink-0 items-center justify-center rounded text-[11px] font-bold"
              style={mode === "background" ? { background: h.color } : mode === "text" ? { color: h.color } : undefined}
              title={mode === "text" ? "글자색" : mode === "background" ? "배경색" : undefined}
              data-testid={`swatch-${h.id}`}
            >
              {mode === "none" ? "" : "가"}
            </span>
            <span className={`flex-1 truncate ${h.isOff ? "text-red-600" : "text-stone-800"}`}>{h.name}</span>
            <button type="button" onClick={() => onRemove(h.id)} className="text-stone-400 hover:text-stone-800" aria-label={`${h.name} 삭제`}>
              ✕
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function CustomHolidaySection() {
  const items = useDoc((s) => s.doc.customHolidays);
  const add = useDoc((s) => s.addCustomHoliday);
  const remove = useDoc((s) => s.removeCustomHoliday);
  return (
    <Section title="기념일 · 커스텀 공휴일">
      <CustomHolidayForm onAdd={add} />
      <CustomHolidayList items={items} onRemove={remove} />
    </Section>
  );
}
