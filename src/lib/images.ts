import { createStore, del, get, set } from "idb-keyval";
import type { ImageMeta } from "./types";

const PREVIEW_MAX = 1800;

let store: ReturnType<typeof createStore> | null = null;
function imageStore() {
  store ??= createStore("make-this-year-images", "blobs");
  return store;
}

export async function decode(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    throw new Error("이 브라우저에서 열 수 없는 이미지예요. JPG나 PNG로 바꿔서 올려 주세요. (HEIC는 지원하지 않아요)");
  }
}

export async function saveImage(file: File): Promise<ImageMeta> {
  const bmp = await decode(file);
  const meta: ImageMeta = {
    id: crypto.randomUUID(),
    name: file.name,
    width: bmp.width,
    height: bmp.height,
  };
  previews.set(meta.id, Promise.resolve(downscale(bmp)));
  await set(meta.id, file, imageStore());
  return meta;
}

export async function deleteImage(id: string) {
  previews.delete(id);
  await del(id, imageStore());
}

/** 내보내기용 원본. 다 쓰면 close() 할 것 */
export async function loadOriginal(id: string): Promise<ImageBitmap | null> {
  const blob = await get<Blob>(id, imageStore());
  return blob ? decode(blob) : null;
}

const previews = new Map<string, Promise<CanvasImageSource | null>>();

function downscale(bmp: ImageBitmap): CanvasImageSource {
  const ratio = Math.min(1, PREVIEW_MAX / Math.max(bmp.width, bmp.height));
  if (ratio === 1) return bmp;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * ratio);
  canvas.height = Math.round(bmp.height * ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas;
}

/** 화면용 축소본(캐시됨) */
export function loadPreview(id: string) {
  let p = previews.get(id);
  if (!p) {
    p = loadOriginal(id)
      .then((bmp) => (bmp ? downscale(bmp) : null))
      .catch(() => null);
    previews.set(id, p);
  }
  return p;
}
