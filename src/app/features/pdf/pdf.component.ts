import { AfterViewInit, Component, CUSTOM_ELEMENTS_SCHEMA, computed, ElementRef, OnDestroy, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import '../../ui5-elements';
import { getDocument, type PDFDocumentLoadingTask, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';
import { exportPdf, loadDraft, mergePdfs, movePdfPage, type PdfDraft, type PdfOverlay, saveDraft } from './pdf-document';

@Component({
  selector: 'app-pdf',
  imports: [RouterLink],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './pdf.component.html',
  styleUrl: './pdf.component.css',
})
export class PdfComponent implements AfterViewInit, OnDestroy {
  readonly pageCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('pageCanvas');
  readonly signatureCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('signatureCanvas');
  readonly uploadInput = viewChild.required<ElementRef<HTMLInputElement>>('uploadInput');
  readonly pageOrderControls = viewChild.required<ElementRef<HTMLElement>>('pageOrderControls');
  readonly name = signal('');
  readonly pageCount = signal(0);
  readonly pageNumber = signal(1);
  readonly overlays = signal<PdfOverlay[]>([]);
  readonly selectedId = signal('');
  readonly selected = computed(() => this.overlays().find((item) => item.id === this.selectedId()));
  readonly pageOverlays = computed(() => this.overlays().filter((item) => item.page === this.pageNumber()));
  readonly status = signal('');
  readonly error = signal('');
  readonly busy = signal(false);
  readonly previewScale = signal(1);
  readonly mobilePanel = signal<'preview' | 'tools'>('preview');
  private previewObserver?: ResizeObserver;
  private bytes: ArrayBuffer | null = null;
  private pdf: PDFDocumentProxy | null = null;
  private loadingTask: PDFDocumentLoadingTask | null = null;
  private renderTask: RenderTask | null = null;
  private renderVersion = 0;
  private drawing = false;
  private hasDrawing = false;
  private drag: { pointerId: number; id: string; startX: number; startY: number; x: number; y: number; pageWidth: number; pageHeight: number } | null = null;

  ngAfterViewInit(): void {
    if (typeof ResizeObserver === 'undefined') return;
    const canvas = this.pageCanvas().nativeElement;
    this.previewObserver = new ResizeObserver(() => {
      if (canvas.clientWidth && canvas.width) {
        this.previewScale.set(1.2 * canvas.clientWidth / canvas.width);
      }
    });
    this.previewObserver.observe(canvas);
  }

  async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (this.bytes && !window.confirm('Replace the current document? Save your draft first if needed.')) return;
    await this.run(async () => this.open({ name: file.name, bytes: await file.arrayBuffer(), overlays: [] }));
  }

  async restore(): Promise<void> {
    if (this.bytes && !window.confirm('Replace the current document with the saved draft?')) return;
    await this.run(async () => {
      const draft = await loadDraft();
      if (!draft) throw new Error('No local draft has been saved yet.');
      await this.open(draft);
      this.status.set('Local draft restored.');
    });
  }

  async clear(): Promise<void> {
    if (!this.bytes || this.busy()) return;
    if (!window.confirm('Clear the current PDF and unsaved changes? Your saved local draft will remain.')) return;
    await this.run(async () => {
      this.renderVersion++;
      this.renderTask?.cancel();
      this.renderTask = null;
      const task = this.loadingTask;
      this.loadingTask = null;
      this.pdf = null;
      this.bytes = null;
      this.name.set('');
      this.pageCount.set(0);
      this.pageNumber.set(1);
      this.overlays.set([]);
      this.selectedId.set('');
      this.drag = null;
      this.drawing = false;
      this.clearDrawing();
      const canvas = this.pageCanvas().nativeElement;
      canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      await task?.destroy();
      this.status.set('PDF cleared. Your saved local draft was not deleted.');
    });
    this.uploadInput().nativeElement.focus();
  }

  async movePage(offset: -1 | 1): Promise<void> {
    if (!this.bytes || this.busy()) return;
    const from = this.pageNumber();
    const to = from + offset;
    if (to < 1 || to > this.pageCount()) return;
    await this.run(async () => {
      const result = await movePdfPage(this.bytes!, this.overlays(), from, to);
      const selectedId = this.selectedId();
      await this.open({ name: this.name(), ...result }, to);
      this.selectedId.set(selectedId);
      this.status.set(`Page moved to position ${to} of ${this.pageCount()}. Save the draft or download to keep the new order.`);
    });
    this.pageOrderControls().nativeElement.focus();
  }

  async merge(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!this.bytes || !files.length) return;
    await this.run(async () => {
      const additions: ArrayBuffer[] = [];
      for (const file of files) {
        try {
          additions.push(await file.arrayBuffer());
        } catch {
          throw new Error(`Could not read "${file.name}".`);
        }
      }
      let merged: Uint8Array;
      try {
        merged = await mergePdfs(this.bytes!, additions);
      } catch (error) {
        throw new Error(`Could not merge the selected PDFs: ${error instanceof Error ? error.message : 'Invalid PDF.'}`);
      }
      const selectedId = this.selectedId();
      await this.open({
        name: this.name(),
        bytes: new Uint8Array(merged).buffer,
        overlays: this.overlays(),
      }, this.pageNumber());
      this.selectedId.set(selectedId);
      this.status.set(`Added ${files.length} PDF${files.length === 1 ? '' : 's'}. Save the draft or download to keep the merged document.`);
    });
  }

  async uploadImage(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.bytes) return;
    await this.run(async () => {
      if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
        throw new Error('Choose a PNG or JPEG image.');
      }
      const image = await new Promise<{ data: string; aspectRatio: number }>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read the image.'));
        reader.onload = () => {
          if (typeof reader.result !== 'string') {
            reject(new Error('Could not read the image.'));
            return;
          }
          const data = reader.result;
          const preview = new Image();
          preview.onerror = () => reject(new Error('The image could not be decoded.'));
          preview.onload = () => resolve({ data, aspectRatio: preview.naturalWidth / preview.naturalHeight });
          preview.src = data;
        };
        reader.readAsDataURL(file);
      });
      const overlay: PdfOverlay = {
        id: crypto.randomUUID(), page: this.pageNumber(), kind: 'image',
        text: '', image: image.data, imageAspectRatio: image.aspectRatio,
        x: 10, y: 10, width: 30, fontSize: 16, cover: false,
      };
      this.overlays.update((items) => [...items, overlay]);
      this.selectedId.set(overlay.id);
      this.status.set('Image added. Drag it or use the position controls.');
    });
  }

  async save(): Promise<void> {
    if (!this.bytes) return;
    await this.run(async () => {
      await saveDraft({ name: this.name(), bytes: this.bytes!.slice(0), overlays: this.overlays() });
      this.status.set('Draft saved in this browser on this device.');
    });
  }

  async download(): Promise<void> {
    if (!this.bytes) return;
    await this.run(async () => {
      const result = await exportPdf(this.bytes!, this.overlays());
      const url = URL.createObjectURL(new Blob([new Uint8Array(result)], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${this.name().replace(/\.pdf$/i, '') || 'document'}-edited.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      this.status.set('PDF downloaded. Save a draft separately to continue editing later.');
    });
  }

  private async open(draft: PdfDraft, pageNumber = 1): Promise<void> {
    const task = getDocument({ data: draft.bytes.slice(0) });
    let pdf: PDFDocumentProxy;
    try {
      pdf = await task.promise;
    } catch (error) {
      await task.destroy();
      throw error;
    }
    const old = this.loadingTask;
    this.loadingTask = task;
    this.pdf = pdf;
    this.bytes = draft.bytes.slice(0);
    this.name.set(draft.name);
    this.overlays.set(draft.overlays);
    this.selectedId.set('');
    this.pageCount.set(pdf.numPages);
    this.pageNumber.set(pageNumber);
    await this.renderPage();
    await old?.destroy();
    this.status.set('PDF opened locally.');
  }

  async changePage(offset: number): Promise<void> {
    const next = this.pageNumber() + offset;
    if (next < 1 || next > this.pageCount()) return;
    this.pageNumber.set(next);
    this.selectedId.set('');
    await this.run(() => this.renderPage());
  }

  private async renderPage(): Promise<void> {
    if (!this.pdf) return;
    const version = ++this.renderVersion;
    this.renderTask?.cancel();
    const page = await this.pdf.getPage(this.pageNumber());
    if (version !== this.renderVersion) return;
    const viewport = page.getViewport({ scale: 1.2 });
    const canvas = this.pageCanvas().nativeElement;
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    this.previewScale.set(1.2);
    this.renderTask = page.render({ canvas, viewport });
    await this.renderTask.promise;
    this.renderTask = null;
  }

  add(kind: 'text' | 'signature' | 'drawing'): void {
    if (kind === 'drawing' && !this.hasDrawing) {
      this.error.set('Draw a signature first, or add a typed signature.');
      return;
    }
    const overlay: PdfOverlay = {
      id: crypto.randomUUID(), page: this.pageNumber(), kind,
      text: kind === 'signature' ? 'Your signature' : 'Your text',
      image: kind === 'drawing' ? this.signatureCanvas().nativeElement.toDataURL('image/png') : '',
      x: 10, y: 10, width: 30, fontSize: 16, cover: false,
    };
    this.overlays.update((items) => [...items, overlay]);
    this.selectedId.set(overlay.id);
    this.error.set('');
    this.status.set('Item added. Select a position on the page or adjust the coordinates.');
  }

  update(patch: Partial<PdfOverlay>): void {
    this.overlays.update((items) => items.map((item) => item.id === this.selectedId() ? { ...item, ...patch } : item));
  }

  updateText(event: Event): void {
    this.update({ text: (event.target as HTMLElement & { value: string }).value });
  }

  updateCover(event: Event): void {
    this.update({ cover: (event.target as HTMLElement & { checked: boolean }).checked });
  }

  updateNumber(key: 'x' | 'y' | 'width' | 'fontSize', event: Event): void {
    const input = event.target as HTMLElement & { value: string };
    if (!input.value.trim()) return;
    const number = Number(input.value);
    if (!Number.isFinite(number)) return;
    const min = key === 'fontSize' ? 6 : key === 'width' ? 1 : 0;
    const max = key === 'fontSize' ? 72 : key === 'width' ? 100 : 99;
    this.update({ [key]: Math.min(max, Math.max(min, number)) });
  }

  place(event: MouseEvent): void {
    if (!this.selected()) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.update({
      x: Math.min(99, Math.max(0, Math.round((event.clientX - rect.left) / rect.width * 100))),
      y: Math.min(99, Math.max(0, Math.round((event.clientY - rect.top) / rect.height * 100))),
    });
  }

  startDrag(event: PointerEvent, item: PdfOverlay): void {
    event.stopPropagation();
    if (this.busy() || !event.isPrimary || event.button !== 0) return;
    const element = event.currentTarget as HTMLElement;
    const page = element.parentElement;
    if (!page) return;
    const rect = page.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.selectedId.set(item.id);
    this.drag = { pointerId: event.pointerId, id: item.id, startX: event.clientX, startY: event.clientY, x: item.x, y: item.y, pageWidth: rect.width, pageHeight: rect.height };
    element.setPointerCapture(event.pointerId);
  }

  moveDrag(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const x = Math.min(99, Math.max(0, drag.x + (event.clientX - drag.startX) / drag.pageWidth * 100));
    const y = Math.min(99, Math.max(0, drag.y + (event.clientY - drag.startY) / drag.pageHeight * 100));
    this.overlays.update((items) => items.map((item) => item.id === drag.id ? { ...item, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 } : item));
  }

  stopDrag(event: PointerEvent): void {
    if (this.drag?.pointerId === event.pointerId) this.drag = null;
  }

  remove(): void {
    this.overlays.update((items) => items.filter((item) => item.id !== this.selectedId()));
    this.selectedId.set('');
    this.status.set('Item removed.');
  }

  startDrawing(event: PointerEvent): void {
    const canvas = this.signatureCanvas().nativeElement;
    canvas.setPointerCapture(event.pointerId);
    const context = canvas.getContext('2d');
    if (!context) return;
    const point = this.signaturePoint(event, canvas);
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineWidth = 2;
    context.lineCap = 'round';
    context.strokeStyle = '#111827';
    this.drawing = true;
  }

  draw(event: PointerEvent): void {
    if (!this.drawing) return;
    const canvas = this.signatureCanvas().nativeElement;
    const context = canvas.getContext('2d');
    if (!context) return;
    const point = this.signaturePoint(event, canvas);
    context.lineTo(point.x, point.y);
    context.stroke();
    this.hasDrawing = true;
  }

  stopDrawing(): void { this.drawing = false; }

  clearDrawing(): void {
    const canvas = this.signatureCanvas().nativeElement;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    this.hasDrawing = false;
  }

  private signaturePoint(event: PointerEvent, canvas: HTMLCanvasElement): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.error.set('');
    this.status.set('');
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'The PDF operation failed.');
    } finally {
      this.busy.set(false);
    }
  }

  ngOnDestroy(): void {
    this.previewObserver?.disconnect();
    this.renderVersion++;
    this.renderTask?.cancel();
    void this.loadingTask?.destroy();
  }
}
