import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import '../../ui5-elements';
import { LongPressDirective } from '../../long-press.directive';
import {
  ErdEntity,
  ErdField,
  ErdRelationship,
  ErdRelationshipSide,
  ErdMultiplicity,
  ERD_MULTIPLICITIES,
  cardinalityFor,
  endpointMultiplicity,
  isErdMultiplicity
} from './models/erd.model';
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
  sourceSide?: ErdRelationshipSide;
  sourceX: number;
  sourceY: number;
  pointerX: number;
  pointerY: number;
}

interface EndpointDragDraft {
  relationshipId: string;
  endpoint: 'source' | 'target';
  entityId: string;
  side: ErdRelationshipSide;
  startX: number;
  startY: number;
  hasMoved: boolean;
}

@Component({
  selector: 'app-erd',
  imports: [FormsModule, RouterLink, LongPressDirective],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './erd.component.html',
  styleUrl: './erd.component.css'
})
export class ErdComponent {
  readonly store = inject(ErdStoreService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly dataTypes = ERD_DATA_TYPES;
  readonly menu = signal<ContextMenuState | null>(null);
  readonly relationshipEditor = signal(false);
  readonly connectionDraft = signal<ConnectionDraft | null>(null);
  readonly endpointDrag = signal<EndpointDragDraft | null>(null);
  readonly relationshipEndpoints = ['source', 'target'] as const;
  readonly sourceEntityId = signal('');
  readonly sourceFieldId = signal('');
  readonly targetEntityId = signal('');
  readonly targetFieldId = signal('');
  readonly multiplicities = ERD_MULTIPLICITIES;
  readonly sourceMultiplicity = signal<ErdMultiplicity>('1..1');
  readonly targetMultiplicity = signal<ErdMultiplicity>('1..*');
  readonly selectedRelationshipId = signal<string | null>(null);
  readonly editingEntityId = signal<string | null>(null);
  readonly importInput = viewChild<ElementRef<HTMLInputElement>>('importInput');

  private relationshipSourceSide: ErdRelationshipSide | undefined;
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
    const canvas = this.host.nativeElement.querySelector<HTMLElement>('.canvas');
    // On phones, place the new entity where the user is looking.
    if (canvas && canvas.clientWidth > 0 && canvas.clientWidth <= 700) {
      const offset = (index % 5) * 24;
      this.createEntityAt(canvas.scrollLeft + 24 + offset, canvas.scrollTop + 96 + offset);
      return;
    }
    this.createEntityAt(
      32 + (index % 3) * 280,
      72 + Math.floor(index / 3) * 220
    );
  }

