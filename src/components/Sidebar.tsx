"use client";

import { useState } from "react";
import { daysInMonth } from "@/lib/calendar";
import { applyTheme, FONTS, FRAMES, LAYOUTS, PAPER_PRESETS, THEMES } from "@/lib/presets";
import { useAssets, useDoc } from "@/lib/store";
import type { CalendarDoc, ThemeId } from "@/lib/types";
import { Field, FramePicker, inputClass, NumberInput, Section, Segmented, Toggle } from "./ui";

export function Sidebar() {
  return (
    <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-r border-stone-200 bg-white">
      <BasicSection />
      <CalendarSection />
      <DesignSection />
      <CustomHolidaySection />
      <CoverSection />
      <ResetSection />
    </aside>
  );
}

function BasicSection() {
  const doc = useDoc((s) => s.doc);
  const update = useDoc((s) => s.update);
  const updatePaper = useDoc((s) => s.updatePaper);
  const { widthMm: w, heightMm: h, presetId, bleedMm } = doc.paper;
  const landscape = w > h;

  const pickPreset = (id: string) => {
    const p = PAPER_PRESETS.find((x) => x.id === id);
    if (!p || id === "custom") return updatePaper({ presetId: "custom" });
    // 탁상용처럼 원래 가로인 규격은 그대로, 나머지는 현재 방향을 유지
    const [pw, ph] = landscape === p.w > p.h ? [p.w, p.h] : [p.h, p.w];
    updatePaper({ presetId: id, widthMm: pw, heightMm: ph });
  };

  return (
    <Section title="기본">
      <Field label="연도">
        <NumberInput value={doc.year} min={1950} max={2050} onChange={(year) => update({ year })} />
      </Field>
      <Field label="용지">
        <select className={inputClass} value={presetId} onChange={(e) => pickPreset(e.target.value)}>
          {PAPER_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
              {p.w ? ` (${p.w}×${p.h}mm)` : ""}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="가로">
          <NumberInput value={w} min={50} max={1000} suffix="mm" onChange={(v) => updatePaper({ widthMm: v, presetId: "custom" })} />
        </Field>
        <Field label="세로">
          <NumberInput value={h} min={50} max={1000} suffix="mm" onChange={(v) => updatePaper({ heightMm: v, presetId: "custom" })} />
        </Field>
      </div>
      <Segmented
        value={landscape ? "landscape" : "portrait"}
        options={[
          { value: "portrait", label: "세로 방향" },
          { value: "landscape", label: "가로 방향" },
        ]}
        onChange={(v) => {
          if ((v === "landscape") !== landscape) updatePaper({ widthMm: h, heightMm: w });
        }}
      />
      <Field label="재단 여백 (bleed)" hint="인쇄소에서 요구할 때만 쓰세요. 보통 3mm예요. 미리보기의 분홍 점선이 재단선입니다.">
        <NumberInput value={bleedMm} min={0} max={10} step={0.5} suffix="mm" onChange={(v) => updatePaper({ bleedMm: v })} />
      </Field>
    </Section>
  );
}

function CalendarSection() {
  const doc = useDoc((s) => s.doc);
  const update = useDoc((s) => s.update);
  const source = useAssets((s) => s.holidays?.source);

  return (
    <Section title="달력">
      <Field label="한 주의 시작">
        <Segmented
          value={doc.weekStart}
          options={[
            { value: 0, label: "일요일" },
            { value: 1, label: "월요일" },
          ]}
          onChange={(weekStart) => update({ weekStart })}
        />
      </Field>
      <Field label="월 표기">
        <Segmented
          value={doc.monthLabel}
          options={[
            { value: "ko", label: "1월" },
            { value: "en", label: "January" },
            { value: "num", label: "01" },
          ]}
          onChange={(monthLabel) => update({ monthLabel })}
        />
      </Field>
      <Field label="음력 표시">
        <Segmented
          value={doc.lunar}
          options={[
            { value: "off", label: "끄기" },
            { value: "key", label: "1일·15일" },
            { value: "all", label: "매일" },
          ]}
          onChange={(lunar) => update({ lunar })}
        />
      </Field>
      <Toggle label="공휴일 이름 표시" checked={doc.showHolidayNames} onChange={(showHolidayNames) => update({ showHolidayNames })} />
      <p className="text-[11px] text-stone-500">
        공휴일:{" "}
        {source === "api" ? "공공데이터포털 특일정보" : source === "computed" ? "내장 계산값 (임시공휴일·선거일 제외)" : "불러오는 중…"}
      </p>
    </Section>
  );
}

const COLOR_FIELDS: { key: keyof CalendarDoc["colors"]; label: string }[] = [
  { key: "background", label: "배경" },
  { key: "text", label: "글자" },
  { key: "line", label: "선" },
  { key: "muted", label: "보조 글자" },
  { key: "accent", label: "월 제목" },
  { key: "sunday", label: "일요일·휴일" },
  { key: "saturday", label: "토요일" },
];

function DesignSection() {
  const doc = useDoc((s) => s.doc);
  const update = useDoc((s) => s.update);
  const updateColors = useDoc((s) => s.updateColors);

  const handdrawn = THEMES[doc.theme].grid === "handdrawn";

  return (
    <Section title="디자인">
      <Field label="달력 테마" hint="테마를 고르면 폰트와 색상이 같이 바뀌어요. 그다음 따로 조정할 수 있어요.">
        <div className="flex flex-col gap-1">
          {(Object.keys(THEMES) as ThemeId[]).map((id) => {
            const t = THEMES[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => useDoc.setState((s) => ({ doc: applyTheme(s.doc, id) }))}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition ${
                  doc.theme === id ? "border-stone-900 bg-stone-50" : "border-stone-200 hover:border-stone-400"
                }`}
              >
                <span className="flex shrink-0 overflow-hidden rounded border border-stone-200">
                  {[t.colors.background, t.colors.line, t.colors.accent].map((col, i) => (
                    <span key={i} className="h-6 w-3" style={{ background: col }} />
                  ))}
                </span>
                <span className="flex flex-col">
                  <span className={`text-[13px] ${doc.theme === id ? "font-medium text-stone-900" : "text-stone-700"}`}>{t.label}</span>
                  <span className="text-[11px] text-stone-500">{t.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Field>
      {handdrawn && (
        <>
          <Toggle label="빈 칸에 NOTES 라벨" checked={doc.showNotes} onChange={(showNotes) => update({ showNotes })} />
          <Toggle label="달력 아래 연도 표시" checked={doc.showYearFooter} onChange={(showYearFooter) => update({ showYearFooter })} />
        </>
      )}
      <Field label="레이아웃">
        <div className="flex flex-col gap-1">
          {LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => update({ layout: l.id })}
              className={`rounded-lg border px-3 py-2 text-left text-[13px] transition ${
                doc.layout === l.id ? "border-stone-900 bg-stone-50 font-medium" : "border-stone-200 text-stone-600 hover:border-stone-400"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </Field>
      <Field label="기본 프레임" hint="페이지마다 따로 바꿀 수도 있어요.">
        <FramePicker value={doc.frame} options={FRAMES} onChange={(frame) => update({ frame })} />
      </Field>
      {(["title", "body"] as const).map((k) => (
        <Field key={k} label={k === "title" ? "제목 폰트" : "본문 폰트"}>
          <select
            className={inputClass}
            value={doc.fonts[k]}
            onChange={(e) => update({ fonts: { ...doc.fonts, [k]: e.target.value } })}
          >
            {FONTS.map((f) => (
              <option key={f.family} value={f.family}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
      ))}
      <Field label="색상">
        <div className="grid grid-cols-4 gap-1.5">
          {COLOR_FIELDS.map((c) => (
            <label key={c.key} className="flex flex-col items-center gap-1 text-[10px] text-stone-500">
              <input
                type="color"
                value={doc.colors[c.key]}
                onChange={(e) => updateColors({ [c.key]: e.target.value })}
                className="h-8 w-full cursor-pointer rounded-md border border-stone-200 bg-white p-0.5"
              />
              {c.label}
            </label>
          ))}
        </div>
      </Field>
    </Section>
  );
}

function CustomHolidaySection() {
  const doc = useDoc((s) => s.doc);
  const add = useDoc((s) => s.addCustomHoliday);
  const remove = useDoc((s) => s.removeCustomHoliday);
  const [form, setForm] = useState({ month: 1, day: 1, name: "", isOff: false });
  const maxDay = daysInMonth(2024, form.month); // 윤년 기준이라 2/29도 입력 가능

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    add({ ...form, name: form.name.trim(), day: Math.min(form.day, maxDay) });
    setForm((f) => ({ ...f, name: "" }));
  };

  return (
    <Section title="기념일 · 커스텀 공휴일">
      <form onSubmit={submit} className="flex flex-col gap-2">
        <div className="grid grid-cols-[1fr_1fr_2fr] gap-1.5">
          <select className={inputClass} value={form.month} onChange={(e) => setForm({ ...form, month: +e.target.value })}>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}월
              </option>
            ))}
          </select>
          <select className={inputClass} value={Math.min(form.day, maxDay)} onChange={(e) => setForm({ ...form, day: +e.target.value })}>
            {Array.from({ length: maxDay }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}일
              </option>
            ))}
          </select>
          <input
            className={inputClass}
            placeholder="이름 (예: 엄마 생일)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-[13px] text-stone-600">
            <input type="checkbox" checked={form.isOff} onChange={(e) => setForm({ ...form, isOff: e.target.checked })} />
            휴일로 표시 (빨간 날)
          </label>
          <button type="submit" className="rounded-lg bg-stone-900 px-3 py-1.5 text-[13px] text-white disabled:opacity-40" disabled={!form.name.trim()}>
            추가
          </button>
        </div>
      </form>
      {doc.customHolidays.length > 0 && (
        <ul className="flex flex-col divide-y divide-stone-100 rounded-lg border border-stone-200">
          {doc.customHolidays.map((h) => (
            <li key={h.id} className="flex items-center gap-2 px-2.5 py-1.5 text-[13px]">
              <span className="w-14 shrink-0 text-stone-500">
                {h.month}/{h.day}
              </span>
              <span className={`flex-1 truncate ${h.isOff ? "text-red-600" : "text-stone-800"}`}>{h.name}</span>
              <button type="button" onClick={() => remove(h.id)} className="text-stone-400 hover:text-stone-800" aria-label={`${h.name} 삭제`}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function CoverSection() {
  const cover = useDoc((s) => s.doc.cover);
  const update = useDoc((s) => s.update);
  const setPage = useDoc((s) => s.setPage);
  return (
    <Section title="표지">
      <Toggle
        label="표지 페이지 사용"
        checked={cover.enabled}
        onChange={(enabled) => {
          update({ cover: { ...cover, enabled } });
          setPage(enabled ? 0 : 1);
        }}
      />
      {cover.enabled && (
        <Field label="제목" hint="비워 두면 연도만 크게 들어가요.">
          <input
            className={inputClass}
            value={cover.title}
            placeholder="예: 우리 가족 2027"
            onChange={(e) => update({ cover: { ...cover, title: e.target.value } })}
          />
        </Field>
      )}
    </Section>
  );
}

function ResetSection() {
  const reset = useDoc((s) => s.reset);
  return (
    <div className="px-5 py-4">
      <button
        type="button"
        className="text-[12px] text-stone-400 underline-offset-2 hover:text-red-600 hover:underline"
        onClick={() => {
          if (confirm("모든 설정과 사진을 지우고 처음부터 시작할까요?")) reset();
        }}
      >
        처음부터 다시 만들기
      </button>
    </div>
  );
}
