import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ErdComponent } from './erd.component';
import { ErdStoreService } from './services/erd-store.service';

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

  it('opens the relationship editor for a different entity drop', () => {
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
    fixture.destroy();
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

  it('leaves relationships unchanged when canceling after a valid connector drop', () => {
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