  onEntityName(entityId: string, event: Event): void {
    const name = (event.target as HTMLElement & { value: string }).value;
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

  onNodePointerDown(event: PointerEvent, entity: ErdEntity): void {
    if (event.button !== 0 || !entity.position || this.connectionDraft()) return;
    const node = event.currentTarget as HTMLElement;
    const rect = node.getBoundingClientRect();
    this.nodeDrag = {
      entityId: entity.id,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top
    };
  }

  private dragTo(event: PointerEvent): void {
    if (!this.nodeDrag) return;
    const canvas = event.currentTarget as HTMLElement;
    const rect = canvas.getBoundingClientRect();
    this.store.placeEntity(
      this.nodeDrag.entityId,
      Math.max(0, event.clientX - rect.left + canvas.scrollLeft - this.nodeDrag.offsetX),
      Math.max(0, event.clientY - rect.top + canvas.scrollTop - this.nodeDrag.offsetY)
    );
  }

  startConnectionFromNode(entity: ErdEntity, event: PointerEvent): void {
    if (!entity.position || event.button !== 0) return;

    const node = event.currentTarget as HTMLElement;
    const rect = node.getBoundingClientRect();
    const edges: {
      side: ErdRelationshipSide;
      distance: number;
      coordinate: number;
      start: number;
      end: number;
    }[] = [
      {
        side: 'top',
        distance: Math.abs(event.clientY - rect.top),
        coordinate: event.clientX,
        start: rect.left,
        end: rect.right
      },
      {
        side: 'right',
        distance: Math.abs(event.clientX - rect.right),
        coordinate: event.clientY,
        start: rect.top,
        end: rect.bottom
      },
      {
        side: 'bottom',
        distance: Math.abs(event.clientY - rect.bottom),
        coordinate: event.clientX,
        start: rect.left,
        end: rect.right
      },
      {
        side: 'left',
        distance: Math.abs(event.clientX - rect.left),
        coordinate: event.clientY,
        start: rect.top,
        end: rect.bottom
      }
    ];
    const edgeCandidates = edges.filter(
      (edge) =>
        edge.distance <= 12 &&
        edge.coordinate >= edge.start + 12 &&
        edge.coordinate <= edge.end - 12
    );

    if (edgeCandidates.length !== 1) return;
    this.startConnection(entity.id, event, edgeCandidates[0].side);
  }

  startConnection(
    entityId: string,
    event: PointerEvent,
    sourceSide?: ErdRelationshipSide
  ): void {
    const entity = this.store.document().entities.find((item) => item.id === entityId);
    const handle = event.currentTarget as HTMLElement;
    const canvas = handle.closest<HTMLElement>('.canvas');
    if (!entity?.position || !canvas) return;

    const handleRect = handle.getBoundingClientRect();
    const sourcePoint = sourceSide
      ? this.relationshipEndpoint(entity, sourceSide)
      : handleRect.width || handleRect.height
        ? this.toCanvasPoint(
            handleRect.left + handleRect.width / 2,
            handleRect.top + handleRect.height / 2,
            canvas
          )
        : { x: entity.position.x + 220, y: entity.position.y + 70 };
    const pointerPoint = this.toCanvasPoint(event.clientX, event.clientY, canvas);
    this.connectionDraft.set({
      sourceEntityId: entityId,
      ...(sourceSide === undefined ? {} : { sourceSide }),
      sourceX: sourcePoint.x,
      sourceY: sourcePoint.y,
      pointerX: pointerPoint.x,
      pointerY: pointerPoint.y
    });
    if (sourceSide) event.preventDefault();
    event.stopPropagation();
  }

  onCanvasPointerMove(event: PointerEvent): void {
    this.dragTo(event);
    const canvas = (event.currentTarget as HTMLElement).closest<HTMLElement>('.canvas');
    if (!canvas) return;
    const point = this.toCanvasPoint(event.clientX, event.clientY, canvas);
    if (this.connectionDraft()) {
      this.connectionDraft.update((draft) =>
        draft ? { ...draft, pointerX: point.x, pointerY: point.y } : null
      );
    }
    this.updateEndpointDrag(event);
  }

  finishConnection(targetEntityId: string | null): void {
    const draft = this.connectionDraft();
    this.connectionDraft.set(null);
    if (!draft || !targetEntityId || draft.sourceEntityId === targetEntityId) return;

    const entities = this.store.document().entities;
    const source = entities.find((entity) => entity.id === draft.sourceEntityId);
    const target = entities.find((entity) => entity.id === targetEntityId);
    if (!source || !target) return;
    this.openRelationshipEditor(source.id, target.id, draft.sourceSide);
  }

  onPointerUp(event: PointerEvent): void {
    this.nodeDrag = null;
    const endpointDraft = this.endpointDrag();
    if (endpointDraft) {
      this.updateEndpointDrag(event);
      const node = this.entityNode(endpointDraft.entityId);
      const rect = node?.getBoundingClientRect();
      const droppedOnEntity =
        rect &&
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      this.finishEndpointDrag(droppedOnEntity ? endpointDraft.entityId : null);
    }
    const pointerTarget = document.elementFromPoint?.(event.clientX, event.clientY) ?? event.target;
    const target = pointerTarget instanceof Element
      ? pointerTarget.closest<HTMLElement>('.canvas [data-entity-id]')?.dataset['entityId'] ?? null
      : null;
    this.finishConnection(target);
  }

  onPointerCancel(): void {
    this.nodeDrag = null;
    this.finishEndpointDrag(null);
    this.finishConnection(null);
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
    const input = event.target as HTMLElement & {
      checked?: boolean;
      value: string;
    };
    const isCheckbox =
      (input instanceof HTMLInputElement && input.type === 'checkbox') ||
      input.tagName === 'UI5-CHECKBOX';
    const value = isCheckbox ? input.checked : input.value;
    this.store.updateField(entityId, fieldId, { [property]: value });
  }

  openRelationshipEditor(
    sourceEntityId?: string,
    targetEntityId?: string,
    sourceSide?: ErdRelationshipSide
  ): void {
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
    this.relationshipSourceSide = sourceSide;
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
    if (this.sourceEntityId() !== entityId) this.relationshipSourceSide = undefined;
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
      cardinalityFor(this.sourceMultiplicity(), this.targetMultiplicity()),
      this.relationshipSourceSide,
      this.sourceMultiplicity(),
      this.targetMultiplicity()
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

  startRelationshipEndpointDrag(relationshipId: string, event: PointerEvent): void {
    this.selectRelationship(relationshipId);
    if (event.button !== 0) return;

    const canvas = (event.currentTarget as SVGPathElement).closest<HTMLElement>('.canvas');
    if (!canvas) return;

    const point = this.toCanvasPoint(event.clientX, event.clientY, canvas);
    const relationship = this.store.document().relationships.find(
      (candidate) => candidate.id === relationshipId
    );
    if (!relationship) return;

    const sourcePoint = this.relationshipEndpointFor(relationship, 'source');
    const targetPoint = this.relationshipEndpointFor(relationship, 'target');
    const sourceDistance = Math.hypot(point.x - sourcePoint.x, point.y - sourcePoint.y);
    const targetDistance = Math.hypot(point.x - targetPoint.x, point.y - targetPoint.y);
    if (Math.min(sourceDistance, targetDistance) > 28 || sourceDistance === targetDistance) return;

    this.startEndpointDrag(
      relationshipId,
      sourceDistance < targetDistance ? 'source' : 'target',
      event
    );
  }

  relationshipAccessibleLabel(relationship: ErdRelationship): string {
    const entities = this.store.document().entities;
    const source = entities.find((entity) => entity.id === relationship.sourceEntityId);
    const target = entities.find((entity) => entity.id === relationship.targetEntityId);
    return `Relationship from ${source?.name ?? 'unknown entity'} (${this.relationshipMultiplicity(relationship, 'source')}) to ${target?.name ?? 'unknown entity'} (${this.relationshipMultiplicity(relationship, 'target')}). Click or press Enter or Space to select. Drag near either end to adjust its side.`;
  }

  onRelationshipKeydown(event: KeyboardEvent, relationshipId: string): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.stopPropagation();
    this.selectRelationship(relationshipId);
  }

  onRelationshipContextMenu(event: MouseEvent, relationshipId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.deleteRelationship(relationshipId);
  }

  relationshipMultiplicity(
    relationship: ErdRelationship,
    endpoint: 'source' | 'target'
  ): ErdMultiplicity {
    return endpointMultiplicity(relationship, endpoint);
  }

  setDraftMultiplicity(endpoint: 'source' | 'target', event: Event): void {
    const value = (event.target as HTMLElement & { value: string }).value;
    if (!isErdMultiplicity(value)) return;
    (endpoint === 'source' ? this.sourceMultiplicity : this.targetMultiplicity).set(value);
  }

  setRelationshipMultiplicity(
    relationshipId: string,
    endpoint: 'source' | 'target',
    event: Event
  ): void {
    const value = (event.target as HTMLElement & { value: string }).value;
    if (isErdMultiplicity(value)) {
      this.store.updateRelationshipMultiplicity(relationshipId, endpoint, value);
    }
  }

  relationshipLabelPosition(
    relationship: ErdRelationship,
    endpoint: 'source' | 'target'
  ): { x: number; y: number } {
    const point = this.relationshipEndpointFor(relationship, endpoint);
    const side = this.endpointSideFor(relationship, endpoint);
    switch (side) {
      case 'left': return { x: point.x - 35, y: point.y - 8 };
      case 'right': return { x: point.x + 35, y: point.y - 8 };
      case 'top': return { x: point.x, y: point.y - 24 };
      case 'bottom': return { x: point.x, y: point.y + 32 };
    }
  }

  relationshipDescription(relationship: ErdRelationship): string {
    const entities = this.store.document().entities;
    const source = entities.find((entity) => entity.id === relationship.sourceEntityId);
    const target = entities.find((entity) => entity.id === relationship.targetEntityId);
    const sourceField = source?.fields.find((field) => field.id === relationship.sourceFieldId);
    const targetField = target?.fields.find((field) => field.id === relationship.targetFieldId);
    return `${source?.name ?? 'Unknown'}.${sourceField?.name ?? 'Unknown'} → ${target?.name ?? 'Unknown'}.${targetField?.name ?? 'Unknown'}`;
  }

  relationshipSide(
    entity: ErdEntity,
    other: ErdEntity,
    explicitSide?: ErdRelationshipSide,
    endpoint: 'source' | 'target' = 'source'
  ): ErdRelationshipSide {
    if (explicitSide) return explicitSide;
    if (!entity.position || !other.position) return endpoint === 'source' ? 'right' : 'left';

    const entitySize = this.relationshipEntitySize(entity);
    const otherSize = this.relationshipEntitySize(other);
    const dx =
      other.position.x +
      otherSize.width / 2 -
      (entity.position.x + entitySize.width / 2);
    const dy =
      other.position.y +
      otherSize.height / 2 -
      (entity.position.y + entitySize.height / 2);
    if (dx === 0 && dy === 0) return endpoint === 'source' ? 'right' : 'left';

    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx >= 0 ? 'right' : 'left';
    }
    return dy >= 0 ? 'bottom' : 'top';
  }

