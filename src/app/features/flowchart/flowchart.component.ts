import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import '../../ui5-elements';
import { LongPressDirective } from '../../long-press.directive';
import { CaptureService } from '../../services/capture.service';
import {
  FlowchartConnector,
  FlowchartNode,
  FlowchartNodeType,
  FlowchartSwimlane,
  FlowchartSwimlaneOrientation,
} from './models/flowchart.model';
import { FlowchartStoreService } from './services/flowchart-store.service';

type CanonicalNodeType = Exclude<FlowchartNodeType, 'start-end'>;

const FLOWCHART_SHAPES: ReadonlyArray<{
  type: CanonicalNodeType;
  label: string;
}> = [
  { type: 'terminator', label: 'Terminator' },
  { type: 'process', label: 'Process' },
  { type: 'decision', label: 'Decision' },
  { type: 'input-output', label: 'Input/Output' },
  { type: 'predefined-process', label: 'Predefined Process' },
  { type: 'document', label: 'Document' },
  { type: 'multiple-documents', label: 'Multiple Documents' },
  { type: 'stored-data', label: 'Stored Data' },
  { type: 'database', label: 'Database' },
  { type: 'manual-input', label: 'Manual Input' },
  { type: 'manual-operation', label: 'Manual Operation' },
  { type: 'preparation', label: 'Preparation' },
  { type: 'display', label: 'Display' },
  { type: 'delay', label: 'Delay' },
  { type: 'on-page-connector', label: 'On-page Connector' },
  { type: 'off-page-connector', label: 'Off-page Connector' },
  { type: 'merge', label: 'Merge' },
  { type: 'or', label: 'Or' },
  { type: 'collate', label: 'Collate' },
  { type: 'sort', label: 'Sort' },
  { type: 'extract', label: 'Extract' },
];

const SWIMLANE_SHAPES: ReadonlyArray<{
  orientation: FlowchartSwimlaneOrientation;
  label: string;
}> = [
  { orientation: 'horizontal', label: 'Horizontal Swimlane' },
  { orientation: 'vertical', label: 'Vertical Swimlane' },
];

const SHAPE_GEOMETRY: Record<CanonicalNodeType, { outline: string; detail: string }> = {
  terminator: {
    outline: 'M26 2H124A38 38 0 0 1 124 78H26A38 38 0 0 1 26 2Z',
    detail: '',
  },
  process: { outline: 'M2 2H148V78H2Z', detail: '' },
  decision: { outline: 'M75 1L149 40 75 79 1 40Z', detail: '' },
  'input-output': { outline: 'M22 2H149L128 78H1Z', detail: '' },
  'predefined-process': { outline: 'M2 2H148V78H2Z', detail: 'M22 2V78M128 2V78' },
  document: {
    outline: 'M2 2H148V59C118 53 94 79 67 72 43 66 23 58 2 72Z',
    detail: '',
  },
  'multiple-documents': {
    outline: 'M18 2H148V67L33 78H2V13Z',
    detail: 'M2 13H132V69M18 2V57M33 1V78',
  },
  'stored-data': { outline: 'M22 2H148V57C118 77 54 77 2 57L22 2Z', detail: '' },
  database: {
    outline: 'M3 14C3 2 147 2 147 14V66C147 80 3 80 3 66Z',
    detail: 'M3 14C3 28 147 28 147 14M3 40C3 54 147 54 147 40',
  },
  'manual-input': { outline: 'M2 20L40 2H148V78H2Z', detail: '' },
  'manual-operation': { outline: 'M2 22L39 2H148V78H2Z', detail: '' },
  preparation: { outline: 'M38 2H112L148 40 112 78H38L2 40Z', detail: '' },
  display: { outline: 'M2 2H116C157 2 157 78 116 78H2L25 40Z', detail: '' },
  delay: { outline: 'M2 2H105C163 2 163 78 105 78H2C43 60 43 20 2 2Z', detail: '' },
  'on-page-connector': { outline: 'M75 2A38 38 0 1 1 74.9 2Z', detail: '' },
  'off-page-connector': { outline: 'M2 2H148V53L75 78 2 53Z', detail: '' },
  merge: { outline: 'M2 2H148L75 78Z', detail: '' },
  or: { outline: 'M75 2A38 38 0 1 1 74.9 2Z', detail: 'M75 18V62M53 40H97' },
  collate: { outline: 'M2 2H148L75 40 148 78H2L75 40Z', detail: '' },
  sort: { outline: 'M2 2H148L112 40 148 78H2L38 40Z', detail: '' },
  extract: { outline: 'M2 2H148L75 78Z', detail: 'M2 2L75 40 148 2' },
};

