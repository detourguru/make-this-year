"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { framePath, shapeBox } from "@/lib/frames";
import type { FrameShape } from "@/lib/types";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-stone-200 px-5 py-4">
      <h2 className="mb-3 text-xs font-semibold tracking-wide text-stone-500">{title}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

const TIP_WIDTH = 240;

/**
 * ? 아이콘에 마우스를 올리거나 포커스하면 뜨는 도움말.
 * 사이드바처럼 스크롤되는 영역에서 잘리지 않도록 화면 기준(fixed)으로 띄우고 화면 안으로 당긴다.
 */
export function HelpTip({
  children,
  label = "도움말",
  side = "bottom",
  size = "sm",
}: {
  children: ReactNode;
  label?: string;
  side?: "top" | "bottom";
  size?: "sm" | "md";
}) {
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const show = () => {
    const r = ref.current!.getBoundingClientRect();
    const x = Math.min(Math.max(8, r.left + r.width / 2 - TIP_WIDTH / 2), window.innerWidth - TIP_WIDTH - 8);
    setPos({ x, y: side === "bottom" ? r.bottom + 8 : r.top - 8 });
  };
  const hide = () => setPos(null);
  const open = pos !== null;

  // 휴대폰에서는 탭해도 버튼에 포커스가 안 갈 수 있어서, 탭으로 열고 바깥을 탭하면 닫는다
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.parentElement?.contains(e.target as Node)) setPos(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  return (
    <span className="inline-flex" onMouseEnter={show} onMouseLeave={hide}>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        aria-describedby={id}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.preventDefault();
          show();
        }}
        className={`flex shrink-0 items-center justify-center rounded-full border border-stone-300 leading-none text-stone-400 hover:border-stone-500 hover:text-stone-700 ${
          size === "md" ? "size-6 text-[12px]" : "size-4 text-[10px]"
        }`}
      >
        ?
      </button>
      <span
        id={id}
        role="tooltip"
        style={pos ? { left: pos.x, top: pos.y, width: TIP_WIDTH, transform: side === "top" ? "translateY(-100%)" : undefined } : undefined}
        className={`pointer-events-none fixed z-[60] rounded-lg bg-stone-900 px-3 py-2 text-[12px] font-normal leading-relaxed text-white shadow-lg ${
          pos ? "" : "hidden"
        }`}
      >
        {children}
      </span>
    </span>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 text-[13px] text-stone-700">
        {label}
        {hint && <HelpTip label={`${label} 도움말`}>{hint}</HelpTip>}
      </span>
      {children}
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-lg bg-stone-100 p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-md px-2 py-1.5 text-[13px] transition ${
            o.value === value ? "bg-white font-medium text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const inputClass =
  "w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-[13px] text-stone-900 outline-none focus:border-stone-400";

export function NumberInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  // 입력 중인 글자. 범위 밖 값("2", "20" …)도 입력하는 동안은 그대로 두고, 범위 안에 들어올 때만 반영한다.
  const [draft, setDraft] = useState<string | null>(null);
  const lo = min ?? -Infinity;
  const hi = max ?? Infinity;
  return (
    <div className="relative">
      <input
        type="number"
        inputMode="decimal"
        className={inputClass}
        value={draft ?? String(value)}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(v) && v >= lo && v <= hi) onChange(v);
        }}
        onBlur={() => {
          if (draft !== null) {
            const v = Number(draft);
            if (draft !== "" && Number.isFinite(v)) onChange(Math.min(hi, Math.max(lo, v)));
          }
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
      {suffix && <span className="pointer-events-none absolute top-1/2 right-7 -translate-y-1/2 text-xs text-stone-400">{suffix}</span>}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  help,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  help?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between text-[13px] text-stone-700">
      <span className="flex items-center gap-1.5">
        <label htmlFor={id} className="cursor-pointer">
          {label}
        </label>
        {help && <HelpTip label={`${label} 도움말`}>{help}</HelpTip>}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 rounded-full transition ${checked ? "bg-stone-900" : "bg-stone-300"}`}
      >
        <span className={`absolute top-0.5 size-4 rounded-full bg-white transition ${checked ? "left-4.5" : "left-0.5"}`} />
      </button>
    </div>
  );
}

export function FrameIcon({ shape, className }: { shape: FrameShape; className?: string }) {
  if (shape === "page") {
    // 사진이 페이지를 꽉 채우고 그 위에 달력 판이 얹힌 모양
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden data-frame="page">
        <rect x="3" y="1" width="18" height="22" rx="1" fill="currentColor" />
        <rect x="5.5" y="12" width="13" height="8.5" fill="white" opacity="0.9" />
        <path d="M5.5 15h13M5.5 18h13M9.8 12v8.5M14.2 12v8.5" stroke="currentColor" strokeWidth="0.6" opacity="0.6" />
      </svg>
    );
  }
  const box = shapeBox(shape, { x: 2, y: 2, w: 20, h: 20 });
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d={framePath(shape, box)} fill="currentColor" />
    </svg>
  );
}

export function FramePicker({
  value,
  onChange,
  options,
}: {
  value: FrameShape | null;
  onChange: (v: FrameShape) => void;
  options: { id: FrameShape; label: string }[];
}) {
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {options.map((f) => (
        <button
          key={f.id}
          type="button"
          title={f.label}
          aria-label={f.label}
          onClick={() => onChange(f.id)}
          className={`flex aspect-square items-center justify-center rounded-lg border transition ${
            value === f.id ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 text-stone-400 hover:border-stone-400 hover:text-stone-700"
          }`}
        >
          <FrameIcon shape={f.id} className="size-6" />
        </button>
      ))}
    </div>
  );
}