  relationshipEndpoint(entity: ErdEntity, side: ErdRelationshipSide): { x: number; y: number } {
    if (!entity.position) return { x: 0, y: 0 };
    const size = this.relationshipEntitySize(entity);
    switch (side) {
      case 'left':
        return { x: entity.position.x, y: entity.position.y + size.height / 2 };
      case 'right':
        return { x: entity.position.x + size.width, y: entity.position.y + size.height / 2 };
      case 'top':
        return { x: entity.position.x + size.width / 2, y: entity.position.y };
      case 'bottom':
        return { x: entity.position.x + size.width / 2, y: entity.position.y + size.height };
    }
  }

  relationshipEndpointFor(
    relationship: ErdRelationship,
    endpoint: 'source' | 'target'
  ): { x: number; y: number } {
    const entities = this.store.document().entities;
    const entityId =
      endpoint === 'source' ? relationship.sourceEntityId : relationship.targetEntityId;
    const otherEntityId =
      endpoint === 'source' ? relationship.targetEntityId : relationship.sourceEntityId;
    const entity = entities.find((candidate) => candidate.id === entityId);
    const other = entities.find((candidate) => candidate.id === otherEntityId);
    if (!entity || !other) return { x: 0, y: 0 };
    return this.relationshipEndpoint(
      entity,
      this.relationshipEndpointSide(relationship, entity, other, endpoint)
    );
  }

