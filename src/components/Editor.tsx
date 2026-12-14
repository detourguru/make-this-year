"use client";

import { useRef, useState } from "react";
import { saveImage } from "@/lib/images";
import { useDoc } from "@/lib/store";
import { ExportDialog } from "./ExportDialog";
import { useAssetLoader, useHydrated } from "./hooks";
import { PageCanvas } from "./PageCanvas";
import { PhotoToolbar } from "./PhotoToolbar";
import { PreviewModal } from "./PreviewModal";
import { DESKTOP_QUERY, Sidebar } from "./Sidebar";
import { Thumbnails } from "./Thumbnails";

export function Editor() {
  const hydrated = useHydrated();
  if (!hydrated) {
    return <div className="flex h-dvh items-center justify-center text-sm text-stone-400">불러오는 중…</div>;
  }
  return <EditorInner />;
}

function EditorInner() {
  useAssetLoader();
  const page = useDoc((s) => s.page);
  const year = useDoc((s) => s.doc.year);
  const setImage = useDoc((s) => s.setImage);
  const [exporting, setExporting] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  // 데스크톱은 펼친 채, 모바일은 접은 채로 시작
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);
  const [dropping, setDropping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    setError(null);
    if (!file.type.startsWith("image/")) return setError("이미지 파일만 올릴 수 있어요.");
    try {
      setImage(page, await saveImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 불러오지 못했어요.");
    }
  };

  return (
    <div className="flex h-dvh flex-col bg-stone-100 text-stone-900">
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-stone-200 bg-white px-3 md:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen((o) => !o)}
            aria-expanded={sidebarOpen}
            aria-controls="settings-sidebar"
            aria-label="설정"
            data-testid="settings-toggle"
            className={`flex items-center gap-1.5 -ml-1 rounded-lg p-1.5 leading-none text-stone-800 transition md:border md:px-2.5 md:py-2 md:text-[13px] ${
              sidebarOpen
                ? "md:border-stone-900 md:bg-stone-900 md:text-white"
                : "md:border-stone-200 md:text-stone-700 md:hover:border-stone-400"
            }`}
          >
            {/* 글리프(☰)는 폰트마다 기준선이 달라 제목과 어긋나서 SVG로 그린다 */}
            <svg aria-hidden data-testid="hamburger-icon" viewBox="0 0 20 20" className="block size-5 md:size-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M3 5.5h14M3 10h14M3 14.5h14" />
            </svg>
            <span className="hidden md:inline">설정</span>
          </button>
          <h1 className="truncate text-[15px] font-semibold tracking-tight">
            Make This Year <span className="ml-1 hidden font-normal text-stone-400 sm:inline">{year} 달력 만들기</span>
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          <button
            type="button"
            onClick={() => setPreviewing(true)}
            className="rounded-lg border border-stone-200 px-3 py-2 text-[13px] text-stone-700 hover:border-stone-400 md:px-4"
          >
            미리보기
          </button>
          <button
            type="button"
            onClick={() => setExporting(true)}
            className="rounded-lg bg-stone-900 px-3 py-2 text-[13px] font-medium text-white hover:bg-stone-700 md:px-4"
          >
            내보내기
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex min-w-0 flex-1 flex-col">
          <div
            className={`relative min-h-0 flex-1 p-2 md:p-8 ${dropping ? "bg-stone-200" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDropping(true);
            }}
            onDragLeave={() => setDropping(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDropping(false);
              const f = e.dataTransfer.files[0];
              if (f) void upload(f);
            }}
          >
            <PageCanvas pageIndex={page} interactive onPickPhoto={() => fileRef.current?.click()} />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              data-testid="canvas-file-input"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
                e.target.value = "";
              }}
            />
            {dropping && (
              <div className="pointer-events-none absolute inset-4 flex items-center justify-center rounded-2xl border-2 border-dashed border-stone-400 text-sm text-stone-600">
                여기에 놓으면 이 페이지 사진으로 들어가요
              </div>
            )}
          </div>
          <PhotoToolbar onUpload={upload} error={error} />
          <Thumbnails />
        </main>
      </div>

      {previewing && <PreviewModal onClose={() => setPreviewing(false)} />}
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
    </div>
  );
}
