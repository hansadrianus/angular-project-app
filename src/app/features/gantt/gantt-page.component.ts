import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import '../../ui5-elements';
import { DashboardModalComponent } from './dashboard-modal.component';
import { GanttComponent } from './gantt.component';
import { HolidaysModalComponent } from './holidays-modal.component';
import { TaskGridComponent } from './task-grid.component';
import { CaptureService } from '../../services/capture.service';
import { ExcelService } from '../../services/excel.service';
import { ProjectStoreService } from '../../services/project-store.service';

@Component({
  selector: 'app-gantt-page',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  host: { '(window:keydown)': 'onWindowKeydown($event)' },
  imports: [
    TaskGridComponent,
    GanttComponent,
    HolidaysModalComponent,
    DashboardModalComponent,
    RouterLink
  ],
  templateUrl: './gantt-page.component.html',
  styleUrl: './gantt-page.component.css'
})
export class GanttPageComponent {
  readonly store = inject(ProjectStoreService);
  private excelService = inject(ExcelService);
  private captureService = inject(CaptureService);
  private changeDetector = inject(ChangeDetectorRef);

  readonly ganttRef = viewChild<GanttComponent>('ganttComp');
  readonly taskGrid = viewChild<TaskGridComponent>('taskGrid');
  readonly importFileInput = viewChild<ElementRef<HTMLInputElement>>('importFileInput');

  readonly isGanttImageExporting = signal(false);
  readonly isExcelExporting = signal(false);
  readonly mobileView = signal<'tasks' | 'timeline'>('tasks');
  readonly mobileActionsOpen = signal(false);
  readonly mobileViews = [
    { id: 'tasks', label: 'Tasks' },
    { id: 'timeline', label: 'Timeline' },
  ] as const;

  /** The timeline must be rendered to be captured, so phones switch to it first. */
  private showTimelineForCapture(): void {
    if (window.matchMedia?.('(max-width: 767px)').matches && this.mobileView() !== 'timeline') {
      this.mobileView.set('timeline');
      this.changeDetector.detectChanges();
    }
  }

  onAddTask(): void {
    this.store.addTask();
  }

  onDeleteTask(): void {
    this.store.deleteTask();
  }

  onToggleLink(): void {
    this.store.toggleLinkMode();
  }

  onIndent(): void {
    this.store.indent();
  }

  onOutdent(): void {
    this.store.outdent();
  }

  onMoveTask(direction: -1 | 1): void {
    const uid = this.store.selectedUid();
    if (uid !== null) this.taskGrid()?.moveTask(uid, direction);
  }

  onUndo(): void {
    this.store.undo();
  }

  onRedo(): void {
    this.store.redo();
  }

  onWindowKeydown(event: KeyboardEvent): void {
    if (!event.ctrlKey || event.altKey) return;

    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.matches('input, textarea, select'))
    ) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === 'z' && event.shiftKey) {
      event.preventDefault();
      this.onRedo();
    } else if (key === 'y') {
      event.preventDefault();
      this.onRedo();
    } else if (key === 'z') {
      event.preventDefault();
      this.onUndo();
    }
  }

  onOpenHolidays(): void {
    this.store.showHolidaysModal.set(true);
  }

  onOpenDashboard(): void {
    this.store.showDashboardModal.set(true);
  }

  onResetDemo(): void {
    if (confirm('Reset to demo data? Your current changes will be overwritten.')) {
      this.store.resetDemoData();
    }
  }

  onClearProject(): void {
    if (confirm('Clear the whole project? All tasks and settings will be removed.')) {
      this.store.clearProject();
    }
  }

  onZoomIn(): void {
    this.store.zoomIn();
  }

  onZoomOut(): void {
    this.store.zoomOut();
  }

  triggerImport(): void {
    const input = this.importFileInput()?.nativeElement;
    if (input) {
      input.click();
    }
  }

  async onFileSelected(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;

    if (!confirm('Import will replace your current project. Continue?')) {
      target.value = '';
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const newState = this.excelService.parseExcelFile(buffer, this.store.state());
      this.store.loadImportedState(newState);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      alert(`Import error: ${message}`);
    } finally {
      target.value = '';
    }
  }

  async onExport(): Promise<void> {
    if (this.isExcelExporting() || this.isGanttImageExporting()) return;
    this.isExcelExporting.set(true);
    try {
      this.showTimelineForCapture();
      const ganttElem = this.ganttRef()?.ganttCaptureElement()?.nativeElement;
      await this.excelService.exportProject(
        this.store.state(),
        this.store.scheduledTasks(),
        ganttElem
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      alert(`Export error: ${message}`);
    } finally {
      this.isExcelExporting.set(false);
    }
  }

  async onExportGanttImage(): Promise<void> {
    if (this.isGanttImageExporting() || this.isExcelExporting()) return;
    this.isGanttImageExporting.set(true);

    try {
      this.showTimelineForCapture();
      const ganttElement = this.ganttRef()?.ganttCaptureElement()?.nativeElement;
      if (!ganttElement) {
        throw new Error('Gantt timeline is unavailable');
      }

      const dataUrl = await this.captureService.captureElement(ganttElement);
      const projectName = this.store.scheduledTasks()[0]?.name.replace(/^◆\s*/, '') ?? '';
      const projectSlug =
        projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
      const downloadLink = document.createElement('a');
      downloadLink.href = dataUrl;
      downloadLink.download = `${projectSlug}-gantt.png`;
      downloadLink.click();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      alert(`Image export error: ${message}`);
    } finally {
      this.isGanttImageExporting.set(false);
    }
  }
}
