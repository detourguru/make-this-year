import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { pad2 } from "./calendar";
import { ensureFonts } from "./fonts";
import { holidayIndex } from "./holidays";
import { loadOriginal } from "./images";
import { MONTH_NAMES_EN } from "./presets";
import { docFonts, docText, pageSizePx, renderPage } from "./render";
import type { CalendarDoc, Holiday } from "./types";

export interface ExportOptions {
  dpi: number;
  combinedPdf: boolean;
  pagePdfs: boolean;
  /** 페이지별 PNG 이미지 */
  pngs: boolean;
}

/** 대부분의 브라우저(특히 Safari)에서 안전한 캔버스 최대 픽셀 수 */
const MAX_CANVAS_AREA = 16_000_000;
const MM_TO_PT = 72 / 25.4;

export function pageIndexes(doc: CalendarDoc) {
  return doc.cover.enabled ? [0, ...Array.from({ length: 12 }, (_, i) => i + 1)] : Array.from({ length: 12 }, (_, i) => i + 1);
}

export function pageName(index: number) {
  return `${pad2(index)}-${index === 0 ? "cover" : MONTH_NAMES_EN[index - 1].toLowerCase()}`;
}

/** 내보낼 때 1mm당 픽셀. 화면 배경은 정확한 픽셀 크기가 나오게, 인쇄용은 DPI 기준. */
export function exportPxPerMm(doc: CalendarDoc, dpi: number) {
  const px = doc.paper.pixels;
  return px ? px.width / doc.paper.widthMm : safeDpi(doc, dpi) / 25.4;
}

/** 요청한 DPI가 캔버스 한계를 넘으면 낮춘 값 */
export function safeDpi(doc: CalendarDoc, dpi: number) {
  const { width, height } = pageSizePx(doc, dpi / 25.4);
  const area = width * height;
  return area <= MAX_CANVAS_AREA ? dpi : Math.floor(dpi * Math.sqrt(MAX_CANVAS_AREA / area));
}

function encode(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg") {
  return new Promise<Uint8Array>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? b.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject) : reject(new Error("이미지 변환 실패"))),
      type,
      0.92,
    ),
  );
}

/** ZIP 안 파일 경로. 이미지는 PNG(무손실), PDF 안의 페이지는 용량 때문에 고화질 JPEG */
export function pageFiles(index: number) {
  const name = pageName(index);
  return { png: `images/${name}.png`, pdf: `pdf/${name}.pdf` };
}

/** 무엇을 내보내든 최소 하나는 골라야 한다 */
export function hasOutput(opts: ExportOptions) {
  return opts.combinedPdf || opts.pagePdfs || opts.pngs;
}

/** 내보내기 창의 기본 선택: 화면 배경은 PNG만, 인쇄용은 합본 PDF + PNG */
export function defaultExportOptions(doc: CalendarDoc): ExportOptions {
  return doc.paper.pixels
    ? { dpi: 300, combinedPdf: false, pagePdfs: false, pngs: true }
    : { dpi: 300, combinedPdf: true, pagePdfs: false, pngs: true };
}

async function addPdfPage(pdf: PDFDocument, jpg: Uint8Array, doc: CalendarDoc) {
  const b = doc.paper.bleedMm * MM_TO_PT;
  const w = (doc.paper.widthMm + 2 * doc.paper.bleedMm) * MM_TO_PT;
  const h = (doc.paper.heightMm + 2 * doc.paper.bleedMm) * MM_TO_PT;
  const image = await pdf.embedJpg(jpg);
  const page = pdf.addPage([w, h]);
  page.drawImage(image, { x: 0, y: 0, width: w, height: h });
  if (b > 0) {
    page.setBleedBox(0, 0, w, h);
    page.setTrimBox(b, b, w - 2 * b, h - 2 * b);
  }
}

export async function exportZip(
  doc: CalendarDoc,
  holidays: Holiday[],
  opts: ExportOptions,
  onProgress: (done: number, total: number) => void,
): Promise<Blob> {
  await ensureFonts(docFonts(doc), docText(doc, holidays));
  const index = holidayIndex(doc.year, holidays, doc.customHolidays);
  const pages = pageIndexes(doc);
  const pxPerMm = exportPxPerMm(doc, opts.dpi);
  const zip = new JSZip();
  const combined = opts.combinedPdf ? await PDFDocument.create() : null;

  const canvas = document.createElement("canvas");
  Object.assign(canvas, pageSizePx(doc, pxPerMm));
  const ctx = canvas.getContext("2d")!;

  for (const [n, i] of pages.entries()) {
    onProgress(n, pages.length);
    const id = doc.photos[i].imageId;
    const original = id ? await loadOriginal(id) : null;
    renderPage(ctx, doc, i, { pxPerMm, images: id && original ? { [id]: original } : {}, holidays: index });
    original?.close();

    const files = pageFiles(i);
    if (opts.pngs) zip.file(files.png, await encode(canvas, "image/png"));
    if (combined || opts.pagePdfs) {
      const jpg = await encode(canvas, "image/jpeg");
      if (combined) await addPdfPage(combined, jpg, doc);
      if (opts.pagePdfs) {
        const single = await PDFDocument.create();
        await addPdfPage(single, jpg, doc);
        zip.file(files.pdf, await single.save());
      }
    }
  }
  if (combined) zip.file(`calendar-${doc.year}.pdf`, await combined.save());

  onProgress(pages.length, pages.length);
  canvas.width = canvas.height = 0;
  return zip.generateAsync({ type: "blob", compression: "STORE" });
}
