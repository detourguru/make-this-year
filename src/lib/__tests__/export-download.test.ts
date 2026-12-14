// @vitest-environment jsdom
import JSZip from "jszip";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { defaultDoc } from "../presets";

vi.mock("../fonts", () => ({ ensureFonts: vi.fn(async () => {}) }));
vi.mock("../images", () => ({ loadOriginal: vi.fn(async () => null) }));
vi.mock("../render", async (orig) => ({ ...(await orig<typeof import("../render")>()), renderPage: vi.fn() }));

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => ({})) as never;
  // 실제 인코딩 대신 형식이 드러나는 몇 바이트
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback, type?: string) {
    const bytes = new TextEncoder().encode(type ?? "?");
    cb({ arrayBuffer: async () => bytes.buffer } as unknown as Blob);
  };
});

/** jsdom Blob에는 arrayBuffer()가 없어서 FileReader로 읽는다 */
const bytesOf = (blob: Blob) =>
  new Promise<Uint8Array>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer));
    r.readAsArrayBuffer(blob);
  });

const doc = { ...defaultDoc(), year: 2027, paper: { ...defaultDoc().paper, widthMm: 20, heightMm: 30 } };
const base = { dpi: 72, combinedPdf: false, pagePdfs: false, pngs: true };

describe("exportDownload", () => {
  it("한 달 PNG는 ZIP 없이 PNG 파일 하나", async () => {
    const { exportDownload } = await import("../export");
    const progress = vi.fn();
    const { blob, filename } = await exportDownload(doc, [], { ...base, pages: [5] }, progress);
    expect(filename).toBe("calendar-2027-05-may.png");
    expect(blob.type).toBe("image/png");
    expect(new TextDecoder().decode(await bytesOf(blob))).toBe("image/png");
    expect(progress).toHaveBeenLastCalledWith(1, 1);
  });

  it("여러 달이면 고른 달만 든 ZIP", async () => {
    const { exportDownload } = await import("../export");
    const { blob, filename } = await exportDownload(doc, [], { ...base, pages: [2, 7] }, () => {});
    expect(filename).toBe("calendar-2027.zip");
    const zip = await JSZip.loadAsync(await bytesOf(blob));
    expect(Object.keys(zip.files).filter((f) => !zip.files[f].dir).sort()).toEqual(["images/02-february.png", "images/07-july.png"]);
  });
});
