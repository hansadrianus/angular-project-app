import { degrees, PDFDocument, PDFName, rgb, StandardFonts } from 'pdf-lib';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

GlobalWorkerOptions.workerSrc = new URL('assets/pdf.worker.min.mjs', document.baseURI).toString();

export interface PdfOverlay {
  id: string;
  page: number;
  kind: 'text' | 'signature' | 'drawing' | 'image';
  text: string;
  image: string;
  imageAspectRatio?: number;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  cover: boolean;
}

export interface PdfDraft {
  name: string;
  bytes: ArrayBuffer;
  overlays: PdfOverlay[];
}

export async function movePdfPage(
  bytes: ArrayBuffer, overlays: PdfOverlay[], from: number, to: number,
): Promise<{ bytes: ArrayBuffer; overlays: PdfOverlay[] }> {
  const document = await PDFDocument.load(bytes.slice(0));
  const count = document.getPageCount();
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || from > count || to < 1 || to > count) {
    throw new Error('Invalid page position.');
  }
  if (from === to) return { bytes: bytes.slice(0), overlays: overlays.map((item) => ({ ...item })) };
  const page = document.getPage(from - 1);
  for (const name of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) {
    const key = PDFName.of(name);
    const value = page.node.getInheritableAttribute(key);
    if (value) page.node.set(key, value);
  }
  document.removePage(from - 1);
  document.insertPage(to - 1, page);
  const updated = overlays.map((item) => {
    let pageNumber = item.page;
    if (pageNumber === from) pageNumber = to;
    else if (from < to && pageNumber > from && pageNumber <= to) pageNumber--;
    else if (from > to && pageNumber >= to && pageNumber < from) pageNumber++;
    return { ...item, page: pageNumber };
  });
  return { bytes: new Uint8Array(await document.save()).buffer, overlays: updated };
}

export async function mergePdfs(base: ArrayBuffer, additions: ArrayBuffer[]): Promise<Uint8Array> {
  const document = await PDFDocument.load(base.slice(0));
  for (const bytes of additions) {
    const source = await PDFDocument.load(bytes.slice(0));
    if (source.catalog.AcroForm()?.has(PDFName.of('XFA'))) {
      throw new Error('PDFs with XFA forms cannot be merged.');
    }
    const form = source.getForm();
    if (form.getFields().length) {
      form.flatten();
    }
    const pages = await document.copyPages(source, source.getPageIndices());
    for (const page of pages) document.addPage(page);
  }
  return document.save();
}

export async function exportPdf(bytes: ArrayBuffer, overlays: PdfOverlay[]): Promise<Uint8Array> {
  const document = await PDFDocument.load(bytes.slice(0));
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const italic = await document.embedFont(StandardFonts.HelveticaOblique);
  const task = getDocument({ data: bytes.slice(0) });
  try {
    const preview = await task.promise;
    for (const overlay of overlays) {
      const page = document.getPage(overlay.page - 1);
      const viewport = (await preview.getPage(overlay.page)).getViewport({ scale: 1 });
      const x = (overlay.x / 100) * viewport.width;
      const y = (overlay.y / 100) * viewport.height;
      const width = (overlay.width / 100) * viewport.width;
      const isImage = overlay.kind === 'drawing' || overlay.kind === 'image';
      const height = isImage ? width / (overlay.imageAspectRatio ?? (10 / 3)) : overlay.fontSize * 1.3;
      const [left, bottom] = viewport.convertToPdfPoint(x, y + height);
      const rotation = degrees(page.getRotation().angle);
      const unitScale = Math.hypot(viewport.transform[0], viewport.transform[1]);

      if (overlay.cover) {
        page.drawRectangle({ x: left, y: bottom, width: width / unitScale, height: height / unitScale, rotate: rotation, color: rgb(1, 1, 1) });
      }
      if (isImage) {
        const image = overlay.image.startsWith('data:image/jpeg;')
          ? await document.embedJpg(overlay.image)
          : await document.embedPng(overlay.image);
        page.drawImage(image, { x: left, y: bottom, width: width / unitScale, height: height / unitScale, rotate: rotation });
      } else {
        const font = overlay.kind === 'signature' ? italic : regular;
        let textWidth: number;
        try {
          textWidth = font.widthOfTextAtSize(overlay.text, overlay.fontSize);
        } catch (error) {
          if (error instanceof Error && error.message.includes('WinAnsi cannot encode')) {
            throw new Error('Some characters cannot be exported with the built-in Helvetica font. Use supported Western characters.');
          }
          throw error;
        }
        if (textWidth > width) {
          throw new Error(`Text on page ${overlay.page} is wider than its box. Increase the width or reduce the font size.`);
        }
        const [textX, textY] = viewport.convertToPdfPoint(x, y + overlay.fontSize);
        page.drawText(overlay.text, { x: textX, y: textY, size: overlay.fontSize / unitScale, font, rotate: rotation, color: rgb(0, 0, 0) });
      }
    }
    return await document.save();
  } finally {
    await task.destroy();
  }
}

const databaseName = 'projectflow-pdf-editor';
const storeName = 'draft';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function saveDraft(draft: PdfDraft): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).put(draft, 'current');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Saving was cancelled.'));
    });
  } finally {
    database.close();
  }
}

export async function loadDraft(): Promise<PdfDraft | undefined> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(storeName, 'readonly').objectStore(storeName).get('current');
      request.onsuccess = () => resolve(request.result as PdfDraft | undefined);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}
