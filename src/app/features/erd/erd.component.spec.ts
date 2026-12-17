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
      'input[aria-label="Edit entity name"]'
    ) as HTMLInputElement;
    nameInput.value = 'Client';
    nameInput.dispatchEvent(new Event('change', { bubbles: true }));

    const fieldInput = fixture.nativeElement.querySelector(
      'input[aria-label="Field name: id"]'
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
    fixture.componentInstance.cardinality.set('many-to-many');

    fixture.componentInstance.createRelationship();
    fixture.detectChanges();

    expect(store.document().relationships).toHaveLength(1);
    expect(store.document().relationships[0]).toMatchObject({
      sourceEntityId: source.id,
      sourceFieldId: source.fields[0].id,
      targetEntityId: target.id,
      targetFieldId: target.fields[0].id,
      cardinality: 'many-to-many'
    });
    fixture.destroy();
  });

  it('maps each cardinality to the correct endpoint markers', () => {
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

    expect(fixture.componentInstance.relationshipMarker(relationships[0], 'source')).toBe('erd-one');
    expect(fixture.componentInstance.relationshipMarker(relationships[0], 'target')).toBe('erd-one');
    expect(fixture.componentInstance.relationshipMarker(relationships[1], 'source')).toBe('erd-one');
    expect(fixture.componentInstance.relationshipMarker(relationships[1], 'target')).toBe('erd-many');
    expect(fixture.componentInstance.relationshipMarker(relationships[2], 'source')).toBe('erd-many');
    expect(fixture.componentInstance.relationshipMarker(relationships[2], 'target')).toBe('erd-many');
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
      'M 400 170 C 330 170, 330 170, 260 170'
    );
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

  it('positions imported unplaced entities before rendering connectors', async () => {
    const store = TestBed.inject(ErdStoreService);
    const fixture = TestBed.createComponent(ErdComponent);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('.hidden') as HTMLInputElement;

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
        '.erd-actions button'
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
