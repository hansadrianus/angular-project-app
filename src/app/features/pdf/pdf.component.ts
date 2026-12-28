import { Component, computed, ElementRef, OnDestroy, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getDocument, type PDFDocumentLoadingTask, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';
import { exportPdf, loadDraft, type PdfDraft, type PdfOverlay, saveDraft } from './pdf-document';

@Component({
  selector: 'app-pdf',
  imports: [RouterLink],
  templateUrl: './pdf.component.html',
  styleUrl: './pdf.component.css',
})
export class PdfComponent implements OnDestroy {
  readonly pageCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('pageCanvas');
  readonly signatureCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('signatureCanvas');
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
  private bytes: ArrayBuffer | null = null;
  private pdf: PDFDocumentProxy | null = null;
  private loadingTask: PDFDocumentLoadingTask | null = null;
  private renderTask: RenderTask | null = null;
  private renderVersion = 0;
  private drawing = false;
  private hasDrawing = false;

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

  private async open(draft: PdfDraft): Promise<void> {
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
    this.pageNumber.set(1);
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

  add(kind: PdfOverlay['kind']): void {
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
    this.update({ text: (event.target as HTMLInputElement).value });
  }

  updateCover(event: Event): void {
    this.update({ cover: (event.target as HTMLInputElement).checked });
  }

  updateNumber(key: 'x' | 'y' | 'width' | 'fontSize', event: Event): void {
    const input = event.target as HTMLInputElement;
    const number = input.valueAsNumber;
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
    this.renderVersion++;
    this.renderTask?.cancel();
    void this.loadingTask?.destroy();
  }
}