type FlowchartMenu =
  | { kind: 'canvas'; x: number; y: number; canvasX: number; canvasY: number }
  | { kind: 'node'; x: number; y: number; nodeId: string }
  | { kind: 'connector'; x: number; y: number; connectorId: string }
  | { kind: 'swimlane'; x: number; y: number; swimlaneId: string }
  | { kind: 'lane'; x: number; y: number; laneId: string };

interface ConnectionDraft {
  sourceId: string;
  sourceX: number;
  sourceY: number;
  pointerX: number;
  pointerY: number;
}

@Component({
  selector: 'app-flowchart',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [RouterLink, LongPressDirective],
  templateUrl: './flowchart.component.html',
  styleUrl: './flowchart.component.css',
  host: {
    '(window:pointerup)': 'onPointerUp($event)',
    '(window:pointercancel)': 'onPointerCancel()',
  },
})
export class FlowchartComponent {
  readonly store = inject(FlowchartStoreService);
  readonly captureService = inject(CaptureService);
  readonly shapes = FLOWCHART_SHAPES;
  readonly swimlaneShapes = SWIMLANE_SHAPES;
  readonly menu = signal<FlowchartMenu | null>(null);
  readonly selectedConnectorId = signal<string | null>(null);
  readonly connectionDraft = signal<ConnectionDraft | null>(null);
  readonly editingNodeId = signal<string | null>(null);
  readonly labelDraft = signal('');
  readonly editingLaneId = signal<string | null>(null);
  readonly laneLabelDraft = signal('');
  readonly operationStatus = signal('');
  readonly exportingPng = signal(false);
  readonly importInput = viewChild<ElementRef<HTMLInputElement>>('importInput');
  readonly canvasSurface = viewChild<ElementRef<HTMLElement>>('canvasSurface');
  readonly canvasWidth = computed(() =>
    Math.max(
      2200,
      ...this.store.document().nodes.map((node) => node.x + 150),
      ...this.store.document().swimlanes.map((swimlane) => swimlane.x + swimlane.width),
    ),
  );
  readonly canvasHeight = computed(() =>
    Math.max(
      1600,
      ...this.store.document().nodes.map((node) => node.y + 80),
      ...this.store.document().swimlanes.map((swimlane) => swimlane.y + swimlane.height),
    ),
  );

  private nodeDrag: { nodeId: string; offsetX: number; offsetY: number } | null = null;
  private swimlaneDrag: { swimlaneId: string; offsetX: number; offsetY: number } | null = null;

  closeMenu(): void {
    this.menu.set(null);
  }

  onCanvasContextMenu(event: MouseEvent): void {
    event.preventDefault();
    const canvas = event.currentTarget as HTMLElement;
    const rect = canvas.getBoundingClientRect();
    this.menu.set({
      kind: 'canvas',
      x: event.clientX,
      y: event.clientY,
      canvasX: event.clientX - rect.left + canvas.scrollLeft,
      canvasY: event.clientY - rect.top + canvas.scrollTop,
    });
  }

  onNodeContextMenu(event: MouseEvent, nodeId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.menu.set({ kind: 'node', nodeId, x: event.clientX, y: event.clientY });
  }

  onConnectorContextMenu(event: MouseEvent, connectorId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.menu.set({
      kind: 'connector',
      connectorId,
      x: event.clientX,
      y: event.clientY,
    });
  }

  onSwimlaneContextMenu(event: MouseEvent, swimlaneId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.menu.set({ kind: 'swimlane', swimlaneId, x: event.clientX, y: event.clientY });
  }