  endpointSideLabel(
    relationship: ErdRelationship,
    endpoint: 'source' | 'target'
  ): string {
    const entities = this.store.document().entities;
    const entityId =
      endpoint === 'source' ? relationship.sourceEntityId : relationship.targetEntityId;
    const otherEntityId =
      endpoint === 'source' ? relationship.targetEntityId : relationship.sourceEntityId;
    const entity = entities.find((candidate) => candidate.id === entityId);
    const other = entities.find((candidate) => candidate.id === otherEntityId);
    if (!entity || !other) return `${endpoint} endpoint`;
    const side = this.relationshipEndpointSide(relationship, entity, other, endpoint);
    return `${endpoint === 'source' ? 'Source' : 'Target'} endpoint, side ${side}`;
  }

  startEndpointDrag(
    relationshipId: string,
    endpoint: 'source' | 'target',
    event: PointerEvent
  ): void {
    const relationship = this.store.document().relationships.find(
      (candidate) => candidate.id === relationshipId
    );
    if (!relationship) return;
    const entityId =
      endpoint === 'source' ? relationship.sourceEntityId : relationship.targetEntityId;
    const entity = this.store.document().entities.find((candidate) => candidate.id === entityId);
    const otherId =
      endpoint === 'source' ? relationship.targetEntityId : relationship.sourceEntityId;
    const other = this.store.document().entities.find((candidate) => candidate.id === otherId);
    if (!entity || !other) return;

    const explicitSide =
      endpoint === 'source' ? relationship.sourceSide : relationship.targetSide;
    this.endpointDrag.set({
      relationshipId,
      endpoint,
      entityId,
      side: this.relationshipSide(entity, other, explicitSide, endpoint),
      startX: event.clientX,
      startY: event.clientY,
      hasMoved: false
    });
    this.selectedRelationshipId.set(relationshipId);
    event.preventDefault();
    event.stopPropagation();
  }

