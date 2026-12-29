import { decodePDFRawStream, degrees, PDFArray, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { exportPdf, mergePdfs, movePdfPage, type PdfOverlay } from './pdf-document';
import { PdfComponent } from './pdf.component';

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: () => ({
    promise: Promise.resolve({
      numPages: 2,
      getPage: (page: number) => Promise.resolve({
        getViewport: () => page === 1
          ? { width: 400, height: 500, transform: [1, 0], convertToPdfPoint: (x: number, y: number) => [x, 500 - y] }
          : { width: 500, height: 400, transform: [0, 1], convertToPdfPoint: (x: number, y: number) => [y, x] },
        render: () => ({ promise: Promise.resolve(), cancel: () => {} }),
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

  it('exports an inserted PNG using its aspect ratio', async () => {
    const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0uUAAAAASUVORK5CYII=';
    const result = await exportPdf(await fixture(), [{ ...overlay(1), kind: 'image', image, imageAspectRatio: 2 }]);
    const commands = content(await PDFDocument.load(result), 0);
    expect(commands).toContain('200 0 0 100 0 0 cm');
    expect(commands).toContain(' Do');
  });
});

describe('PDF merge', () => {
  it('appends all pages in order and flattens fields in appended documents', async () => {
    const source = await PDFDocument.create();
    const page = source.addPage([200, 300]);
    const field = source.getForm().createTextField('name');
    field.setText('Jane');
    field.addToPage(page, { x: 10, y: 20, width: 100, height: 20 });
    const last = await PDFDocument.create();
    last.addPage([150, 250]);
    const result = await mergePdfs(await fixture(), [
      new Uint8Array(await source.save()).buffer,
      new Uint8Array(await last.save()).buffer,
    ]);
    const merged = await PDFDocument.load(result);
    expect(merged.getPageCount()).toBe(4);
    expect(merged.getPages().map((p) => p.getWidth())).toEqual([400, 400, 200, 150]);
    expect(merged.getForm().getFields()).toHaveLength(0);
    expect(content(merged, 2)).toContain(' Do');
  });

  describe('PDF page ordering', () => {
    it('moves pages and their overlays in both directions while retaining form fields', async () => {
      const doc = await PDFDocument.create();
      const first = doc.addPage([200, 300]);
      doc.addPage([300, 400]);
      doc.addPage([400, 500]);
      const field = doc.getForm().createTextField('name');
      field.setText('Jane');
      field.addToPage(first);
      const bytes = new Uint8Array(await doc.save()).buffer;
      const overlays = [1, 2, 3].map((page) => ({ ...overlay(page), id: String(page) }));
      const later = await movePdfPage(bytes, overlays, 1, 3);
      const moved = await PDFDocument.load(later.bytes);
      expect(moved.getPages().map((page) => page.getWidth())).toEqual([300, 400, 200]);
      expect(moved.getForm().getTextField('name').getText()).toBe('Jane');
      expect(later.overlays.map((item) => item.page)).toEqual([3, 1, 2]);
      const earlier = await movePdfPage(later.bytes, later.overlays, 3, 1);
      expect((await PDFDocument.load(earlier.bytes)).getPages().map((page) => page.getWidth())).toEqual([200, 300, 400]);
      expect(earlier.overlays.map((item) => item.page)).toEqual([1, 2, 3]);
      expect(overlays.map((item) => item.page)).toEqual([1, 2, 3]);
    });

    describe('PDF workspace clearing', () => {
      it('keeps the open document on cancellation and clears it after confirmation', async () => {
        TestBed.configureTestingModule({ imports: [PdfComponent], providers: [provideRouter([])] });
        const componentFixture = TestBed.createComponent(PdfComponent);
        const component = componentFixture.componentInstance;
        componentFixture.detectChanges();
        const input = {
          files: [{ name: 'document.pdf', arrayBuffer: () => fixture() }],
          value: 'document.pdf',
        };
        await component.upload({ target: input } as unknown as Event);
        component.add('text');
        const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
        await component.clear();
        expect(component.pageCount()).toBe(2);
        expect(component.overlays()).toHaveLength(1);
        await component.clear();
        expect(component.pageCount()).toBe(0);
        expect(component.name()).toBe('');
        expect(component.overlays()).toEqual([]);
        expect(component.status()).toContain('saved local draft was not deleted');
        expect(confirm).toHaveBeenCalledTimes(2);
        confirm.mockRestore();
        vi.restoreAllMocks();
        componentFixture.destroy();
      });
    });

    it('preserves inherited page attributes when a page moves between page tree branches', async () => {
      const doc = await PDFDocument.create();
      const first = doc.addPage([200, 300]);
      doc.addPage([300, 400]);
      const root = doc.catalog.Pages();
      const parent = doc.context.obj({ Type: 'Pages', Kids: [first.ref], Count: 1, MediaBox: [0, 0, 222, 333], Rotate: 90 });
      const parentRef = doc.context.register(parent);
      root.Kids().set(0, parentRef);
      parent.set(PDFName.Parent, doc.catalog.get(PDFName.of('Pages'))!);
      first.node.setParent(parentRef);
      first.node.delete(PDFName.MediaBox);
      const result = await movePdfPage(new Uint8Array(await doc.save()).buffer, [], 1, 2);
      const page = (await PDFDocument.load(result.bytes)).getPage(1);
      expect(page.getSize()).toEqual({ width: 222, height: 333 });
      expect(page.getRotation().angle).toBe(90);
    });

    it('rejects invalid page positions', async () => {
      await expect(movePdfPage(await fixture(), [], 1, 3)).rejects.toThrow('Invalid page position');
    });
  });

  describe('PDF overlay placement', () => {
    it('switches between preview and editing tools without losing the selected item', () => {
      TestBed.configureTestingModule({ imports: [PdfComponent], providers: [provideRouter([])] });
      const fixture = TestBed.createComponent(PdfComponent);
      const component = fixture.componentInstance;
      component.pageCount.set(1);
      fixture.detectChanges();

      const buttons = fixture.nativeElement.querySelectorAll('.mobile-panels button') as NodeListOf<HTMLButtonElement>;
      buttons[1].click();
      component.add('text');
      const selectedId = component.selectedId();
      fixture.detectChanges();
      expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
      expect(fixture.nativeElement.querySelector('.workspace').classList.contains('show-tools')).toBe(true);

      buttons[0].click();
      fixture.detectChanges();
      expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
      expect(fixture.nativeElement.querySelector('.workspace').classList.contains('show-tools')).toBe(false);
      expect(component.selectedId()).toBe(selectedId);
      expect(fixture.nativeElement.querySelector('.overlay')).toBeTruthy();
      fixture.destroy();
    });

    it('drags an item relative to the page and clamps it to the page bounds', () => {
      TestBed.configureTestingModule({ imports: [PdfComponent], providers: [provideRouter([])] });
      const fixture = TestBed.createComponent(PdfComponent);
      const component = fixture.componentInstance;
      const item: PdfOverlay = { ...overlay(1), id: 'signature', kind: 'drawing', x: 10, y: 20 };
      component.pageCount.set(1);
      component.overlays.set([item]);
      fixture.detectChanges();
      const page = fixture.nativeElement.querySelector('.page') as HTMLElement;
      const element = fixture.nativeElement.querySelector('.overlay') as HTMLElement;
      vi.spyOn(page, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 500));
      element.setPointerCapture = vi.fn();
      const down = {
        stopPropagation: vi.fn(), isPrimary: true, button: 0, pointerId: 7,
        currentTarget: element, clientX: 100, clientY: 100,
      } as unknown as PointerEvent;
      component.startDrag(down, item);
      component.moveDrag({ pointerId: 7, clientX: 200, clientY: 200, preventDefault: vi.fn() } as unknown as PointerEvent);
      expect(component.selectedId()).toBe(item.id);
      expect(component.selected()).toMatchObject({ x: 35, y: 40 });
      component.moveDrag({ pointerId: 7, clientX: 1000, clientY: -1000, preventDefault: vi.fn() } as unknown as PointerEvent);
      expect(component.selected()).toMatchObject({ x: 99, y: 0 });
      component.stopDrag({ pointerId: 7 } as PointerEvent);
      component.moveDrag({ pointerId: 7, clientX: 0, clientY: 0, preventDefault: vi.fn() } as unknown as PointerEvent);
      expect(component.selected()).toMatchObject({ x: 99, y: 0 });
      fixture.destroy();
    });
  });

  it('rejects invalid additions instead of producing a partial merge', async () => {
    await expect(mergePdfs(await fixture(), [new TextEncoder().encode('not a PDF').buffer])).rejects.toThrow();
  });

  it('rejects XFA forms rather than discarding their contents', async () => {
    const source = await PDFDocument.create();
    source.addPage();
    source.getForm().acroForm.dict.set(PDFName.of('XFA'), source.context.obj('form data'));
    await expect(mergePdfs(await fixture(), [new Uint8Array(await source.save()).buffer]))
      .rejects.toThrow('XFA forms');
  });
});