  onLaneContextMenu(event: MouseEvent, laneId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.menu.set({ kind: 'lane', laneId, x: event.clientX, y: event.clientY });
  }

  onCanvasKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    const canvas = event.currentTarget as HTMLElement;
    const rect = canvas.getBoundingClientRect();
    this.menu.set({
      kind: 'canvas',
      x: rect.left + 24,
      y: rect.top + 24,
      canvasX: canvas.scrollLeft + 24,
      canvasY: canvas.scrollTop + 24,
    });
  }

  onPaletteDragStart(type: FlowchartNodeType, event: DragEvent): void {
    event.dataTransfer?.setData('application/x-flowchart-node', type);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
  }

  onSwimlanePaletteDragStart(orientation: FlowchartSwimlaneOrientation, event: DragEvent): void {
    event.dataTransfer?.setData('application/x-flowchart-swimlane', orientation);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
  }

  onCanvasDragOver(event: DragEvent): void {
    if (
      event.dataTransfer?.types.includes('application/x-flowchart-node') ||
      event.dataTransfer?.types.includes('application/x-flowchart-swimlane')
    ) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  onCanvasDrop(event: DragEvent): void {
    event.preventDefault();
    const canvas = event.currentTarget as HTMLElement;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, event.clientX - rect.left + canvas.scrollLeft);
    const y = Math.max(0, event.clientY - rect.top + canvas.scrollTop);
    const orientation = event.dataTransfer?.getData('application/x-flowchart-swimlane');
    if (orientation === 'horizontal' || orientation === 'vertical') {
      this.store.addSwimlane(orientation, x, y);
      return;
    }
    const type = event.dataTransfer?.getData('application/x-flowchart-node');
    if (!type || (!FLOWCHART_SHAPES.some((shape) => shape.type === type) && type !== 'start-end')) {
      return;
    }
    this.store.addNode(
      type as FlowchartNodeType,
      x,
      y,
    );
  }

  addPaletteNode(type: FlowchartNodeType): void {
    const count = this.store.document().nodes.length;
    const canvas = this.narrowCanvas();
    if (canvas) {
      const offset = (count % 5) * 24;
      this.store.addNode(
        type,
        canvas.scrollLeft + Math.max(0, canvas.clientWidth / 2 - 75) + offset,
        canvas.scrollTop + Math.max(0, canvas.clientHeight / 2 - 40) + offset,
      );
      return;
    }
    this.store.addNode(type, 80 + (count % 4) * 180, 80 + Math.floor(count / 4) * 120);
  }

  addPaletteSwimlane(orientation: FlowchartSwimlaneOrientation): void {
    const count = this.store.document().swimlanes.length;
    const canvas = this.narrowCanvas();
    if (canvas) {
      this.store.addSwimlane(orientation, canvas.scrollLeft + 16, canvas.scrollTop + 80);
      return;
    }
    this.store.addSwimlane(orientation, 80 + (count % 2) * 1000, 100 + count * 500);
  }

  /** On phones, tapped shapes must land in the visible part of the canvas. */
  private narrowCanvas(): HTMLElement | null {
    const canvas = this.canvasSurface()?.nativeElement.parentElement;
    return canvas && canvas.clientWidth > 0 && canvas.clientWidth <= 700 ? canvas : null;
  }

  createNodeAtMenuPosition(type: FlowchartNodeType): void {
    const context = this.menu();
    if (context?.kind !== 'canvas') return;
    this.store.addNode(type, context.canvasX, context.canvasY);
    this.closeMenu();
  }

  createSwimlaneAtMenuPosition(orientation: FlowchartSwimlaneOrientation): void {
    const context = this.menu();
    if (context?.kind !== 'canvas') return;
    this.store.addSwimlane(orientation, context.canvasX, context.canvasY);
    this.closeMenu();
  }

  deleteMenuSwimlane(): void {
    const context = this.menu();
    if (context?.kind !== 'swimlane') return;
    this.store.deleteSwimlane(context.swimlaneId);
    this.closeMenu();
  }

  beginLaneLabelEdit(laneId: string): void {
    const lane = this.store
      .document()
      .swimlanes.flatMap((swimlane) => swimlane.lanes)
      .find((candidate) => candidate.id === laneId);
    if (!lane) return;
    this.laneLabelDraft.set(lane.label);
    this.editingLaneId.set(laneId);
    this.closeMenu();
  }

  saveLaneLabel(laneId: string): void {
    this.store.updateLaneLabel(laneId, this.laneLabelDraft());
    this.editingLaneId.set(null);
  }

  editMenuLane(): void {
    const context = this.menu();
    if (context?.kind === 'lane') this.beginLaneLabelEdit(context.laneId);
  }

  addLaneFromMenu(): void {
    const context = this.menu();
    if (context?.kind !== 'lane') return;
    const swimlane = this.store
      .document()
      .swimlanes.find((candidate) =>
        candidate.lanes.some((lane) => lane.id === context.laneId),
      );
    if (swimlane) this.store.addLane(swimlane.id);
    this.closeMenu();
  }

  triggerImport(): void {
    this.importInput()?.nativeElement.click();
  }

  async onImport(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.operationStatus.set('');
    try {
      const imported = this.store.validateDocument(JSON.parse(await file.text()));
      const current = this.store.document();
      if (
        (current.nodes.length || current.connectors.length || current.swimlanes.length) &&
        !window.confirm('Importing this flowchart will replace the current diagram. Continue?')
      ) {
        this.operationStatus.set('Import canceled.');
        return;
      }
      this.store.importDocument(imported);
      this.operationStatus.set('Flowchart imported.');
    } catch (error: unknown) {
      this.operationStatus.set(
        `Import failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      input.value = '';
    }
  }

  exportJson(): void {
    this.operationStatus.set('');
    try {
      const blob = new Blob([JSON.stringify(this.store.exportDocument(), null, 2)], {
        type: 'application/json',
      });
      this.downloadBlob(blob, 'flowchart.json');
      this.operationStatus.set('Flowchart JSON exported.');
    } catch (error: unknown) {
      this.operationStatus.set(
        `JSON export failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async exportPng(): Promise<void> {
    if (this.exportingPng()) return;
    this.exportingPng.set(true);
    this.operationStatus.set('');
    try {
      const surface = this.canvasSurface()?.nativeElement;
      if (!surface) throw new Error('Flowchart canvas is unavailable.');
      const image = await this.captureService.captureElement(surface);
      const link = document.createElement('a');
      link.href = image;
      link.download = 'flowchart.png';
      link.click();
      this.operationStatus.set('Flowchart image exported.');
    } catch (error: unknown) {
      this.operationStatus.set(
        `Image export failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      this.exportingPng.set(false);
    }
  }

  shapeOutline(type: FlowchartNodeType): string {
    return SHAPE_GEOMETRY[this.canonicalNodeType(type)].outline;
  }

  shapeDetail(type: FlowchartNodeType): string {
    return SHAPE_GEOMETRY[this.canonicalNodeType(type)].detail;
  }

  private canonicalNodeType(type: FlowchartNodeType): CanonicalNodeType {
    return type === 'start-end' ? 'terminator' : type;
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.click();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  beginNodeLabelEdit(node: FlowchartNode): void {
    this.labelDraft.set(node.label);
    this.editingNodeId.set(node.id);
    this.closeMenu();
  }

  saveNodeLabel(nodeId: string): void {
    this.store.updateNodeLabel(nodeId, this.labelDraft());
    this.editingNodeId.set(null);
  }

  onNodeKeydown(event: KeyboardEvent, node: FlowchartNode): void {
    if (event.key === 'F2' || event.key === 'Enter') {
      event.preventDefault();
      this.beginNodeLabelEdit(node);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.store.deleteNode(node.id);
    } else if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      this.onNodeContextMenu(
        new MouseEvent('contextmenu', {
          clientX: (event.currentTarget as HTMLElement).getBoundingClientRect().left,
          clientY: (event.currentTarget as HTMLElement).getBoundingClientRect().top,
        }),
        node.id,
      );
    }
  }

  deleteMenuNode(): void {
    const context = this.menu();
    if (context?.kind !== 'node') return;
    this.store.deleteNode(context.nodeId);
    this.closeMenu();
  }

  editMenuNode(): void {
    const context = this.menu();
    if (context?.kind !== 'node') return;
    const node = this.store.document().nodes.find((candidate) => candidate.id === context.nodeId);
    if (node) this.beginNodeLabelEdit(node);
  }

  deleteMenuConnector(): void {
    const context = this.menu();
    if (context?.kind !== 'connector') return;
    this.store.deleteConnector(context.connectorId);
    this.selectedConnectorId.set(null);
    this.closeMenu();
  }

  onNodePointerDown(event: PointerEvent, node: FlowchartNode): void {
    if (event.button !== 0 || this.connectionDraft()) return;
    const target = event.target;
    if (target instanceof HTMLElement && target.closest('input, button')) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.nodeDrag = {
      nodeId: node.id,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };
  }

  onSwimlanePointerDown(event: PointerEvent, swimlane: FlowchartSwimlane): void {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const canvas = (event.currentTarget as HTMLElement).closest<HTMLElement>('.flow-canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    this.swimlaneDrag = {
      swimlaneId: swimlane.id,
      offsetX: event.clientX - rect.left + canvas.scrollLeft - swimlane.x,
      offsetY: event.clientY - rect.top + canvas.scrollTop - swimlane.y,
    };
  }

  onSwimlaneKeydown(event: KeyboardEvent, swimlaneId: string): void {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    this.onSwimlaneContextMenu(
      new MouseEvent('contextmenu', {
        clientX: (event.currentTarget as HTMLElement).getBoundingClientRect().left,
        clientY: (event.currentTarget as HTMLElement).getBoundingClientRect().top,
      }),
      swimlaneId,
    );
  }

  private dragTo(event: PointerEvent): void {
    const canvas = event.currentTarget as HTMLElement;
    const rect = canvas.getBoundingClientRect();
    if (this.nodeDrag) {
      this.store.moveNode(
        this.nodeDrag.nodeId,
        Math.max(0, event.clientX - rect.left + canvas.scrollLeft - this.nodeDrag.offsetX),
        Math.max(0, event.clientY - rect.top + canvas.scrollTop - this.nodeDrag.offsetY),
      );
      return;
    }
    if (this.swimlaneDrag) {
      this.store.moveSwimlane(
        this.swimlaneDrag.swimlaneId,
        Math.max(0, event.clientX - rect.left + canvas.scrollLeft - this.swimlaneDrag.offsetX),
        Math.max(0, event.clientY - rect.top + canvas.scrollTop - this.swimlaneDrag.offsetY),
      );
    }
  }

  startConnectionFromNode(node: FlowchartNode, event: PointerEvent): void {
    if (event.button !== 0) return;
    const element = event.currentTarget as HTMLElement;
    const rect = element.getBoundingClientRect();
    const candidates = [
      {
        side: 'top',
        distance: Math.abs(event.clientY - rect.top),
        axis: event.clientX,
        min: rect.left,
        max: rect.right,
      },
      {
        side: 'right',
        distance: Math.abs(event.clientX - rect.right),
        axis: event.clientY,
        min: rect.top,
        max: rect.bottom,
      },
      {
        side: 'bottom',
        distance: Math.abs(event.clientY - rect.bottom),
        axis: event.clientX,
        min: rect.left,
        max: rect.right,
      },
      {
        side: 'left',
        distance: Math.abs(event.clientX - rect.left),
        axis: event.clientY,
        min: rect.top,
        max: rect.bottom,
      },
    ].filter(
      (side) => side.distance <= 12 && side.axis >= side.min + 12 && side.axis <= side.max - 12,
    );
    if (candidates.length !== 1) return;

    const canvas = element.closest<HTMLElement>('.flow-canvas');
    if (!canvas) return;
    const point = this.canvasPoint(event.clientX, event.clientY, canvas);
    const origin = this.nodeEndpoint(
      node,
      candidates[0].side as 'top' | 'right' | 'bottom' | 'left',
    );
    this.connectionDraft.set({
      sourceId: node.id,
      sourceX: origin.x,
      sourceY: origin.y,
      pointerX: point.x,
      pointerY: point.y,
    });
    event.preventDefault();
    event.stopPropagation();
  }

  onCanvasPointerMove(event: PointerEvent): void {
    this.dragTo(event);
    const draft = this.connectionDraft();
    if (!draft) return;
    const canvas = (event.currentTarget as HTMLElement).closest<HTMLElement>('.flow-canvas');
    if (!canvas) return;
    const point = this.canvasPoint(event.clientX, event.clientY, canvas);
    this.connectionDraft.set({ ...draft, pointerX: point.x, pointerY: point.y });
  }

  onPointerUp(event: PointerEvent): void {
    this.nodeDrag = null;
    this.swimlaneDrag = null;
    const draft = this.connectionDraft();
    if (!draft) return;
    // Touch pointers stay captured by the source node, so hit-test the release point.
    const released = document.elementFromPoint?.(event.clientX, event.clientY) ?? event.target;
    const target =
      released instanceof Element
        ? (released.closest<HTMLElement>('[data-flowchart-node-id]')?.dataset['flowchartNodeId'] ??
          null)
        : null;
    this.connectionDraft.set(null);
    if (target && target !== draft.sourceId) {
      this.store.addConnector(draft.sourceId, target);
    }
  }

  onPointerCancel(): void {
    this.nodeDrag = null;
    this.swimlaneDrag = null;
    this.connectionDraft.set(null);
  }

  connectionPreviewPath(): string {
    const draft = this.connectionDraft();
    if (!draft) return '';
    const midpoint = (draft.sourceX + draft.pointerX) / 2;
    return `M ${draft.sourceX} ${draft.sourceY} C ${midpoint} ${draft.sourceY}, ${midpoint} ${draft.pointerY}, ${draft.pointerX} ${draft.pointerY}`;
  }

  connectorPath(connector: FlowchartConnector): string {
    const source = this.store.document().nodes.find((node) => node.id === connector.sourceId);
    const target = this.store.document().nodes.find((node) => node.id === connector.targetId);
    if (!source || !target) return '';
    const dx = target.x + 75 - (source.x + 75);
    const dy = target.y + 40 - (source.y + 40);
    const sourceSide = this.nearestSide(dx, dy);
    const targetSide = this.nearestSide(-dx, -dy);
    const start = this.nodeEndpoint(source, sourceSide);
    const end = this.nodeEndpoint(target, targetSide);
    const control = 48;
    const first = this.offsetPoint(start, sourceSide, control);
    const second = this.offsetPoint(end, targetSide, control);
    return `M ${start.x} ${start.y} C ${first.x} ${first.y}, ${second.x} ${second.y}, ${end.x} ${end.y}`;
  }

  private canvasPoint(
    clientX: number,
    clientY: number,
    canvas: HTMLElement,
  ): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left + canvas.scrollLeft,
      y: clientY - rect.top + canvas.scrollTop,
    };
  }

  private nearestSide(dx: number, dy: number): 'top' | 'right' | 'bottom' | 'left' {
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
    return dy >= 0 ? 'bottom' : 'top';
  }

  private nodeEndpoint(
    node: FlowchartNode,
    side: 'top' | 'right' | 'bottom' | 'left',
  ): { x: number; y: number } {
    switch (side) {
      case 'top':
        return { x: node.x + 75, y: node.y };
      case 'right':
        return { x: node.x + 150, y: node.y + 40 };
      case 'bottom':
        return { x: node.x + 75, y: node.y + 80 };
      case 'left':
        return { x: node.x, y: node.y + 40 };
    }
  }

  private offsetPoint(
    point: { x: number; y: number },
    side: 'top' | 'right' | 'bottom' | 'left',
    distance: number,
  ): { x: number; y: number } {
    switch (side) {
      case 'top':
        return { x: point.x, y: point.y - distance };
      case 'right':
        return { x: point.x + distance, y: point.y };
      case 'bottom':
        return { x: point.x, y: point.y + distance };
      case 'left':
        return { x: point.x - distance, y: point.y };
    }
  }
}
