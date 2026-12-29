import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ErdComponent } from './erd.component';
import { ErdStoreService } from './services/erd-store.service';
import { ErdRelationship } from './models/erd.model';

describe('ErdComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ErdComponent],
      providers: [provideRouter([])]
    }).compileComponents();
  });

  it('opens the entity editor on double-click and saves entity and field edits', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const entity = store.document().entities[0];
    store.placeEntity(entity.id, 80, 60);

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const node = fixture.nativeElement.querySelector('.canvas-node') as HTMLElement;
    node.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();

    const nameInput = fixture.nativeElement.querySelector(
      'ui5-input[aria-label="Edit entity name"]'
    ) as HTMLInputElement;
    nameInput.value = 'Client';
    nameInput.dispatchEvent(new Event('change', { bubbles: true }));

    const fieldInput = fixture.nativeElement.querySelector(
      'ui5-input[aria-label="Field name: id"]'
    ) as HTMLInputElement;
    fieldInput.value = 'client_id';
    fieldInput.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(store.document().entities[0].name).toBe('Client');
    expect(store.document().entities[0].fields[0].name).toBe('client_id');
    fixture.destroy();
  });

  it('closes the entity editor with Escape', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const entity = store.document().entities[0];
    store.placeEntity(entity.id, 80, 60);

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    fixture.nativeElement
      .querySelector('.canvas-node')
      .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    fixture.destroy();
  });

  it('creates an entity from the blank-canvas context menu without a sidebar', () => {
    const store = TestBed.inject(ErdStoreService);
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('aside.catalog')).toBeNull();
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;
    canvas.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 360,
        clientY: 240
      })
    );
    fixture.detectChanges();

    const createButton = Array.from(
      fixture.nativeElement.querySelectorAll(
        '[role="menuitem"]'
      ) as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('Create entity here'));
    expect(createButton).toBeTruthy();
    createButton?.click();
    fixture.detectChanges();

    expect(store.document().entities).toHaveLength(1);
    expect(store.document().entities[0].position).toEqual({ x: 360, y: 240 });
    expect(fixture.nativeElement.querySelector('.canvas-node')).toBeTruthy();
    fixture.destroy();
  });

  it('opens entity actions by right-click and starts a relationship from that entity', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 320, 60);

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const sourceNode = fixture.nativeElement.querySelector(
      `[aria-label^="Entity: Customer"]`
    ) as HTMLElement;
    sourceNode.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Edit entity');
    expect(fixture.nativeElement.textContent).toContain('Add field');
    expect(fixture.nativeElement.textContent).toContain('Add relationship');
    expect(fixture.nativeElement.textContent).toContain('Delete');

    const addRelationship = Array.from(
      fixture.nativeElement.querySelectorAll(
        '[role="menuitem"]'
      ) as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('Add relationship'));
    addRelationship?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.sourceEntityId()).toBe(source.id);
    expect(fixture.componentInstance.targetEntityId()).toBe(target.id);
    expect(fixture.nativeElement.querySelector('[aria-label="Relationship editor"]')).toBeTruthy();
    fixture.destroy();
  });

  it('starts a relationship draft from an entity handle', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;
    canvas.scrollLeft = 40;
    canvas.scrollTop = 60;
    const handle = fixture.nativeElement.querySelector('.connection-handle') as HTMLElement;
    handle.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        button: 0,
        clientX: 260,
        clientY: 130
      })
    );
    canvas.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 280, clientY: 150 })
    );
    fixture.detectChanges();

    const preview = fixture.nativeElement.querySelector(
      '.connection-preview'
    ) as SVGPathElement | null;
    expect(preview?.getAttribute('d')).toMatch(/^M 260 130 /);
    expect(preview?.getAttribute('d')).toMatch(/ 320 210$/);
    expect(fixture.nativeElement.querySelector('[aria-label="Relationship editor"]')).toBeNull();
    fixture.destroy();
  });

  it('starts a relationship draft from each entity edge without moving the entity', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const node = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;
    const edgeStarts = [
      { side: 'top', x: 150, y: 61, previewStart: 'M 150 60 ' },
      { side: 'right', x: 259, y: 91, previewStart: 'M 260 91 ' },
      { side: 'bottom', x: 150, y: 121, previewStart: 'M 150 122 ' },
      { side: 'left', x: 41, y: 91, previewStart: 'M 40 91 ' }
    ] as const;

    for (const edge of edgeStarts) {
      node.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          button: 0,
          clientX: edge.x,
          clientY: edge.y
        })
      );
      fixture.detectChanges();

      expect(fixture.componentInstance.connectionPreviewPath()).toContain(
        edge.previewStart
      );

      node.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          clientX: edge.x,
          clientY: edge.y
        })
      );
      canvas.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: edge.x + 30,
          clientY: edge.y + 30
        })
      );
      expect(store.document().entities[0].position).toEqual({ x: 40, y: 60 });
      fixture.componentInstance.onPointerCancel();
    }

    fixture.destroy();
  });

  it('drops a source-edge connection onto another entity and saves its source side', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );
    sourceNode.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 150,
        clientY: 61
      })
    );

    const targetNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${target.id}"]`
    ) as HTMLElement;
    targetNode.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 340, clientY: 90 })
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.relationshipEditor()).toBe(true);
    expect(fixture.componentInstance.sourceEntityId()).toBe(source.id);
    expect(fixture.componentInstance.targetEntityId()).toBe(target.id);

    const createButton = fixture.nativeElement.querySelector(
      '.relationship-editor ui5-button.primary'
    ) as HTMLButtonElement;
    createButton.click();

    expect(store.document().relationships).toHaveLength(1);
    expect(store.document().relationships[0].sourceSide).toBe('top');
    expect(store.document().relationships[0].targetSide).toBeUndefined();
    fixture.destroy();
  });

  it('clears the dragged source side when the source entity changes', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addEntity('Supplier');
    const alternateSource = store.document().entities[2];

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );
    sourceNode.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 150,
        clientY: 61
      })
    );
    const targetNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${target.id}"]`
    ) as HTMLElement;
    targetNode.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 340, clientY: 90 })
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.relationshipEditor()).toBe(true);
    const sourceSelect = fixture.nativeElement.querySelector(
      '.relationship-editor ui5-select'
    ) as HTMLSelectElement;
    sourceSelect.value = alternateSource.id;
    sourceSelect.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    const createButton = fixture.nativeElement.querySelector(
      '.relationship-editor ui5-button.primary'
    ) as HTMLButtonElement;
    createButton.click();

    expect(store.document().relationships[0].sourceEntityId).toBe(alternateSource.id);
    expect(store.document().relationships[0].sourceSide).toBeUndefined();
    fixture.destroy();
  });

  it('does not start an edge connection from an ambiguous corner', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const node = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );

    node.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 150,
        clientY: 61
      })
    );
    expect(fixture.componentInstance.connectionDraft()).not.toBeNull();
    fixture.componentInstance.onPointerCancel();

    node.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 41,
        clientY: 61
      })
    );

    expect(fixture.componentInstance.connectionDraft()).toBeNull();
    fixture.destroy();
  });

  it('ignores non-primary pointer presses on entity edges', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const node = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );

    node.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 150,
        clientY: 61
      })
    );
    expect(fixture.componentInstance.connectionDraft()).not.toBeNull();
    fixture.componentInstance.onPointerCancel();

    node.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 2,
        clientX: 150,
        clientY: 61
      })
    );

    expect(fixture.componentInstance.connectionDraft()).toBeNull();
    fixture.destroy();
  });

  it('cancels edge connections dropped on the source or outside entities', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );
    const startConnection = () =>
      sourceNode.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          button: 0,
          clientX: 150,
          clientY: 61
        })
      );

    startConnection();
    expect(fixture.componentInstance.connectionDraft()).not.toBeNull();
    sourceNode.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 150, clientY: 61 })
    );
    fixture.detectChanges();
    expect(fixture.componentInstance.connectionDraft()).toBeNull();
    expect(fixture.componentInstance.relationshipEditor()).toBe(false);

    startConnection();
    expect(fixture.componentInstance.connectionDraft()).not.toBeNull();
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;
    canvas.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 800, clientY: 500 })
    );
    fixture.detectChanges();
    expect(fixture.componentInstance.connectionDraft()).toBeNull();
    expect(fixture.componentInstance.relationshipEditor()).toBe(false);

    startConnection();
    expect(fixture.componentInstance.connectionDraft()).not.toBeNull();
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 800, clientY: 500 }));
    fixture.detectChanges();
    expect(fixture.componentInstance.connectionDraft()).toBeNull();
    expect(store.document().relationships).toHaveLength(0);
    fixture.destroy();
  });

  it('continues moving an entity when dragging its body', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const node = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;

    node.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 90 })
    );
    canvas.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, clientX: 150, clientY: 140 })
    );

    expect(store.document().entities[0].position).toEqual({ x: 90, y: 110 });
    expect(fixture.componentInstance.connectionDraft()).toBeNull();
    fixture.destroy();
  });

  it('does not open relationship editor when dropped on blank canvas', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const handle = fixture.nativeElement.querySelector('.connection-handle') as HTMLElement;
    handle.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 260, clientY: 130 })
    );
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;
    canvas.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 500, clientY: 300 })
    );
    fixture.detectChanges();

    expect(store.document().relationships).toHaveLength(0);
    expect(fixture.componentInstance.relationshipEditor()).toBe(false);
    expect(fixture.nativeElement.querySelector('.connection-preview')).toBeNull();
    fixture.destroy();
  });

  it('opens a prefilled relationship editor after dropping on another entity', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 320, 60);

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const handle = fixture.nativeElement.querySelector('.connection-handle') as HTMLElement;
    handle.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 260, clientY: 130 })
    );
    const targetNode = fixture.nativeElement.querySelector(
      `[aria-label^="Entity: Order"]`
    ) as HTMLElement;
    targetNode.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 320, clientY: 130 })
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.relationshipEditor()).toBe(true);
    expect(fixture.componentInstance.sourceEntityId()).toBe(source.id);
    expect(fixture.componentInstance.targetEntityId()).toBe(target.id);
    expect(fixture.componentInstance.sourceFieldId()).toBe(source.fields[0].id);
    expect(fixture.componentInstance.targetFieldId()).toBe(target.fields[0].id);
    fixture.destroy();
  });

  it('resolves a captured touch drop from the pointer coordinates', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 320, 60);

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const handle = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"] .connection-handle`
    ) as HTMLElement;
    const targetNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${target.id}"]`
    ) as HTMLElement;
    const previousElementFromPoint = Object.getOwnPropertyDescriptor(
      document,
      'elementFromPoint'
    );
    const elementFromPoint = vi.fn().mockReturnValue(targetNode);
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: elementFromPoint
    });

    try {
      handle.dispatchEvent(
        new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 260, clientY: 130 })
      );
      handle.dispatchEvent(
        new MouseEvent('pointerup', { bubbles: true, clientX: 340, clientY: 130 })
      );
      fixture.detectChanges();

      expect(elementFromPoint).toHaveBeenCalledWith(340, 130);
      expect(fixture.componentInstance.relationshipEditor()).toBe(true);
      expect(fixture.componentInstance.sourceEntityId()).toBe(source.id);
      expect(fixture.componentInstance.targetEntityId()).toBe(target.id);
    } finally {
      if (previousElementFromPoint) {
        Object.defineProperty(document, 'elementFromPoint', previousElementFromPoint);
      } else {
        Reflect.deleteProperty(document, 'elementFromPoint');
      }
      fixture.destroy();
    }
  });

  it('clears a connector dropped on its source without changing relationships', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 320, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationshipsBeforeDrop = store.document().relationships;

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const handle = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"] .connection-handle`
    ) as HTMLElement;
    handle.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 260, clientY: 130 })
    );
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    sourceNode.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 260, clientY: 130 })
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.connectionDraft()).toBeNull();
    expect(fixture.componentInstance.relationshipEditor()).toBe(false);
    expect(store.document().relationships).toEqual(relationshipsBeforeDrop);
    fixture.destroy();
  });

  it('does not save a canceled relationship', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 320, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationshipsBeforeCancel = store.document().relationships;

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const handle = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"] .connection-handle`
    ) as HTMLElement;
    handle.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 260, clientY: 130 })
    );
    const targetNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${target.id}"]`
    ) as HTMLElement;
    targetNode.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 320, clientY: 130 })
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.relationshipEditor()).toBe(true);
    expect(fixture.componentInstance.sourceEntityId()).toBe(source.id);
    expect(fixture.componentInstance.targetEntityId()).toBe(target.id);

    const closeButton = fixture.nativeElement.querySelector(
      '[aria-label="Close relationship editor"]'
    ) as HTMLButtonElement;
    closeButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.relationshipEditor()).toBe(false);
    expect(store.document().relationships).toEqual(relationshipsBeforeCancel);
    fixture.destroy();
  });

  it('clears a connection draft when released outside the canvas', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const handle = fixture.nativeElement.querySelector('.connection-handle') as HTMLElement;
    handle.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 260, clientY: 130 })
    );
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.connection-preview')).toBeNull();
    fixture.destroy();
  });

  it('saves chosen fields and cardinality', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    store.addEntity('Order');
    const source = store.document().entities[0];
    const target = store.document().entities[1];

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    fixture.componentInstance.openRelationshipEditor(source.id, target.id);
    fixture.componentInstance.sourceFieldId.set(source.fields[0].id);
    fixture.componentInstance.targetFieldId.set(target.fields[0].id);
    fixture.componentInstance.sourceMultiplicity.set('0..*');
    fixture.componentInstance.targetMultiplicity.set('1..*');

    fixture.componentInstance.createRelationship();
    fixture.detectChanges();

    expect(store.document().relationships).toHaveLength(1);
    expect(store.document().relationships[0]).toMatchObject({
      sourceEntityId: source.id,
      sourceFieldId: source.fields[0].id,
      targetEntityId: target.id,
      targetFieldId: target.fields[0].id,
      cardinality: 'many-to-many',
      sourceMultiplicity: '0..*',
      targetMultiplicity: '1..*'
    });
    fixture.destroy();
  });

  it('maps legacy cardinalities to required endpoint multiplicities', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    store.addEntity('Order');
    const source = store.document().entities[0];
    const target = store.document().entities[1];
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const relationships: ErdRelationship[] = [
      {
        id: 'one-one',
        sourceEntityId: source.id,
        sourceFieldId: source.fields[0].id,
        targetEntityId: target.id,
        targetFieldId: target.fields[0].id,
        cardinality: 'one-to-one'
      },
      {
        id: 'one-many',
        sourceEntityId: source.id,
        sourceFieldId: source.fields[0].id,
        targetEntityId: target.id,
        targetFieldId: target.fields[0].id,
        cardinality: 'one-to-many'
      },
      {
        id: 'many-many',
        sourceEntityId: source.id,
        sourceFieldId: source.fields[0].id,
        targetEntityId: target.id,
        targetFieldId: target.fields[0].id,
        cardinality: 'many-to-many'
      }
    ];

    expect(fixture.componentInstance.relationshipMultiplicity(relationships[0], 'source')).toBe('1..1');
    expect(fixture.componentInstance.relationshipMultiplicity(relationships[0], 'target')).toBe('1..1');
    expect(fixture.componentInstance.relationshipMultiplicity(relationships[1], 'source')).toBe('1..1');
    expect(fixture.componentInstance.relationshipMultiplicity(relationships[1], 'target')).toBe('1..*');
    expect(fixture.componentInstance.relationshipMultiplicity(relationships[2], 'source')).toBe('1..*');
    expect(fixture.componentInstance.relationshipMultiplicity(relationships[2], 'target')).toBe('1..*');
    fixture.destroy();
  });

  it('updates existing endpoint multiplicities from the relationship editor', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    store.addEntity('Order');
    const [source, target] = store.document().entities;
    store.addRelationship(source.id, source.fields[0].id, target.id, target.fields[0].id, 'one-to-many');
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.componentInstance.openRelationshipEditor();
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector(
      '.relationship-list ui5-select[aria-label$="target multiplicity"]'
    ) as HTMLSelectElement;
    select.value = '0..*';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(store.document().relationships[0]).toMatchObject({
      sourceMultiplicity: '1..1',
      targetMultiplicity: '0..*',
      cardinality: 'one-to-many'
    });
    expect(fixture.nativeElement.querySelector('[data-multiplicity-endpoint="target"]').textContent.trim()).toBe('0..*');
    expect(fixture.nativeElement.querySelector('.relationship-connector').getAttribute('aria-label')).toContain('0..*');
    fixture.destroy();
  });

  it('routes a connector to the facing edges when the target is left of the source', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 400, 100);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 40, 100);
    const relationship = {
      id: 'left-target',
      sourceEntityId: source.id,
      sourceFieldId: source.fields[0].id,
      targetEntityId: target.id,
      targetFieldId: target.fields[0].id,
      cardinality: 'one-to-many' as const
    };

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.relationshipPath(relationship)).toBe(
      'M 400 131 C 352 131, 308 131, 260 131'
    );
    fixture.destroy();
  });

  it('automatically routes horizontal and vertical relationships to facing sides', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Left');
    const horizontalSource = store.document().entities[0];
    store.placeEntity(horizontalSource.id, 40, 60);
    store.addEntity('Right');
    const horizontalTarget = store.document().entities[1];
    store.placeEntity(horizontalTarget.id, 340, 60);
    store.addRelationship(
      horizontalSource.id,
      horizontalSource.fields[0].id,
      horizontalTarget.id,
      horizontalTarget.fields[0].id,
      'one-to-many'
    );
    store.addEntity('Lower');
    const verticalSource = store.document().entities[2];
    store.placeEntity(verticalSource.id, 40, 300);
    store.addEntity('Upper');
    const verticalTarget = store.document().entities[3];
    store.placeEntity(verticalTarget.id, 40, 60);
    store.addRelationship(
      verticalSource.id,
      verticalSource.fields[0].id,
      verticalTarget.id,
      verticalTarget.fields[0].id,
      'one-to-many'
    );
    const [horizontal, vertical] = store.document().relationships;

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.relationshipPath(horizontal)).toBe(
      'M 260 91 C 308 91, 292 91, 340 91'
    );
    expect(fixture.componentInstance.relationshipPath(vertical)).toBe(
      'M 150 300 C 150 252, 150 170, 150 122'
    );
    fixture.destroy();
  });

  it('uses persisted sides for both relationship endpoints', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];
    store.updateRelationshipSide(relationship.id, 'source', 'top');
    store.updateRelationshipSide(relationship.id, 'target', 'bottom');

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.relationshipPath(store.document().relationships[0])).toBe(
      'M 150 60 C 150 12, 450 170, 450 122'
    );
    fixture.destroy();
  });

  it('displays endpoint multiplicities outside entities on a vertical route', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Parent');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 300);
    store.addEntity('Child');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 40, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const connector = fixture.nativeElement.querySelector(
      '[data-relationship-id]'
    ) as SVGPathElement;

    expect(connector.getAttribute('d')).toBe(
      'M 150 300 C 150 252, 150 170, 150 122'
    );
    const sourceLabel = fixture.nativeElement.querySelector('[data-multiplicity-endpoint="source"]') as SVGTextElement;
    const targetLabel = fixture.nativeElement.querySelector('[data-multiplicity-endpoint="target"]') as SVGTextElement;
    expect(sourceLabel.textContent?.trim()).toBe('1..1');
    expect(targetLabel.textContent?.trim()).toBe('1..*');
    expect(sourceLabel.getAttribute('y')).toBe('276');
    expect(targetLabel.getAttribute('y')).toBe('154');
    fixture.destroy();
  });

  it('updates endpoint coordinates when an entity moves without losing its side', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];
    store.updateRelationshipSide(relationship.id, 'source', 'top');

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    expect(
      fixture.componentInstance.relationshipPath(store.document().relationships[0])
    ).toContain('M 150 60 ');

    store.placeEntity(source.id, 80, 100);

    expect(fixture.componentInstance.relationshipPath(store.document().relationships[0])).toContain(
      'M 190 100 '
    );
    expect(store.document().relationships[0].sourceSide).toBe('top');
    fixture.destroy();
  });

  it('drags only the selected endpoint to each entity side', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    fixture.componentInstance.selectRelationship(relationship.id);
    fixture.detectChanges();
    const handle = fixture.nativeElement.querySelector(
      '[data-endpoint="source"]'
    ) as SVGElement;
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 60, 220, 120));
    const elementFromPoint = vi.fn().mockReturnValue(handle);
    const previousElementFromPoint = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: elementFromPoint
    });

    const sidePoints = [
      { side: 'left', x: 42, y: 120 },
      { side: 'right', x: 258, y: 120 },
      { side: 'top', x: 150, y: 62 },
      { side: 'bottom', x: 150, y: 178 }
    ] as const;
    try {
      for (const point of sidePoints) {
        handle.dispatchEvent(
          new MouseEvent('pointerdown', { bubbles: true, clientX: 150, clientY: 120 })
        );
        canvas.dispatchEvent(
          new MouseEvent('pointermove', { bubbles: true, clientX: point.x, clientY: point.y })
        );
        window.dispatchEvent(
          new MouseEvent('pointerup', { bubbles: true, clientX: point.x, clientY: point.y })
        );
        fixture.detectChanges();

        expect(store.document().relationships[0].sourceSide).toBe(point.side);
        expect(store.document().relationships[0].targetSide).toBeUndefined();
      }
    } finally {
      if (previousElementFromPoint) {
        Object.defineProperty(document, 'elementFromPoint', previousElementFromPoint);
      } else {
        Reflect.deleteProperty(document, 'elementFromPoint');
      }
      fixture.destroy();
    }
  });

  it('leaves the saved side unchanged when an endpoint drag is canceled or released outside its entity', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];
    store.updateRelationshipSide(relationship.id, 'source', 'left');

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    fixture.componentInstance.selectRelationship(relationship.id);
    fixture.detectChanges();
    const handle = fixture.nativeElement.querySelector(
      '[data-endpoint="source"]'
    ) as SVGElement;
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 60, 220, 120));
    const elementFromPoint = vi.fn().mockReturnValue(canvas);
    const previousElementFromPoint = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: elementFromPoint
    });
    try {
      handle.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 42, clientY: 120 }));
      canvas.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 150, clientY: 62 }));
      window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 500, clientY: 400 }));
      fixture.detectChanges();
      expect(store.document().relationships[0].sourceSide).toBe('left');

      elementFromPoint.mockReturnValue(sourceNode);
      handle.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 42, clientY: 120 }));
      canvas.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 150, clientY: 178 }));
      window.dispatchEvent(new MouseEvent('pointercancel', { bubbles: true }));
      fixture.detectChanges();

      expect(store.document().relationships[0].sourceSide).toBe('left');
    } finally {
      if (previousElementFromPoint) {
        Object.defineProperty(document, 'elementFromPoint', previousElementFromPoint);
      } else {
        Reflect.deleteProperty(document, 'elementFromPoint');
      }
      fixture.destroy();
    }
  });

  it('changes the focused endpoint side with arrow keys', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    fixture.componentInstance.selectRelationship(relationship.id);
    fixture.detectChanges();
    const handle = fixture.nativeElement.querySelector(
      '[data-endpoint="source"]'
    ) as SVGElement;
    const directions = [
      { key: 'ArrowLeft', side: 'left' },
      { key: 'ArrowRight', side: 'right' },
      { key: 'ArrowUp', side: 'top' },
      { key: 'ArrowDown', side: 'bottom' }
    ] as const;

    expect(handle.getAttribute('aria-label')).toContain('Source endpoint');
    for (const direction of directions) {
      handle.dispatchEvent(
        new KeyboardEvent('keydown', { key: direction.key, bubbles: true, cancelable: true })
      );
      fixture.detectChanges();
      expect(store.document().relationships[0].sourceSide).toBe(direction.side);
      expect(store.document().relationships[0].targetSide).toBeUndefined();
    }
    fixture.destroy();
  });

  it('starts a drag from the source line endpoint without visible pointer controls', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const hitArea = fixture.nativeElement.querySelector(
      '.relationship-hit-area'
    ) as SVGPathElement | null;
    expect(hitArea).toBeTruthy();
    if (!hitArea) {
      fixture.destroy();
      return;
    }
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;

    hitArea.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, clientX: 260, clientY: 91 })
    );
    canvas.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 42, clientY: 91 })
    );
    window.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 42, clientY: 91 })
    );

    expect(store.document().relationships[0].sourceSide).toBe('left');
    expect(store.document().relationships[0].targetSide).toBeUndefined();
    fixture.destroy();
  });

  it('starts a drag from the target line endpoint without changing the source', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const hitArea = fixture.nativeElement.querySelector(
      '.relationship-hit-area'
    ) as SVGPathElement | null;
    expect(hitArea).toBeTruthy();
    if (!hitArea) {
      fixture.destroy();
      return;
    }
    const targetNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${target.id}"]`
    ) as HTMLElement;
    vi.spyOn(targetNode, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(340, 60, 220, 62)
    );
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;

    hitArea.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, clientX: 340, clientY: 91 })
    );
    canvas.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 558, clientY: 91 })
    );
    window.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 558, clientY: 91 })
    );

    expect(store.document().relationships[0].sourceSide).toBeUndefined();
    expect(store.document().relationships[0].targetSide).toBe('right');
    fixture.destroy();
  });

  it('selects a connector without changing endpoint sides when pressed away from its ends', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const hitArea = fixture.nativeElement.querySelector(
      '.relationship-hit-area'
    ) as SVGPathElement | null;
    expect(hitArea).toBeTruthy();
    if (!hitArea) {
      fixture.destroy();
      return;
    }

    hitArea.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, clientX: 300, clientY: 91 })
    );
    window.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 300, clientY: 91 })
    );

    expect(fixture.componentInstance.selectedRelationshipId()).toBe(relationship.id);
    expect(fixture.componentInstance.endpointDrag()).toBeNull();
    expect(store.document().relationships[0].sourceSide).toBeUndefined();
    expect(store.document().relationships[0].targetSide).toBeUndefined();
    fixture.destroy();
  });

  it('does not start an endpoint drag when both endpoints are equally near', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 260, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const hitArea = fixture.nativeElement.querySelector(
      '.relationship-hit-area'
    ) as SVGPathElement | null;
    expect(hitArea).toBeTruthy();
    if (!hitArea) {
      fixture.destroy();
      return;
    }

    hitArea.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, clientX: 260, clientY: 91 })
    );

    expect(fixture.componentInstance.selectedRelationshipId()).toBe(relationship.id);
    expect(fixture.componentInstance.endpointDrag()).toBeNull();
    expect(store.document().relationships[0].sourceSide).toBeUndefined();
    expect(store.document().relationships[0].targetSide).toBeUndefined();
    fixture.destroy();
  });

  it('drags the nearer endpoint when both endpoints are within the grab radius', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 270, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const hitArea = fixture.nativeElement.querySelector(
      '.relationship-hit-area'
    ) as SVGPathElement;
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );
    const canvas = fixture.nativeElement.querySelector('.canvas') as HTMLElement;

    hitArea.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, clientX: 262, clientY: 91 })
    );
    canvas.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 42, clientY: 91 })
    );
    window.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 42, clientY: 91 })
    );

    expect(store.document().relationships[0].sourceSide).toBe('left');
    expect(store.document().relationships[0].targetSide).toBeUndefined();
    fixture.destroy();
  });

  it('selects a relationship and reveals endpoint controls from the keyboard', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    for (const key of ['Enter', ' ']) {
      fixture.componentInstance.selectedRelationshipId.set(null);
      fixture.detectChanges();
      const connector = fixture.nativeElement.querySelector(
        '[data-relationship-id]'
      ) as SVGPathElement;

      expect(connector.getAttribute('role')).toBe('button');
      expect(connector.getAttribute('tabindex')).toBe('0');
      expect(connector.getAttribute('aria-label')).toContain('Customer');
      connector.focus();
      connector.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      );
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelectorAll('.relationship-endpoint-handle')).toHaveLength(2);
    }

    fixture.destroy();
  });

  it('does not pin an automatically routed endpoint on click without dragging', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 340, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    fixture.componentInstance.selectRelationship(relationship.id);
    fixture.detectChanges();
    const handle = fixture.nativeElement.querySelector(
      '[data-endpoint="source"]'
    ) as HTMLButtonElement;
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-entity-id="${source.id}"]`
    ) as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(40, 60, 220, 62)
    );

    handle.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, clientX: 260, clientY: 91 })
    );
    window.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 260, clientY: 91 })
    );

    expect(store.document().relationships[0].sourceSide).toBeUndefined();
    fixture.destroy();
  });

  it('selects and deletes a relationship connector', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 320, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const connector = fixture.nativeElement.querySelector(
      '[data-relationship-id]'
    ) as SVGPathElement;
    connector.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(connector.classList.contains('selected')).toBe(true);

    connector.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 400, clientY: 130 })
    );
    fixture.detectChanges();

    expect(store.document().relationships).toHaveLength(0);
    fixture.destroy();
  });

  it('fans overlapping relationships between the same entities into separate lines', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 320, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-one'
    );

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const lines = fixture.nativeElement.querySelectorAll(
      '.relationship-connector'
    ) as NodeListOf<SVGPathElement>;

    expect(lines).toHaveLength(2);
    expect(lines[0].getAttribute('d')).not.toBe(lines[1].getAttribute('d'));
    fixture.destroy();
  });

  it('keeps selected relationships as lines without visible pointer handles', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    const source = store.document().entities[0];
    store.placeEntity(source.id, 40, 60);
    store.addEntity('Order');
    const target = store.document().entities[1];
    store.placeEntity(target.id, 320, 60);
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    const relationship = store.document().relationships[0];

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    fixture.componentInstance.selectRelationship(relationship.id);
    fixture.detectChanges();
    const handle = fixture.nativeElement.querySelector(
      '.relationship-endpoint-handle'
    ) as HTMLButtonElement;

    expect(getComputedStyle(handle).opacity).toBe('0');
    expect(getComputedStyle(handle).pointerEvents).toBe('none');
    fixture.destroy();
  });

  it('positions imported unplaced entities before rendering connectors', async () => {
    const store = TestBed.inject(ErdStoreService);
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;

    const document = {
      format: 'erd-catalog-designer',
      version: 1,
      entities: [
        {
          id: 'legacy-source',
          name: 'Legacy source',
          fields: [{ id: 'legacy-source-id', name: 'id', dataType: 'integer', primaryKey: true, foreignKey: false, nullable: false, unique: true }]
        },
        {
          id: 'legacy-target',
          name: 'Legacy target',
          fields: [{ id: 'legacy-target-id', name: 'id', dataType: 'integer', primaryKey: true, foreignKey: false, nullable: false, unique: true }]
        }
      ],
      relationships: []
    };
    const file = new File([JSON.stringify(document)], 'legacy.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    await fixture.componentInstance.onImport({ target: input } as unknown as Event);
    fixture.detectChanges();

    expect(store.document().entities).toHaveLength(2);
    expect(store.document().entities[0].position).toBeTruthy();
    expect(store.document().entities[1].position).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.canvas-node')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.connection-handle')).toHaveLength(2);
    fixture.destroy();
  });

  it('allows keyboard relationship creation without dragging', () => {
    const store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    store.addEntity('Order');

    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();

    const toolbarAction = Array.from(
      fixture.nativeElement.querySelectorAll(
        '.erd-actions ui5-button'
      ) as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.trim() === 'Add relationship');
    toolbarAction?.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[aria-label="Relationship editor"]')).toBeTruthy();
    expect(fixture.componentInstance.sourceEntityId()).toBe(store.document().entities[0].id);
    expect(fixture.componentInstance.targetEntityId()).toBe(store.document().entities[1].id);
    fixture.destroy();
  });
});
