import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

GlobalWorkerOptions.workerSrc = new URL('assets/pdf.worker.min.mjs', document.baseURI).toString();

export interface PdfOverlay {
  id: string;
  page: number;
  kind: 'text' | 'signature' | 'drawing';
  text: string;
  image: string;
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
      const height = overlay.kind === 'drawing' ? width * 0.3 : overlay.fontSize * 1.3;
      const [left, bottom] = viewport.convertToPdfPoint(x, y + height);
      const rotation = degrees(page.getRotation().angle);
      const unitScale = Math.hypot(viewport.transform[0], viewport.transform[1]);

      if (overlay.cover) {
        page.drawRectangle({ x: left, y: bottom, width: width / unitScale, height: height / unitScale, rotate: rotation, color: rgb(1, 1, 1) });
      }
      if (overlay.kind === 'drawing') {
        const image = await document.embedPng(overlay.image);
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
