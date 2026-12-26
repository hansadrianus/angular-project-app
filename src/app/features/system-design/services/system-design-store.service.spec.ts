import { TestBed } from '@angular/core/testing';
import { SystemDesignStoreService } from './system-design-store.service';

describe('SystemDesignStoreService', () => {
  let store: SystemDesignStoreService;

  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
    store = TestBed.inject(SystemDesignStoreService);
    store.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('adds nodes, rejects duplicate/self connections, and cascades deletes', () => {
    const a = store.addNode('azure-vm', 10, 10)!;
    const b = store.addNode('azure-sql', 200, 10)!;
    expect(store.addConnection(a.id, a.id)).toBeNull();
    expect(store.addConnection(a.id, b.id)).not.toBeNull();
    expect(store.addConnection(a.id, b.id)).toBeNull();
    store.removeNode(a.id);
    expect(store.document().connections).toHaveLength(0);
  });

  it('round-trips JSON and rejects invalid documents', () => {
    const a = store.addNode('azure-vm', 10, 10)!;
    const json = store.exportJson();
    store.clear();
    expect(store.importJson(json)).toBeNull();
    expect(store.document().nodes[0].id).toBe(a.id);
    expect(store.importJson('nope')).toContain('not valid JSON');
    expect(store.importJson('{"format":"other"}')).toContain('not a valid');
  });

  it('preserves new Azure service icons through JSON and image export', () => {
    const ids = ['azure-blob-storage', 'azure-private-link', 'azure-openai', 'azure-synapse', 'azure-iot-hub'];
    const nodes = ids.map((id, index) => store.addNode(id, index * 140, 10));
    expect(nodes.every((node) => node !== null)).toBe(true);

    const json = store.exportJson();
    store.clear();
    expect(store.importJson(json)).toBeNull();
    expect(store.document().nodes.map((node) => node.iconId)).toEqual(ids);
    for (const id of ids) {
      expect(store.toSvg().svg).toContain(store.iconMap().get(id)!.src);
    }
  });

  it('imports custom icons and renders them in the SVG export', async () => {
    const file = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'mine.svg', { type: 'image/svg+xml' });
    const rejected = await store.importIcons([file, new File(['x'], 'a.txt', { type: 'text/plain' })]);
    expect(rejected).toEqual(['a.txt']);
    const icon = store.document().customIcons[0];
    store.addNode(icon.id, 0, 0);
    expect(store.toSvg().svg).toContain('data:image/svg+xml');
  });
});
