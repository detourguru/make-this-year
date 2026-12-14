"use client";

import { usesPageFrame } from "@/lib/layout";
import { applyTheme, FONTS, FRAMES, PAPER_PRESETS, paperForPreset, swapOrientation, THEMES, withPixels } from "@/lib/presets";
import { useAssets, useDoc } from "@/lib/store";
import type { CalendarDoc, ThemeId } from "@/lib/types";
import { CustomHolidaySection } from "./CustomHolidays";
import { Field, FramePicker, inputClass, NumberInput, Section, Segmented, Toggle } from "./ui";

/** 모바일 기준이 되는 Tailwind md 브레이크포인트 */
export const DESKTOP_QUERY = "(min-width: 768px)";

/**
 * 설정 사이드바. 접고 펼 수 있다.
 * 모바일: 왼쪽에서 나오는 서랍(배경을 누르거나 ✕로 닫음) / 데스크톱: 왼쪽에 붙고, 접으면 사라진다.
 */
export function Sidebar({ open = true, onClose }: { open?: boolean; onClose?: () => void }) {
  return (
    <>
      {open && onClose && (
        <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={onClose} aria-hidden data-testid="sidebar-backdrop" />
      )}
      <aside
        id="settings-sidebar"
        aria-label="설정"
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-y-0 left-0 z-40 flex w-[86vw] max-w-80 flex-col overflow-y-auto border-r border-stone-200 bg-white shadow-xl transition-transform md:static md:z-auto md:w-80 md:max-w-none md:shrink-0 md:shadow-none md:transition-none ${
          open ? "translate-x-0" : "-translate-x-full md:hidden"
        }`}
      >
        {onClose && (
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-3 md:hidden">
            <span className="text-[14px] font-semibold">설정</span>
            <button type="button" onClick={onClose} aria-label="설정 닫기" className="rounded-md px-2 py-1 text-stone-500 hover:bg-stone-100">
              ✕
            </button>
          </div>
        )}
        <SidebarSections />
      </aside>
    </>
  );
}

function SidebarSections() {
  return (
    <>
      <BasicSection />
      <CoverSection />
      <CalendarSection />
      <DesignSection />
      <CustomHolidaySection />
      <ResetSection />
    </>
  );
}

function BasicSection() {
  const doc = useDoc((s) => s.doc);
  const update = useDoc((s) => s.update);
  const updatePaper = useDoc((s) => s.updatePaper);
  const paper = doc.paper;
  const { widthMm: w, heightMm: h, presetId, bleedMm, pixels } = paper;
  const landscape = w > h;
  const group = (g: "print" | "screen") => PAPER_PRESETS.filter((p) => p.group === g);
  const optionLabel = (p: (typeof PAPER_PRESETS)[number]) =>
    p.px ? `${p.label} (${p.px[0]}×${p.px[1]}px)` : p.w ? `${p.label} (${p.w}×${p.h}mm)` : p.label;

  return (
    <Section title="기본">
      <Field label="연도">
        <NumberInput value={doc.year} min={1950} max={2050} onChange={(year) => update({ year })} />
      </Field>
      <Field label="크기" hint="인쇄용은 mm, 화면 배경(휴대폰·노트북)은 기기 해상도 그대로 픽셀로 내보내요. 화면 배경은 휴대폰 시계·카메라 버튼, 노트북 메뉴 막대·Dock에 가리지 않게 사진과 달력을 그 사이에 놓아요. 가려지는 곳은 편집 화면에 회색 띠로 보이고, 내보낸 파일에는 안 나와요.">
        <select aria-label="크기" className={inputClass} value={presetId} onChange={(e) => update({ paper: paperForPreset(e.target.value, paper) })}>
          <optgroup label="인쇄">
            {group("print").map((p) => (
              <option key={p.id} value={p.id}>
                {optionLabel(p)}
              </option>
            ))}
          </optgroup>
          <optgroup label="화면 배경">
            {group("screen").map((p) => (
              <option key={p.id} value={p.id}>
                {optionLabel(p)}
              </option>
            ))}
          </optgroup>
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        {pixels ? (
          <>
            <Field label="가로">
              <NumberInput value={pixels.width} min={320} max={8000} suffix="px" onChange={(v) => update({ paper: withPixels(paper, v, pixels.height) })} />
            </Field>
            <Field label="세로">
              <NumberInput value={pixels.height} min={320} max={8000} suffix="px" onChange={(v) => update({ paper: withPixels(paper, pixels.width, v) })} />
            </Field>
          </>
        ) : (
          <>
            <Field label="가로">
              <NumberInput value={w} min={50} max={1000} suffix="mm" onChange={(v) => updatePaper({ widthMm: v, presetId: "custom" })} />
            </Field>
            <Field label="세로">
              <NumberInput value={h} min={50} max={1000} suffix="mm" onChange={(v) => updatePaper({ heightMm: v, presetId: "custom" })} />
            </Field>
          </>
        )}
      </div>
      <Segmented
        value={landscape ? "landscape" : "portrait"}
        options={[
          { value: "portrait", label: "세로 방향" },
          { value: "landscape", label: "가로 방향" },
        ]}
        onChange={(v) => {
          if ((v === "landscape") !== landscape) update({ paper: swapOrientation(paper) });
        }}
      />
      {!pixels && (
        <Field label="재단 여백 (bleed)" hint="인쇄소에서 요구할 때만 쓰세요. 보통 3mm예요. 미리보기의 분홍 점선이 재단선입니다.">
          <NumberInput value={bleedMm} min={0} max={10} step={0.5} suffix="mm" onChange={(v) => updatePaper({ bleedMm: v })} />
        </Field>
      )}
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
      <Field label="요일 표기">
        <Segmented
          value={doc.weekdayLabel}
          options={[
            { value: "ko", label: "일 월 화" },
            { value: "en", label: "SUN MON" },
          ]}
          onChange={(weekdayLabel) => update({ weekdayLabel })}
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
      <Toggle
        label="공휴일 이름 표시"
        checked={doc.showHolidayNames}
        onChange={(showHolidayNames) => update({ showHolidayNames })}
        help={
          <>
            공휴일 출처:{" "}
            {source === "api" ? "공공데이터포털 특일정보" : source === "computed" ? "내장 계산값 (임시공휴일·선거일 제외)" : "불러오는 중…"}
          </>
        }
      />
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


  return (
    <Section title="디자인">
      <Field
        label="달력 테마"
        hint={
          <>
            테마를 고르면 폰트와 색상이 같이 바뀌어요. 그다음 따로 조정할 수 있어요.
            {(Object.keys(THEMES) as ThemeId[]).map((id) => (
              <span key={id} className="mt-1 block">
                · {THEMES[id].label}: {THEMES[id].description}
              </span>
            ))}
          </>
        }
      >
        <div className="flex flex-col gap-1">
          {(Object.keys(THEMES) as ThemeId[]).map((id) => {
            const t = THEMES[id];
            return (
              <button
                key={id}
                type="button"
                title={t.description}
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
                <span className={`text-[13px] ${doc.theme === id ? "font-medium text-stone-900" : "text-stone-700"}`}>{t.label}</span>
              </button>
            );
          })}
        </div>
      </Field>
      <Field label="기본 프레임" hint="페이지마다 따로 바꿀 수도 있어요.">
        <FramePicker value={doc.frame} options={FRAMES} onChange={(frame) => update({ frame })} />
      </Field>
      {usesPageFrame(doc) && (
        <Toggle
          label="날짜 칸도 투명하게"
          checked={doc.transparentCells}
          onChange={(transparentCells) => update({ transparentCells })}
          help="'페이지 전체' 프레임에서 날짜 칸 뒤의 배경까지 없애 달력 전체가 사진 위에 투명하게 올라가요. 사진에 따라 날짜가 잘 안 읽힐 수 있어요."
        />
      )}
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
