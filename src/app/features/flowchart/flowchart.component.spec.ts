import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FlowchartComponent } from './flowchart.component';
import { FlowchartNodeType } from './models/flowchart.model';
import { FlowchartStoreService } from './services/flowchart-store.service';
import { CaptureService } from '../../services/capture.service';

describe('FlowchartComponent', () => {
  let storedValues: Map<string, string>;

  beforeEach(() => {
    storedValues = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storedValues.get(key) ?? null,
      setItem: (key: string, value: string) => storedValues.set(key, value),
      removeItem: (key: string) => storedValues.delete(key),
    });
    TestBed.configureTestingModule({
      imports: [FlowchartComponent],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function dropShape(canvas: HTMLElement, type: FlowchartNodeType, x: number, y: number): void {
    const event = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperties(event, {
      clientX: { value: x },
      clientY: { value: y },
      dataTransfer: {
        value: { getData: (key: string) => (key === 'application/x-flowchart-node' ? type : '') },
      },
    });
    canvas.dispatchEvent(event);
  }

  function chooseImportFile(input: HTMLInputElement, contents: string): void {
    const file = new File([contents], 'flowchart.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  it('drops all supported palette shapes onto the canvas', () => {
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('.flow-canvas') as HTMLElement;
    const types: FlowchartNodeType[] = ['start-end', 'process', 'decision', 'input-output'];

    types.forEach((type, index) => dropShape(canvas, type, 100 + index * 160, 120));
    fixture.detectChanges();

    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll(
          '[data-flowchart-node-id]',
        ) as NodeListOf<HTMLElement>,
      ).map((node) => node.dataset['nodeType']),
    ).toEqual(['terminator', 'process', 'decision', 'input-output']);
    fixture.destroy();
  });

  it('renders and adds every flowchart symbol by click, with drag-and-drop support', () => {
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const types = [
      'terminator',
      'process',
      'decision',
      'input-output',
      'predefined-process',
      'document',
      'multiple-documents',
      'stored-data',
      'database',
      'manual-input',
      'manual-operation',
      'preparation',
      'display',
      'delay',
      'on-page-connector',
      'off-page-connector',
      'merge',
      'or',
      'collate',
      'sort',
      'extract',
    ];
    const paletteTypes = Array.from(
      fixture.nativeElement.querySelectorAll('[data-shape-type]') as NodeListOf<HTMLElement>,
    ).map((button) => button.dataset['shapeType']);

    expect(paletteTypes).toEqual(types);
    fixture.nativeElement
      .querySelectorAll('[data-shape-type]')
      .forEach((button: HTMLButtonElement) => button.click());
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('.flow-canvas') as HTMLElement;
    dropShape(canvas, 'database', 400, 300);
    fixture.detectChanges();

    const nodes = Array.from(
      fixture.nativeElement.querySelectorAll('[data-flowchart-node-id]') as NodeListOf<HTMLElement>,
    );
    expect(nodes.map((node) => node.dataset['nodeType'])).toEqual([...types, 'database']);
    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll('[data-shape-outline]') as NodeListOf<SVGPathElement>,
      ).map((path) => path.getAttribute('d')),
    ).toHaveLength(types.length + 1);
    const geometries = nodes.map((node) => {
      const outline = node.querySelector('[data-shape-outline]')?.getAttribute('d');
      const detail = node.querySelector('.flow-node__detail')?.getAttribute('d') ?? '';
      return `${outline}|${detail}`;
    });
    expect(new Set(geometries).size).toBe(types.length);
    fixture.destroy();
  });

  it('creates horizontal swimlanes from the palette and vertical swimlanes from the canvas menu', () => {
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const horizontal = fixture.nativeElement.querySelector(
      '[data-add-swimlane="horizontal"]',
    ) as HTMLButtonElement | null;
    expect(horizontal).not.toBeNull();
    horizontal?.click();
    fixture.detectChanges();

    const canvas = fixture.nativeElement.querySelector('.flow-canvas') as HTMLElement;
    canvas.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 300,
        clientY: 250,
      }),
    );
    fixture.detectChanges();
    const vertical = fixture.nativeElement.querySelector(
      '[data-menu-swimlane="vertical"]',
    ) as HTMLButtonElement | null;
    expect(vertical).not.toBeNull();
    vertical?.click();
    fixture.detectChanges();

    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll('[data-swimlane-orientation]') as NodeListOf<Element>,
      ).map((element) => element.getAttribute('data-swimlane-orientation')),
    ).toEqual(['horizontal', 'vertical']);
    fixture.destroy();
  });

  it('renames a lane and appends another lane from its context menu', () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addSwimlane('horizontal', 100, 100);
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const lane = fixture.nativeElement.querySelector('[data-lane-id]') as HTMLElement | null;
    expect(lane).not.toBeNull();
    if (!lane) return;
    lane.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 110, clientY: 110 }),
    );
    fixture.detectChanges();
    const rename = fixture.nativeElement.querySelector(
      '[data-menu-action="rename-lane"]',
    ) as HTMLButtonElement | null;
    expect(rename).not.toBeNull();
    rename?.click();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector(
      '[aria-label="Swimlane label"]',
    ) as HTMLInputElement | null;
    expect(input).not.toBeNull();
    if (!input) return;
    input.value = 'Customer';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.nativeElement
      .querySelector('[data-action="save-lane-label"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(store.document().swimlanes[0].lanes[0].label).toBe('Customer');

    lane.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 110, clientY: 110 }),
    );
    fixture.detectChanges();
    const addLane = fixture.nativeElement.querySelector(
      '[data-menu-action="add-lane"]',
    ) as HTMLButtonElement | null;
    expect(addLane).not.toBeNull();
    addLane?.click();
    expect(store.document().swimlanes[0].lanes).toHaveLength(4);
    fixture.destroy();
  });

  it('moves a swimlane and its assigned nodes by dragging its header', () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addSwimlane('horizontal', 100, 100);
    store.addNode('process', 130, 120);
    const swimlane = store.document().swimlanes[0];
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const header = fixture.nativeElement.querySelector(
      '[data-swimlane-drag-handle]',
    ) as HTMLElement | null;
    expect(header).not.toBeNull();
    if (!header) return;
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 900, 24));
    const canvas = fixture.nativeElement.querySelector('.flow-canvas') as HTMLElement;
    header.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 120, clientY: 110 }),
    );
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 220, clientY: 260 }));

    expect(store.document().swimlanes[0]).toMatchObject({ id: swimlane.id, x: 200, y: 250 });
    expect(store.document().nodes[0]).toMatchObject({ x: 230, y: 270, laneId: swimlane.lanes[0].id });
    fixture.destroy();
  });

  it('deletes a swimlane from its context menu without deleting its nodes', () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addSwimlane('vertical', 100, 100);
    store.addNode('process', 120, 120);
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const header = fixture.nativeElement.querySelector(
      '[data-swimlane-drag-handle]',
    ) as HTMLElement | null;
    expect(header).not.toBeNull();
    if (!header) return;
    header.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 120, clientY: 100 }),
    );
    fixture.detectChanges();
    const deleteAction = fixture.nativeElement.querySelector(
      '[data-menu-action="delete-swimlane"]',
    ) as HTMLButtonElement | null;
    expect(deleteAction).not.toBeNull();
    deleteAction?.click();

    expect(store.document().swimlanes).toHaveLength(0);
    expect(store.document().nodes).toMatchObject([{ label: 'Process', laneId: null }]);
    fixture.destroy();
  });

  it('opens the local file picker from the import control', () => {
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector(
      '[data-flowchart-import]',
    ) as HTMLInputElement;
    expect(input.tagName).toBe('INPUT');
    expect(input.type).toBe('file');
    const openPicker = vi.spyOn(input, 'click');

    (fixture.nativeElement.querySelector('[data-trigger-import]') as HTMLButtonElement).click();

    expect(openPicker).toHaveBeenCalledOnce();
    fixture.destroy();
  });

  it('exports the complete version-two document as JSON', async () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.importDocument({
      format: 'flowchart-designer',
      version: 2,
      nodes: [
        { id: 'node-1', type: 'process', label: 'Review', x: 120, y: 80, laneId: 'lane-1' },
        { id: 'node-2', type: 'database', label: 'Save', x: 400, y: 80, laneId: null },
      ],
      connectors: [{ id: 'connector-1', sourceId: 'node-1', targetId: 'node-2' }],
      swimlanes: [
        {
          id: 'swimlane-1',
          orientation: 'horizontal',
          x: 100,
          y: 50,
          width: 900,
          height: 360,
          lanes: [
            { id: 'lane-1', label: 'Operator' },
            { id: 'lane-2', label: 'Supervisor' },
            { id: 'lane-3', label: 'System' },
          ],
        },
      ],
    });
    let downloadName = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadName = this.download;
    });
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const blobs: Blob[] = [];
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn((blob: Blob) => {
        blobs.push(blob);
        return 'blob:flowchart';
      }),
      revokeObjectURL: vi.fn(),
    });
    const exportButton = fixture.nativeElement.querySelector(
      '[data-export-json]',
    ) as HTMLButtonElement | null;
    expect(exportButton).not.toBeNull();
    exportButton?.click();

    expect(downloadName).toBe('flowchart.json');
    expect(JSON.parse(await blobs[0].text())).toEqual(store.exportDocument());
    fixture.destroy();
  });

  it('imports version-one and version-two JSON files after confirming replacement', async () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addNode('process', 10, 20);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector(
      '[data-flowchart-import]',
    ) as HTMLInputElement | null;
    expect(input).not.toBeNull();
    if (!input) return;

    chooseImportFile(
      input,
      JSON.stringify({
        format: 'flowchart-designer',
        version: 1,
        nodes: [{ id: 'legacy', type: 'start-end', label: 'Start', x: 15, y: 25 }],
        connectors: [],
      }),
    );
    await fixture.whenStable();
    fixture.detectChanges();
    expect(store.document().nodes).toMatchObject([{ id: 'legacy', type: 'terminator' }]);

    chooseImportFile(
      input,
      JSON.stringify({
        format: 'flowchart-designer',
        version: 2,
        nodes: [{ id: 'new', type: 'database', label: 'Data', x: 50, y: 70, laneId: null }],
        connectors: [],
        swimlanes: [],
      }),
    );
    await fixture.whenStable();
    fixture.detectChanges();
    expect(store.document().nodes).toMatchObject([{ id: 'new', type: 'database', label: 'Data' }]);
    expect(store.document().version).toBe(2);
    expect(window.confirm).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'Flowchart imported',
    );
    fixture.destroy();
  });

  it('rejects invalid imports without changing the current document', async () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addNode('process', 10, 20);
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector(
      '[data-flowchart-import]',
    ) as HTMLInputElement | null;
    expect(input).not.toBeNull();
    if (!input) return;
    chooseImportFile(input, '{not json');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(store.document().nodes).toMatchObject([{ type: 'process', label: 'Process' }]);
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'Import failed',
    );
    fixture.destroy();
  });

  it('keeps the existing document when replacement is canceled', async () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addNode('process', 10, 20);
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector(
      '[data-flowchart-import]',
    ) as HTMLInputElement | null;
    expect(input).not.toBeNull();
    if (!input) return;
    chooseImportFile(
      input,
      JSON.stringify({
        format: 'flowchart-designer',
        version: 2,
        nodes: [{ id: 'replacement', type: 'decision', label: 'Replace', x: 10, y: 20, laneId: null }],
        connectors: [],
        swimlanes: [],
      }),
    );
    await fixture.whenStable();

    expect(store.document().nodes).toMatchObject([{ type: 'process', label: 'Process' }]);
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'Import canceled',
    );
    fixture.destroy();
  });

  it('exports the full flowchart surface as a PNG', async () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addNode('process', 2500, 1700);
    const capture = vi
      .spyOn(TestBed.inject(CaptureService), 'captureElement')
      .mockResolvedValue('data:image/png;base64,test');
    let downloadName = '';
    let downloadUrl = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadName = this.download;
      downloadUrl = this.href;
    });
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const exportButton = fixture.nativeElement.querySelector(
      '[data-export-png]',
    ) as HTMLButtonElement | null;
    expect(exportButton).not.toBeNull();
    exportButton?.click();
    await fixture.whenStable();

    const surface = fixture.nativeElement.querySelector('.flow-canvas-surface') as HTMLElement;
    expect(capture).toHaveBeenCalledWith(surface);
    expect(surface.style.width).toBe('2650px');
    expect(surface.style.height).toBe('1780px');
    expect(downloadName).toBe('flowchart.png');
    expect(downloadUrl).toBe('data:image/png;base64,test');
    fixture.destroy();
  });

  it('reports PNG capture failures in the accessible status region', async () => {
    vi.spyOn(TestBed.inject(CaptureService), 'captureElement').mockRejectedValue(
      new Error('capture failed'),
    );
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const exportButton = fixture.nativeElement.querySelector(
      '[data-export-png]',
    ) as HTMLButtonElement | null;
    expect(exportButton).not.toBeNull();
    exportButton?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'capture failed',
    );
    fixture.destroy();
  });

  it('creates a shape from the canvas context menu at the pointer position', () => {
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('.flow-canvas') as HTMLElement;
    canvas.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 180,
        clientY: 140,
      }),
    );
    fixture.detectChanges();
    const createDecision = fixture.nativeElement.querySelector(
      '[data-menu-shape="decision"]',
    ) as HTMLButtonElement;
    createDecision.click();
    fixture.detectChanges();

    const node = fixture.nativeElement.querySelector('[data-node-type="decision"]') as HTMLElement;
    expect(node.style.left).toBe('180px');
    expect(node.style.top).toBe('140px');
    fixture.destroy();
  });

  it('edits a node label and deletes it from the node context menu', () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addNode('process', 40, 60);
    const nodeId = store.document().nodes[0].id;
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const node = fixture.nativeElement.querySelector(
      `[data-flowchart-node-id="${nodeId}"]`,
    ) as HTMLElement;
    node.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 70 }),
    );
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('[data-menu-action="edit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector(
      '[aria-label="Flowchart node label"]',
    ) as HTMLInputElement;
    input.value = 'Review request';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    (
      fixture.nativeElement.querySelector('[data-action="save-label"]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(store.document().nodes[0].label).toBe('Review request');

    node.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 70 }),
    );
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector('[data-menu-action="delete-node"]') as HTMLButtonElement
    ).click();
    expect(store.document().nodes).toHaveLength(0);
    fixture.destroy();
  });

  it('creates a directed connector by dragging from a source node edge to another node', () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addNode('start-end', 40, 60);
    store.addNode('process', 320, 60);
    const [source, target] = store.document().nodes;
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-flowchart-node-id="${source.id}"]`,
    ) as HTMLElement;
    const targetNode = fixture.nativeElement.querySelector(
      `[data-flowchart-node-id="${target.id}"]`,
    ) as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 60, 150, 80));

    sourceNode.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 115,
        clientY: 61,
      }),
    );
    targetNode.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 320, clientY: 100 }),
    );

    expect(store.document().connectors).toHaveLength(1);
    expect(store.document().connectors[0]).toMatchObject({
      sourceId: source.id,
      targetId: target.id,
    });
    fixture.destroy();
  });

  it('cancels connector drops on the source or blank canvas', () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addNode('start-end', 40, 60);
    const source = store.document().nodes[0];
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const sourceNode = fixture.nativeElement.querySelector(
      `[data-flowchart-node-id="${source.id}"]`,
    ) as HTMLElement;
    vi.spyOn(sourceNode, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 60, 150, 80));
    const start = () =>
      sourceNode.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          button: 0,
          clientX: 115,
          clientY: 61,
        }),
      );

    start();
    sourceNode.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    expect(store.document().connectors).toHaveLength(0);
    start();
    (fixture.nativeElement.querySelector('.flow-canvas') as HTMLElement).dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 800, clientY: 500 }),
    );
    expect(store.document().connectors).toHaveLength(0);
    fixture.destroy();
  });

  it('moves a node body without creating a connector', () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addNode('process', 40, 60);
    const node = store.document().nodes[0];
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const nodeElement = fixture.nativeElement.querySelector(
      `[data-flowchart-node-id="${node.id}"]`,
    ) as HTMLElement;
    vi.spyOn(nodeElement, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 60, 150, 80));
    const canvas = fixture.nativeElement.querySelector('.flow-canvas') as HTMLElement;

    nodeElement.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, clientX: 60, clientY: 80 }),
    );
    canvas.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, clientX: 130, clientY: 150 }),
    );

    expect(store.document().nodes[0]).toMatchObject({ x: 110, y: 130 });
    expect(store.document().connectors).toHaveLength(0);
    fixture.destroy();
  });

  it('ignores palette drops outside the canvas', () => {
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    dropShape(document.body, 'process', 200, 120);
    expect(TestBed.inject(FlowchartStoreService).document().nodes).toHaveLength(0);
    fixture.destroy();
  });

  it('deletes a connector from its context menu', () => {
    const store = TestBed.inject(FlowchartStoreService);
    store.addNode('start-end', 40, 60);
    store.addNode('process', 320, 60);
    const [source, target] = store.document().nodes;
    store.addConnector(source.id, target.id);
    const connector = store.document().connectors[0];
    const fixture = TestBed.createComponent(FlowchartComponent);
    fixture.detectChanges();
    const line = fixture.nativeElement.querySelector(
      `[data-flowchart-connector-id="${connector.id}"]`,
    ) as SVGPathElement;
    line.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 200,
        clientY: 100,
      }),
    );
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector(
        '[data-menu-action="delete-connector"]',
      ) as HTMLButtonElement
    ).click();

    expect(store.document().connectors).toHaveLength(0);
    fixture.destroy();
  });
});
