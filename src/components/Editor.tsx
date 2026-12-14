"use client";

import { useState } from "react";
import { saveImage } from "@/lib/images";
import { useDoc } from "@/lib/store";
import { ExportDialog } from "./ExportDialog";
import { useAssetLoader, useHydrated } from "./hooks";
import { PageCanvas } from "./PageCanvas";
import { PhotoToolbar } from "./PhotoToolbar";
import { PreviewModal } from "./PreviewModal";
import { Sidebar } from "./Sidebar";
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
  const [dropping, setDropping] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-stone-200 bg-white px-5">
        <h1 className="text-[15px] font-semibold tracking-tight">
          Make This Year <span className="ml-1 font-normal text-stone-400">{year} 달력 만들기</span>
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewing(true)}
            className="rounded-lg border border-stone-200 px-4 py-2 text-[13px] text-stone-700 hover:border-stone-400"
          >
            미리보기
          </button>
          <button
            type="button"
            onClick={() => setExporting(true)}
            className="rounded-lg bg-stone-900 px-4 py-2 text-[13px] font-medium text-white hover:bg-stone-700"
          >
            내보내기
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col">
          <div
            className={`relative min-h-0 flex-1 p-8 ${dropping ? "bg-stone-200" : ""}`}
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
            <PageCanvas pageIndex={page} interactive />
            <button
              type="button"
              onClick={() => setPreviewing(true)}
              className="absolute top-3 right-3 rounded-md bg-white/90 px-2.5 py-1 text-[12px] text-stone-600 shadow-sm hover:text-stone-900"
            >
              크게 보기
            </button>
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