  updateEndpointDrag(event: PointerEvent): void {
    const draft = this.endpointDrag();
    if (!draft) return;
    const entity = this.store.document().entities.find(
      (candidate) => candidate.id === draft.entityId
    );
    const node = this.entityNode(draft.entityId);
    if (!entity || !node) return;

    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.endpointDrag.set({
      ...draft,
      side: this.nearestEntitySide(rect, event.clientX, event.clientY),
      hasMoved:
        draft.hasMoved ||
        Math.hypot(event.clientX - draft.startX, event.clientY - draft.startY) >= 4
    });
  }

  finishEndpointDrag(targetEntityId: string | null): void {
    const draft = this.endpointDrag();
    this.endpointDrag.set(null);
    if (draft?.hasMoved && targetEntityId === draft.entityId) {
      this.store.updateRelationshipSide(draft.relationshipId, draft.endpoint, draft.side);
    }
  }

  onEndpointKeydown(
    event: KeyboardEvent,
    relationshipId: string,
    endpoint: 'source' | 'target'
  ): void {
    const sides: Record<string, ErdRelationshipSide> = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'top',
      ArrowDown: 'bottom'
    };
    const side = sides[event.key];
    if (!side) return;
    event.preventDefault();
    event.stopPropagation();
    this.store.updateRelationshipSide(relationshipId, endpoint, side);
  }

  relationshipPath(relationship: ErdRelationship): string {
    const source = this.store.document().entities.find(
      (entity) => entity.id === relationship.sourceEntityId
    );
    const target = this.store.document().entities.find(
      (entity) => entity.id === relationship.targetEntityId
    );
    if (!source?.position || !target?.position) return '';
    const sourcePoint = this.relationshipEndpointFor(relationship, 'source');
    const targetPoint = this.relationshipEndpointFor(relationship, 'target');
    const sourceSide = this.endpointSideFor(relationship, 'source');
    const targetSide = this.endpointSideFor(relationship, 'target');
    const controlOffset = 48;
    const laneOffset = this.relationshipLaneOffset(relationship);
    const laneDirection =
      relationship.sourceEntityId.localeCompare(relationship.targetEntityId) <= 0
        ? 1
        : -1;
    const directionX = (targetPoint.x - sourcePoint.x) * laneDirection;
    const directionY = (targetPoint.y - sourcePoint.y) * laneDirection;
    const directionLength = Math.hypot(directionX, directionY);
    const laneX =
      directionLength === 0 ? 0 : (-directionY / directionLength) * laneOffset;
    const laneY =
      directionLength === 0 ? 0 : (directionX / directionLength) * laneOffset;
    const sourceControl = this.offsetEndpoint(sourcePoint, sourceSide, controlOffset);
    sourceControl.x += laneX;
    sourceControl.y += laneY;
    const targetControl = this.offsetEndpoint(targetPoint, targetSide, controlOffset);
    targetControl.x += laneX;
    targetControl.y += laneY;
    return `M ${sourcePoint.x} ${sourcePoint.y} C ${sourceControl.x} ${sourceControl.y}, ${targetControl.x} ${targetControl.y}, ${targetPoint.x} ${targetPoint.y}`;
  }

  private relationshipLaneOffset(relationship: ErdRelationship): number {
    const siblings = this.store.document().relationships.filter(
      (candidate) =>
        (candidate.sourceEntityId === relationship.sourceEntityId &&
          candidate.targetEntityId === relationship.targetEntityId) ||
        (candidate.sourceEntityId === relationship.targetEntityId &&
          candidate.targetEntityId === relationship.sourceEntityId)
    );
    if (siblings.length < 2) return 0;

    const lane = siblings.findIndex((candidate) => candidate.id === relationship.id);
    return (lane - (siblings.length - 1) / 2) * 32;
  }

  private endpointSideFor(
    relationship: ErdRelationship,
    endpoint: 'source' | 'target'
  ): ErdRelationshipSide {
    const entityId =
      endpoint === 'source' ? relationship.sourceEntityId : relationship.targetEntityId;
    const otherId =
      endpoint === 'source' ? relationship.targetEntityId : relationship.sourceEntityId;
    const entities = this.store.document().entities;
    const entity = entities.find((candidate) => candidate.id === entityId);
    const other = entities.find((candidate) => candidate.id === otherId);
    if (!entity || !other) return endpoint === 'source' ? 'right' : 'left';

    return this.relationshipEndpointSide(relationship, entity, other, endpoint);
  }

  private relationshipEndpointSide(
    relationship: ErdRelationship,
    entity: ErdEntity,
    other: ErdEntity,
    endpoint: 'source' | 'target'
  ): ErdRelationshipSide {
    const draft = this.endpointDrag();
    const previewSide =
      draft?.relationshipId === relationship.id && draft.endpoint === endpoint
        ? draft.side
        : undefined;
    const explicitSide =
      previewSide ??
      (endpoint === 'source' ? relationship.sourceSide : relationship.targetSide);
    return this.relationshipSide(entity, other, explicitSide, endpoint);
  }

  private relationshipEntitySize(entity: ErdEntity): { width: number; height: number } {
    const node = this.entityNode(entity.id);
    const rect = node?.getBoundingClientRect();
    if (rect?.width && rect.height) return { width: rect.width, height: rect.height };
    return {
      width: 220,
      height: 35 + entity.fields.length * 27
    };
  }

  private entityNode(entityId: string): HTMLElement | undefined {
    if (typeof document === 'undefined') return undefined;
    return Array.from(document.querySelectorAll<HTMLElement>('.canvas-node[data-entity-id]')).find(
      (node) => node.dataset['entityId'] === entityId
    );
  }

  private nearestEntitySide(
    rect: DOMRect,
    clientX: number,
    clientY: number
  ): ErdRelationshipSide {
    const distances: Array<[ErdRelationshipSide, number]> = [
      ['left', Math.abs(clientX - rect.left)],
      ['right', Math.abs(rect.right - clientX)],
      ['top', Math.abs(clientY - rect.top)],
      ['bottom', Math.abs(rect.bottom - clientY)]
    ];
    return distances.reduce((nearest, current) =>
      current[1] < nearest[1] ? current : nearest
    )[0];
  }

  private offsetEndpoint(
    point: { x: number; y: number },
    side: ErdRelationshipSide,
    distance: number
  ): { x: number; y: number } {
    switch (side) {
      case 'left':
        return { x: point.x - distance, y: point.y };
      case 'right':
        return { x: point.x + distance, y: point.y };
      case 'top':
        return { x: point.x, y: point.y - distance };
      case 'bottom':
        return { x: point.x, y: point.y + distance };
    }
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
