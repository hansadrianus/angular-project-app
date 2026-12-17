import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ErdEntity, ErdField, ErdRelationship } from './models/erd.model';
import { ERD_DATA_TYPES, ErdStoreService } from './services/erd-store.service';

interface ContextMenuState {
  kind: 'canvas' | 'entity' | 'field';
  entityId: string;
  fieldId?: string;
  x: number;
  y: number;
  canvasX?: number;
  canvasY?: number;
}

interface ConnectionDraft {
  sourceEntityId: string;
  sourceX: number;
  sourceY: number;
  pointerX: number;
  pointerY: number;
}

@Component({
  selector: 'app-erd',
  imports: [FormsModule, RouterLink],
  templateUrl: './erd.component.html',
  styleUrl: './erd.component.css'
})
export class ErdComponent {
  readonly store = inject(ErdStoreService);
  readonly dataTypes = ERD_DATA_TYPES;
  readonly menu = signal<ContextMenuState | null>(null);
  readonly relationshipEditor = signal(false);
  readonly connectionDraft = signal<ConnectionDraft | null>(null);
  readonly sourceEntityId = signal('');
  readonly sourceFieldId = signal('');
  readonly targetEntityId = signal('');
  readonly targetFieldId = signal('');
  readonly cardinality = signal<ErdRelationship['cardinality']>('one-to-many');
  readonly selectedRelationshipId = signal<string | null>(null);
  readonly editingEntityId = signal<string | null>(null);
  readonly importInput = viewChild<ElementRef<HTMLInputElement>>('importInput');

  private nodeDrag: {
    entityId: string;
    offsetX: number;
    offsetY: number;
  } | null = null;

  constructor() {
    this.placeUnplacedEntities();
  }

  get placedEntities(): ErdEntity[] {
    return this.store.document().entities;
  }

  get canvasContentWidth(): number {
    return Math.max(
      1000,
      ...this.placedEntities.map((entity) => (entity.position?.x ?? 0) + 260)
    );
  }

  get canvasContentHeight(): number {
    return Math.max(
      720,
      ...this.placedEntities.map(
        (entity) =>
          (entity.position?.y ?? 0) + Math.max(120, entity.fields.length * 32 + 48)
      )
    );
  }

  get editingEntity(): ErdEntity | undefined {
    const entityId = this.editingEntityId();
    return entityId
      ? this.store.document().entities.find((entity) => entity.id === entityId)
      : undefined;
  }

  editEntity(entityId: string): void {
    this.editingEntityId.set(entityId);
  }

  closeEntityEditor(): void {
    this.editingEntityId.set(null);
  }

  onEntityEditorKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeEntityEditor();
    }
  }

  addEntity(): void {
    const index = this.store.document().entities.length;
    this.createEntityAt(
      32 + (index % 3) * 280,
      72 + Math.floor(index / 3) * 220
    );
  }

  onEntityName(entityId: string, event: Event): void {
    const name = (event.target as HTMLInputElement).value;
    this.store.updateEntity(entityId, name);
  }

  onCanvasContextMenu(event: MouseEvent): void {
    event.preventDefault();
    const canvas = event.currentTarget as HTMLElement;
    const rect = canvas.getBoundingClientRect();
    this.menu.set({
      kind: 'canvas',
      entityId: '',
      x: event.clientX,
      y: event.clientY,
      canvasX: event.clientX - rect.left + canvas.scrollLeft,
      canvasY: event.clientY - rect.top + canvas.scrollTop
    });
  }

  onCanvasKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    const canvas = event.currentTarget as HTMLElement;
    const rect = canvas.getBoundingClientRect();
    this.menu.set({
      kind: 'canvas',
      entityId: '',
      x: rect.left + 24,
      y: rect.top + 24,
      canvasX: 24 + canvas.scrollLeft,
      canvasY: 24 + canvas.scrollTop
    });
  }

  createEntityAt(x: number, y: number): void {
    this.store.addEntity();
    const entity = this.store.document().entities.at(-1);
    if (entity) this.store.placeEntity(entity.id, Math.max(0, x), Math.max(0, y));
  }

  onNodeMouseDown(event: MouseEvent, entity: ErdEntity): void {
    if (!entity.position) return;
    const node = event.currentTarget as HTMLElement;
    const rect = node.getBoundingClientRect();
    this.nodeDrag = {
      entityId: entity.id,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top
    };
  }

  onCanvasMouseMove(event: MouseEvent): void {
    if (!this.nodeDrag) return;
    const canvas = event.currentTarget as HTMLElement;
    const rect = canvas.getBoundingClientRect();
    this.store.placeEntity(
      this.nodeDrag.entityId,
      Math.max(0, event.clientX - rect.left + canvas.scrollLeft - this.nodeDrag.offsetX),
      Math.max(0, event.clientY - rect.top + canvas.scrollTop - this.nodeDrag.offsetY)
    );
  }

  onCanvasMouseUp(): void {
    this.nodeDrag = null;
  }

  startConnection(entityId: string, event: PointerEvent): void {
    const entity = this.store.document().entities.find((item) => item.id === entityId);
    const handle = event.currentTarget as HTMLElement;
    const canvas = handle.closest<HTMLElement>('.canvas');
    if (!entity?.position || !canvas) return;

    const handleRect = handle.getBoundingClientRect();
    const sourcePoint =
      handleRect.width || handleRect.height
        ? this.toCanvasPoint(
            handleRect.left + handleRect.width / 2,
            handleRect.top + handleRect.height / 2,
            canvas
          )
        : { x: entity.position.x + 220, y: entity.position.y + 70 };
    const pointerPoint = this.toCanvasPoint(event.clientX, event.clientY, canvas);
    this.connectionDraft.set({
      sourceEntityId: entityId,
      sourceX: sourcePoint.x,
      sourceY: sourcePoint.y,
      pointerX: pointerPoint.x,
      pointerY: pointerPoint.y
    });
    event.stopPropagation();
  }

  updateConnectionPreview(event: PointerEvent): void {
    if (!this.connectionDraft()) return;
    const canvas = (event.currentTarget as HTMLElement).closest<HTMLElement>('.canvas');
    if (!canvas) return;
    const point = this.toCanvasPoint(event.clientX, event.clientY, canvas);
    this.connectionDraft.update((draft) =>
      draft ? { ...draft, pointerX: point.x, pointerY: point.y } : null
    );
  }

  finishConnection(targetEntityId: string | null): void {
    const draft = this.connectionDraft();
    this.connectionDraft.set(null);
    if (!draft || !targetEntityId || draft.sourceEntityId === targetEntityId) return;

    const entities = this.store.document().entities;
    const source = entities.find((entity) => entity.id === draft.sourceEntityId);
    const target = entities.find((entity) => entity.id === targetEntityId);
    if (!source || !target) return;
    this.openRelationshipEditor(source.id, target.id);
  }

  onPointerUp(event: PointerEvent): void {
    const pointerTarget = document.elementFromPoint?.(event.clientX, event.clientY) ?? event.target;
    const target = pointerTarget instanceof Element
      ? pointerTarget.closest<HTMLElement>('.canvas [data-entity-id]')?.dataset['entityId'] ?? null
      : null;
    this.finishConnection(target);
  }

  connectionPreviewPath(): string {
    const draft = this.connectionDraft();
    if (!draft) return '';
    const midpoint = (draft.sourceX + draft.pointerX) / 2;
    return `M ${draft.sourceX} ${draft.sourceY} C ${midpoint} ${draft.sourceY}, ${midpoint} ${draft.pointerY}, ${draft.pointerX} ${draft.pointerY}`;
  }

  private toCanvasPoint(
    clientX: number,
    clientY: number,
    canvas: HTMLElement
  ): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left + canvas.scrollLeft,
      y: clientY - rect.top + canvas.scrollTop
    };
  }

  onNodeKeydown(event: KeyboardEvent, entity: ErdEntity): void {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      const node = event.currentTarget as HTMLElement;
      const rect = node.getBoundingClientRect();
      this.openEntityMenuAt(entity.id, rect.left + 24, rect.top + 24);
      return;
    }
    if (!entity.position) return;
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-10, 0],
      ArrowRight: [10, 0],
      ArrowUp: [0, -10],
      ArrowDown: [0, 10]
    };
    const delta = directions[event.key];
    if (!delta) return;
    event.preventDefault();
    this.store.placeEntity(
      entity.id,
      Math.max(0, entity.position.x + delta[0]),
      Math.max(0, entity.position.y + delta[1])
    );
  }

  openEntityMenu(event: MouseEvent, entityId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.openEntityMenuAt(entityId, event.clientX, event.clientY);
  }

  private openEntityMenuAt(entityId: string, x: number, y: number): void {
    this.menu.set({
      kind: 'entity',
      entityId,
      x,
      y
    });
  }

  openFieldMenu(event: MouseEvent, entityId: string, fieldId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.menu.set({
      kind: 'field',
      entityId,
      fieldId,
      x: event.clientX,
      y: event.clientY
    });
  }

  closeMenu(): void {
    this.menu.set(null);
  }

  addField(entityId: string): void {
    this.store.addField(entityId);
  }

  copyEntity(entityId: string): void {
    const source = this.store.document().entities.find((entity) => entity.id === entityId);
    this.store.copyEntity(entityId);
    const copy = this.store.document().entities.at(-1);
    if (source?.position && copy) {
      this.store.placeEntity(copy.id, source.position.x + 36, source.position.y + 36);
    }
  }

  deleteEntity(entityId: string): void {
    if (confirm('Delete this entity and remove its relationships?')) {
      this.store.deleteEntity(entityId);
    }
  }

  copyField(entityId: string, fieldId: string): void {
    this.store.copyField(entityId, fieldId);
  }

  deleteField(entityId: string, fieldId: string): void {
    if (confirm('Delete this field and remove relationships that reference it?')) {
      this.store.deleteField(entityId, fieldId);
    }
  }

  moveField(entityId: string, fieldId: string, direction: -1 | 1): void {
    this.store.moveField(entityId, fieldId, direction);
  }

  updateField(
    entityId: string,
    fieldId: string,
    property: keyof ErdField,
    event: Event
  ): void {
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    const value =
      input instanceof HTMLInputElement && input.type === 'checkbox'
        ? input.checked
        : input.value;
    this.store.updateField(entityId, fieldId, { [property]: value });
  }

  openRelationshipEditor(sourceEntityId?: string, targetEntityId?: string): void {
    const entities = this.store.document().entities;
    const source =
      entities.find((entity) => entity.id === sourceEntityId) ?? entities[0];
    const target =
      entities.find(
        (entity) => entity.id === targetEntityId && entity.id !== source?.id
      ) ??
      entities.find((entity) => entity.id !== source?.id) ??
      source;
    this.sourceEntityId.set(source?.id ?? '');
    this.sourceFieldId.set(source?.fields[0]?.id ?? '');
    this.targetEntityId.set(target?.id ?? '');
    this.targetFieldId.set(
      target?.fields[0]?.id ?? ''
    );
    this.relationshipEditor.set(true);
  }

  private placeUnplacedEntities(): void {
    this.store.document().entities.forEach((entity, index) => {
      if (entity.position) return;
      this.store.placeEntity(
        entity.id,
        32 + (index % 3) * 280,
        72 + Math.floor(index / 3) * 220
      );
    });
  }

  onSourceEntityChange(entityId: string): void {
    this.sourceEntityId.set(entityId);
    const entity = this.store.document().entities.find((item) => item.id === entityId);
    this.sourceFieldId.set(entity?.fields[0]?.id ?? '');
  }

  onTargetEntityChange(entityId: string): void {
    this.targetEntityId.set(entityId);
    const entity = this.store.document().entities.find((item) => item.id === entityId);
    this.targetFieldId.set(entity?.fields[0]?.id ?? '');
  }

  createRelationship(): void {
    if (
      !this.sourceEntityId() ||
      !this.sourceFieldId() ||
      !this.targetEntityId() ||
      !this.targetFieldId()
    ) {
      alert('Select fields on both entities.');
      return;
    }
    this.store.addRelationship(
      this.sourceEntityId(),
      this.sourceFieldId(),
      this.targetEntityId(),
      this.targetFieldId(),
      this.cardinality()
    );
    this.relationshipEditor.set(false);
  }

  deleteRelationship(relationshipId: string): void {
    this.store.deleteRelationship(relationshipId);
    if (this.selectedRelationshipId() === relationshipId) {
      this.selectedRelationshipId.set(null);
    }
  }

  selectRelationship(relationshipId: string): void {
    this.selectedRelationshipId.set(relationshipId);
  }

  onRelationshipContextMenu(event: MouseEvent, relationshipId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.deleteRelationship(relationshipId);
  }

  relationshipMarker(
    relationship: ErdRelationship,
    endpoint: 'source' | 'target'
  ): string {
    if (relationship.cardinality === 'one-to-one') return 'erd-one';
    if (relationship.cardinality === 'many-to-many') return 'erd-many';
    return endpoint === 'source' ? 'erd-one' : 'erd-many';
  }

  relationshipPath(relationship: ErdRelationship): string {
    const source = this.store.document().entities.find(
      (entity) => entity.id === relationship.sourceEntityId
    );
    const target = this.store.document().entities.find(
      (entity) => entity.id === relationship.targetEntityId
    );
    if (!source?.position || !target?.position) return '';
    const sourceIsLeft = source.position.x <= target.position.x;
    const sx = source.position.x + (sourceIsLeft ? 220 : 0);
    const sy = source.position.y + 70;
    const tx = target.position.x + (sourceIsLeft ? 0 : 220);
    const ty = target.position.y + 70;
    const mid = (sx + tx) / 2;
    return `M ${sx} ${sy} C ${mid} ${sy}, ${mid} ${ty}, ${tx} ${ty}`;
  }

  triggerImport(): void {
    this.importInput()?.nativeElement.click();
  }

  async onImport(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const value = JSON.parse(await file.text());
      this.store.validateDocument(value);
      if (!confirm('Import will replace the current ERD. Continue?')) return;
      this.store.importDocument(value);
      this.placeUnplacedEntities();
    } catch (error: unknown) {
      alert(`Invalid ERD JSON: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      input.value = '';
    }
  }

  exportJson(): void {
    const erdDocument = this.store.exportDocument();
    const blob = new Blob([JSON.stringify(erdDocument, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'erd-catalog-designer.json';
    link.click();
    URL.revokeObjectURL(url);
  }
}
