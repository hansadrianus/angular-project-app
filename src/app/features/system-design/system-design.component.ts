import { Component, CUSTOM_ELEMENTS_SCHEMA, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import '../../ui5-elements';
import { LongPressDirective } from '../../long-press.directive';
import { AZURE_ICONS } from './models/azure-icons';
import {
  DesignConnection,
  DesignIcon,
  DesignNode,
  NODE_HEIGHT,
  NODE_SIZE,
  NODE_WIDTH,
} from './models/system-design.model';
import { SystemDesignStoreService } from './services/system-design-store.service';

type MenuTarget =
  | { kind: 'node'; id: string }
  | { kind: 'connection'; id: string }
  | { kind: 'canvas' };

interface ContextMenu {
  x: number;
  y: number;
  target: MenuTarget;
}

interface EditState {
  kind: 'node' | 'connection';
  id: string;
  label: string;
  iconId: string;
}

interface DragState {
  id: string;
  offsetX: number;
  offsetY: number;
}

const DRAG_MIME = 'application/x-system-design-icon';

@Component({
  selector: 'app-system-design',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [RouterLink, LongPressDirective],
  templateUrl: './system-design.component.html',
  styleUrl: './system-design.component.css',
  host: {
    '(document:keydown.escape)': 'cancelTransient()',
    '(document:click)': 'closeMenu()',
  },
})
export class SystemDesignComponent {
  readonly store = inject(SystemDesignStoreService);
  readonly nodeSize = NODE_SIZE;
  readonly nodeWidth = NODE_WIDTH;
  readonly nodeHeight = NODE_HEIGHT;

  private readonly surface = viewChild.required<ElementRef<SVGSVGElement>>('surface');
  private readonly importInput = viewChild.required<ElementRef<HTMLInputElement>>('importInput');
  private readonly iconInput = viewChild.required<ElementRef<HTMLInputElement>>('iconInput');

  readonly search = signal('');
  readonly selected = signal<MenuTarget | null>(null);
  readonly menu = signal<ContextMenu | null>(null);
  readonly editing = signal<EditState | null>(null);
  readonly connectFrom = signal<string | null>(null);
  readonly status = signal('');
  readonly exporting = signal(false);
  private drag: DragState | null = null;

  readonly nodes = computed(() => this.store.document().nodes);
  readonly nodeById = computed(() => new Map(this.nodes().map((node) => [node.id, node])));
  readonly lines = computed(() =>
    this.store
      .document()
      .connections.flatMap((connection) => {
        const source = this.nodeById().get(connection.sourceId);
        const target = this.nodeById().get(connection.targetId);
        if (!source || !target) {
          return [];
        }
        const line = this.store.connectionLine(source, target);
        return [{ connection, ...line, midX: (line.x1 + line.x2) / 2, midY: (line.y1 + line.y2) / 2 }];
      }),
  );
  readonly canvasWidth = computed(() => Math.max(2400, ...this.nodes().map((n) => n.x + NODE_WIDTH + 200)));
  readonly canvasHeight = computed(() => Math.max(1600, ...this.nodes().map((n) => n.y + NODE_HEIGHT + 200)));

  readonly groups = computed(() => {
    const term = this.search().trim().toLowerCase();
    const groups = new Map<string, DesignIcon[]>();
    for (const icon of this.store.icons()) {
      if (term && !icon.name.toLowerCase().includes(term) && !icon.category.toLowerCase().includes(term)) {
        continue;
      }
      groups.set(icon.category, [...(groups.get(icon.category) ?? []), icon]);
    }
    return [...groups.entries()].map(([category, icons]) => ({ category, icons }));
  });

  readonly azureIcons = AZURE_ICONS;
  readonly menuNode = computed(() => {
    const target = this.menu()?.target;
    return target?.kind === 'node' ? (this.nodeById().get(target.id) ?? null) : null;
  });

  iconSrc(node: DesignNode): string {
    return this.store.iconMap().get(node.iconId)?.src ?? '';
  }

  isSelected(kind: 'node' | 'connection', id: string): boolean {
    const current = this.selected();
    return !!current && current.kind === kind && 'id' in current && current.id === id;
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLElement & { value: string }).value);
  }

  // Palette
  onPaletteDragStart(icon: DesignIcon, event: DragEvent): void {
    event.dataTransfer?.setData(DRAG_MIME, icon.id);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'copy';
    }
  }

  addFromPalette(icon: DesignIcon): void {
    const count = this.nodes().length;
    const canvas = this.surface().nativeElement.parentElement;
    const node = this.store.addNode(
      icon.id,
      (canvas?.scrollLeft ?? 0) + 60 + (count % 8) * 30,
      (canvas?.scrollTop ?? 0) + 60 + (count % 8) * 30,
    );
    if (node) {
      this.selected.set({ kind: 'node', id: node.id });
      this.status.set(`Added ${icon.name}.`);
    }
  }

  onDragOver(event: DragEvent): void {
    if (event.dataTransfer?.types.includes(DRAG_MIME)) {
      event.preventDefault();
    }
  }

  onDrop(event: DragEvent): void {
    const iconId = event.dataTransfer?.getData(DRAG_MIME);
    if (!iconId) {
      return;
    }
    event.preventDefault();
    const point = this.toCanvasPoint(event.clientX, event.clientY);
    const node = this.store.addNode(iconId, point.x - NODE_WIDTH / 2, point.y - NODE_SIZE / 2);
    if (node) {
      this.selected.set({ kind: 'node', id: node.id });
    }
  }

  // Node dragging and connecting
  onNodePointerDown(node: DesignNode, event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    event.stopPropagation();
    this.menu.set(null);
    const source = this.connectFrom();
    if (source) {
      this.finishConnection(source, node.id);
      return;
    }
    this.selected.set({ kind: 'node', id: node.id });
    const point = this.toCanvasPoint(event.clientX, event.clientY);
    this.drag = { id: node.id, offsetX: point.x - node.x, offsetY: point.y - node.y };
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
  }

  onNodePointerMove(event: PointerEvent): void {
    if (!this.drag) {
      return;
    }
    const point = this.toCanvasPoint(event.clientX, event.clientY);
    this.store.moveNode(this.drag.id, point.x - this.drag.offsetX, point.y - this.drag.offsetY);
  }

  onNodePointerUp(): void {
    this.drag = null;
  }

  onNodeKeydown(node: DesignNode, event: KeyboardEvent): void {
    const step = event.shiftKey ? 20 : 5;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      this.store.moveNode(node.id, node.x + move[0], node.y + move[1]);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.deleteNode(node.id);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (this.connectFrom()) {
        this.finishConnection(this.connectFrom() as string, node.id);
      } else {
        this.selected.set({ kind: 'node', id: node.id });
        this.startEditNode(node.id);
      }
    } else if (event.key === 'F10' && event.shiftKey) {
      event.preventDefault();
      const rect = (event.currentTarget as Element).getBoundingClientRect();
      this.menu.set({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, target: { kind: 'node', id: node.id } });
    }
  }

  onConnectionKeydown(connection: DesignConnection, event: KeyboardEvent): void {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.store.removeConnection(connection.id);
      this.selected.set(null);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      this.startEditConnection(connection.id);
    }
  }

  onCanvasPointerDown(): void {
    this.selected.set(null);
    this.menu.set(null);
  }

  onNodeDoubleClick(node: DesignNode): void {
    this.startEditNode(node.id);
  }

  // Context menu
  openMenu(target: MenuTarget, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (target.kind !== 'canvas') {
      this.selected.set(target);
    }
    this.menu.set({ x: event.clientX, y: event.clientY, target });
  }

  closeMenu(): void {
    this.menu.set(null);
  }

  cancelTransient(): void {
    this.menu.set(null);
    this.editing.set(null);
    if (this.connectFrom()) {
      this.connectFrom.set(null);
      this.status.set('Connection cancelled.');
    }
  }

  // Editing
  startEditNode(id: string): void {
    const node = this.nodeById().get(id);
    if (node) {
      this.editing.set({ kind: 'node', id, label: node.label, iconId: node.iconId });
    }
    this.menu.set(null);
    this.focusDialog();
  }

  startEditConnection(id: string): void {
    const connection = this.store.document().connections.find((c) => c.id === id);
    if (connection) {
      this.editing.set({ kind: 'connection', id, label: connection.label, iconId: '' });
    }
    this.menu.set(null);
    this.focusDialog();
  }

  private focusDialog(): void {
    setTimeout(() => document.querySelector<HTMLElement>('.sd-dialog ui5-input')?.focus());
  }

  onEditLabel(event: Event): void {
    const value = (event.target as HTMLElement & { value: string }).value;
    this.editing.update((state) => (state ? { ...state, label: value } : state));
  }

  onEditIcon(event: Event): void {
    const value = (event.target as HTMLElement & { value: string }).value;
    this.editing.update((state) => (state ? { ...state, iconId: value } : state));
  }

  saveEdit(event: Event): void {
    event.preventDefault();
    const state = this.editing();
    if (!state) {
      return;
    }
    if (state.kind === 'node') {
      this.store.updateNode(state.id, { label: state.label.trim() || 'Untitled', iconId: state.iconId });
    } else {
      this.store.updateConnection(state.id, state.label.trim());
    }
    this.editing.set(null);
  }

  startConnection(id: string): void {
    this.connectFrom.set(id);
    this.menu.set(null);
    this.status.set('Select the target component, or press Escape to cancel.');
  }

  private finishConnection(sourceId: string, targetId: string): void {
    this.connectFrom.set(null);
    const created = this.store.addConnection(sourceId, targetId);
    this.status.set(created ? 'Connection created.' : 'Connection not created (duplicate or same component).');
  }

  duplicateNode(id: string): void {
    const copy = this.store.duplicateNode(id);
    if (copy) {
      this.selected.set({ kind: 'node', id: copy.id });
    }
    this.menu.set(null);
  }

  deleteNode(id: string): void {
    this.store.removeNode(id);
    this.selected.set(null);
    this.menu.set(null);
  }

  deleteConnection(id: string): void {
    this.store.removeConnection(id);
    this.selected.set(null);
    this.menu.set(null);
  }

  reverseConnection(id: string): void {
    this.store.reverseConnection(id);
    this.menu.set(null);
  }

  clearAll(): void {
    if (this.nodes().length === 0 || confirm('Remove every component from the canvas?')) {
      this.store.clear();
      this.selected.set(null);
      this.status.set('Canvas cleared.');
    }
    this.menu.set(null);
  }

  // Import / export
  triggerImport(): void {
    this.importInput().nativeElement.click();
  }

  triggerIconImport(): void {
    this.iconInput().nativeElement.click();
  }

  async onImport(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    const error = this.store.importJson(await file.text());
    this.selected.set(null);
    this.status.set(error ?? `Imported ${file.name}.`);
  }

  async onIconImport(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    const rejected = await this.store.importIcons(files);
    const added = files.length - rejected.length;
    this.status.set(
      rejected.length
        ? `Imported ${added} icon(s). Skipped (not an image or over 512 KB): ${rejected.join(', ')}.`
        : `Imported ${added} icon(s).`,
    );
  }

  removeIcon(icon: DesignIcon): void {
    const used = this.nodes().filter((node) => node.iconId === icon.id).length;
    const warning = used ? ` This also removes ${used} component(s) using it.` : '';
    if (confirm(`Delete icon "${icon.name}"?${warning}`)) {
      this.store.removeCustomIcon(icon.id);
      this.selected.set(null);
    }
  }

  exportJson(): void {
    this.download(new Blob([this.store.exportJson()], { type: 'application/json' }), 'system-design.json');
    this.status.set('Exported system-design.json.');
  }

  async exportImage(): Promise<void> {
    this.exporting.set(true);
    try {
      const { svg, width, height } = this.store.toSvg();
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      try {
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('render'));
          img.src = url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = width * 2;
        canvas.height = height * 2;
        const context = canvas.getContext('2d');
        if (!context) {
          throw new Error('canvas');
        }
        context.scale(2, 2);
        context.drawImage(image, 0, 0, width, height);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob) {
          throw new Error('blob');
        }
        this.download(blob, 'system-design.png');
        this.status.set('Exported system-design.png.');
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      this.status.set('Could not export the image.');
    } finally {
      this.exporting.set(false);
    }
  }

  private download(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  private toCanvasPoint(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.surface().nativeElement.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }
}
