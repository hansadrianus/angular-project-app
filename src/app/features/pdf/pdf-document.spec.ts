import { decodePDFRawStream, degrees, PDFArray, PDFDocument, PDFRawStream } from 'pdf-lib';
import { exportPdf, type PdfOverlay } from './pdf-document';

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: () => ({
    promise: Promise.resolve({
      getPage: (page: number) => Promise.resolve({
        getViewport: () => page === 1
          ? { width: 400, height: 500, transform: [1, 0], convertToPdfPoint: (x: number, y: number) => [x, 500 - y] }
          : { width: 500, height: 400, transform: [0, 1], convertToPdfPoint: (x: number, y: number) => [y, x] },
      }),
    }),
    destroy: () => Promise.resolve(),
  }),
}));

const overlay = (page: number): PdfOverlay => ({
  id: 'item', page, kind: 'text', text: 'Replacement', image: '',
  x: 10, y: 10, width: 50, fontSize: 16, cover: true,
});

async function fixture(): Promise<ArrayBuffer> {
  const document = await PDFDocument.create();
  document.addPage([400, 500]).drawText('Original');
  document.addPage([400, 500]).setRotation(degrees(90));
  return new Uint8Array(await document.save()).buffer;
}

function content(document: PDFDocument, index: number): string {
  const contents = document.getPage(index).node.Contents();
  const references = contents instanceof PDFArray ? contents.asArray() : [contents];
  return references.map((reference) => {
    const stream = document.context.lookup(reference);
    return stream instanceof PDFRawStream
      ? new TextDecoder().decode(decodePDFRawStream(stream).decode())
      : '';
  }).join('\n');
}

describe('PDF export', () => {
  it('preserves original text and adds a cover and replacement on the selected page', async () => {
    const result = await exportPdf(await fixture(), [overlay(1)]);
    const document = await PDFDocument.load(result);
    expect(document.getPageCount()).toBe(2);
    expect(content(document, 0)).toContain('<4F726967696E616C>');
    expect(content(document, 0)).toContain('<5265706C6163656D656E74>');
    expect(content(document, 0)).toContain('1 1 1 rg');
    expect(content(document, 0)).toContain('200 20.8 l');
    expect(content(document, 1)).not.toContain('<5265706C6163656D656E74>');
  });

  it('places and rotates text in the coordinate system of a rotated page', async () => {
    const result = await exportPdf(await fixture(), [overlay(2)]);
    const commands = content(await PDFDocument.load(result), 1);
    expect(commands).toContain('<5265706C6163656D656E74>');
    expect(commands).toMatch(/1 -1 .* 56 50 Tm/);
  });

  it('rejects text that will not fit instead of silently clipping the export', async () => {
    await expect(exportPdf(await fixture(), [{ ...overlay(1), width: 1 }])).rejects.toThrow('wider than its box');
  });

  it('explains when characters are not supported by the built-in font', async () => {
    await expect(exportPdf(await fixture(), [{ ...overlay(1), text: '日本語' }])).rejects.toThrow('built-in Helvetica');
  });
});
