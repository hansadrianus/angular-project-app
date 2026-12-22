import { TestBed } from '@angular/core/testing';
import { FlowchartDocument } from '../models/flowchart.model';
import { FlowchartStoreService } from './flowchart-store.service';

describe('FlowchartStoreService', () => {
  let store: FlowchartStoreService;
  let storedValues: Map<string, string>;

  beforeEach(() => {
    storedValues = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storedValues.get(key) ?? null,
      setItem: (key: string, value: string) => storedValues.set(key, value),
      removeItem: (key: string) => storedValues.delete(key),
    });
    TestBed.configureTestingModule({ providers: [FlowchartStoreService] });
    store = TestBed.inject(FlowchartStoreService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates nodes with a type-specific default label and position', () => {
    store.addNode('decision', 120, 80);

    expect(store.document().nodes[0]).toMatchObject({
      type: 'decision',
      label: 'Decision',
      x: 120,
      y: 80,
    });
  });

  it('moves a node and updates its label', () => {
    store.addNode('process', 12, 24);
    const nodeId = store.document().nodes[0].id;

    store.moveNode(nodeId, 90, 110);
    store.updateNodeLabel(nodeId, 'Review request');

    expect(store.document().nodes[0]).toMatchObject({
      x: 90,
      y: 110,
      label: 'Review request',
    });
  });

  it('creates a directed connector between existing nodes', () => {
    store.addNode('start-end', 12, 24);
    store.addNode('process', 200, 24);
    const [source, target] = store.document().nodes;

    store.addConnector(source.id, target.id);

    expect(store.document().connectors).toHaveLength(1);
    expect(store.document().connectors[0]).toMatchObject({
      sourceId: source.id,
      targetId: target.id,
    });
  });

  it('removes connectors attached to a deleted node', () => {
    store.addNode('start-end', 12, 24);
    store.addNode('process', 200, 24);
    store.addNode('start-end', 400, 24);
    const [source, target, unrelated] = store.document().nodes;
    store.addConnector(source.id, target.id);
    store.addConnector(unrelated.id, target.id);

    store.deleteNode(target.id);

    expect(store.document().nodes.map((node) => node.id)).toEqual([source.id, unrelated.id]);
    expect(store.document().connectors).toHaveLength(0);
  });

  it('persists flowchart data under a separate local storage key', () => {
    store.addNode('input-output', 30, 45);
    TestBed.flushEffects();

    const saved = JSON.parse(
      storedValues.get('flowchart-designer-v1') ?? 'null',
    ) as FlowchartDocument | null;

    expect(saved?.nodes[0]).toMatchObject({
      type: 'input-output',
      label: 'Input/Output',
    });
    expect(storedValues.has('erd-catalog-designer-v1')).toBe(false);
  });

  it('rejects unknown node types and connectors with missing endpoints', () => {
    const invalidDocument = {
      format: 'flowchart-designer',
      version: 1,
      nodes: [{ id: 'node-1', type: 'unknown', label: 'Invalid', x: 0, y: 0 }],
      connectors: [{ id: 'connector-1', sourceId: 'node-1', targetId: 'missing' }],
    };

    expect(() => store.validateDocument(invalidDocument)).toThrow('Invalid flowchart node type.');

    const invalidConnectorDocument = {
      format: 'flowchart-designer',
      version: 1,
      nodes: [{ id: 'node-1', type: 'process', label: 'Process', x: 0, y: 0 }],
      connectors: [{ id: 'connector-1', sourceId: 'node-1', targetId: 'missing' }],
    };
    expect(() => store.validateDocument(invalidConnectorDocument)).toThrow(
      'Invalid flowchart connector endpoint.',
    );
  });

  it('migrates version-one flowcharts and legacy terminators', () => {
    const legacy = {
      format: 'flowchart-designer',
      version: 1,
      nodes: [{ id: 'legacy-start', type: 'start-end', label: 'Start', x: 10, y: 20 }],
      connectors: [],
    };

    expect(() => store.validateDocument(legacy)).not.toThrow();
    const migrated = store.validateDocument(legacy);

    expect(migrated).toMatchObject({
      version: 2,
      nodes: [{ id: 'legacy-start', type: 'terminator', label: 'Start', x: 10, y: 20, laneId: null }],
      swimlanes: [],
    });
  });

  it('rejects nodes that refer to an unknown swimlane', () => {
    expect(() =>
      store.validateDocument({
        format: 'flowchart-designer',
        version: 2,
        nodes: [
          {
            id: 'node-1',
            type: 'process',
            label: 'Process',
            x: 10,
            y: 20,
            laneId: 'missing-lane',
          },
        ],
        connectors: [],
        swimlanes: [],
      }),
    ).toThrow('Invalid flowchart lane reference.');
  });

  it('creates three horizontal lanes and assigns nodes by their center point', () => {
    store.addSwimlane('horizontal', 100, 100);
    const [swimlane] = store.document().swimlanes;

    store.addNode('process', 130, 120);
    store.addNode('decision', 1200, 900);

    expect(swimlane).toMatchObject({
      orientation: 'horizontal',
      x: 100,
      y: 100,
      width: 900,
      height: 360,
      lanes: [{ label: 'Lane 1' }, { label: 'Lane 2' }, { label: 'Lane 3' }],
    });
    expect(store.document().nodes.map((node) => node.laneId)).toEqual([
      swimlane.lanes[0].id,
      null,
    ]);
  });

  it('appends a lane without changing existing lane assignments', () => {
    store.addSwimlane('horizontal', 100, 100);
    const swimlane = store.document().swimlanes[0];
    store.addNode('process', 130, 120);
    const originalLaneId = store.document().nodes[0].laneId;

    store.addLane(swimlane.id);

    expect(store.document().swimlanes[0].lanes).toHaveLength(4);
    expect(store.document().swimlanes[0].height).toBe(480);
    expect(store.document().nodes[0].laneId).toBe(originalLaneId);

    store.moveNode(store.document().nodes[0].id, 130, 240);
    expect(store.document().nodes[0].laneId).toBe(swimlane.lanes[1].id);
  });

  it('moves assigned nodes with their swimlane and preserves nodes and connectors when deleting it', () => {
    store.addSwimlane('vertical', 100, 100);
    const swimlane = store.document().swimlanes[0];
    store.addNode('terminator', 120, 120);
    store.addNode('process', 1200, 900);
    const [assigned, unassigned] = store.document().nodes;
    store.addConnector(assigned.id, unassigned.id);

    store.moveSwimlane(swimlane.id, 200, 250);
    expect(store.document().nodes[0]).toMatchObject({
      x: 220,
      y: 270,
      laneId: swimlane.lanes[0].id,
    });
    expect(store.document().nodes[1]).toMatchObject({ x: 1200, y: 900, laneId: null });

    store.deleteSwimlane(swimlane.id);
    expect(store.document().swimlanes).toHaveLength(0);
    expect(store.document().nodes).toMatchObject([
      { id: assigned.id, x: 220, y: 270, laneId: null },
      { id: unassigned.id, x: 1200, y: 900, laneId: null },
    ]);
    expect(store.document().connectors).toHaveLength(1);
  });
});
