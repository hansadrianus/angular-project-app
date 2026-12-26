import { Injectable, computed, effect, signal } from '@angular/core';
import { AZURE_ICONS } from '../models/azure-icons';
import {
  DesignConnection,
  DesignIcon,
  DesignNode,
  NODE_HEIGHT,
  NODE_SIZE,
  NODE_WIDTH,
  SystemDesignDocument,
} from '../models/system-design.model';

const STORAGE_KEY = 'system-design-v1';
const MAX_ICON_BYTES = 512 * 1024;

function emptyDocument(): SystemDesignDocument {
  return { format: 'system-design', version: 1, nodes: [], connections: [], customIcons: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

@Injectable({ providedIn: 'root' })
export class SystemDesignStoreService {
  readonly document = signal<SystemDesignDocument>(this.loadInitial());
  readonly icons = computed<DesignIcon[]>(() => [...AZURE_ICONS, ...this.document().customIcons]);
  readonly iconMap = computed(() => new Map(this.icons().map((icon) => [icon.id, icon])));

  constructor() {
    effect(() => {
      const current = this.document();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      } catch {
        // Storage may be full or unavailable; the design stays in memory.
      }
    });
  }

  addNode(iconId: string, x: number, y: number): DesignNode | null {
    const icon = this.iconMap().get(iconId);
    if (!icon) {
      return null;
    }
    const node: DesignNode = {
      id: crypto.randomUUID(),
      iconId,
      label: icon.name,
      x: Math.max(0, Math.round(x)),
      y: Math.max(0, Math.round(y)),
    };
    this.document.update((doc) => ({ ...doc, nodes: [...doc.nodes, node] }));
    return node;
  }

  moveNode(id: string, x: number, y: number): void {
    this.document.update((doc) => ({
      ...doc,
      nodes: doc.nodes.map((node) =>
        node.id === id ? { ...node, x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) } : node,
      ),
    }));
  }

  updateNode(id: string, changes: Partial<Pick<DesignNode, 'label' | 'iconId'>>): void {
    this.document.update((doc) => ({
      ...doc,
      nodes: doc.nodes.map((node) => (node.id === id ? { ...node, ...changes } : node)),
    }));
  }

  duplicateNode(id: string): DesignNode | null {
    const source = this.document().nodes.find((node) => node.id === id);
    if (!source) {
      return null;
    }
    const copy: DesignNode = { ...source, id: crypto.randomUUID(), x: source.x + 30, y: source.y + 30 };
    this.document.update((doc) => ({ ...doc, nodes: [...doc.nodes, copy] }));
    return copy;
  }

  removeNode(id: string): void {
    this.document.update((doc) => ({
      ...doc,
      nodes: doc.nodes.filter((node) => node.id !== id),
      connections: doc.connections.filter((c) => c.sourceId !== id && c.targetId !== id),
    }));
  }

  addConnection(sourceId: string, targetId: string): DesignConnection | null {
    const doc = this.document();
    const exists = doc.connections.some((c) => c.sourceId === sourceId && c.targetId === targetId);
    const valid = doc.nodes.some((n) => n.id === sourceId) && doc.nodes.some((n) => n.id === targetId);
    if (sourceId === targetId || exists || !valid) {
      return null;
    }
    const connection: DesignConnection = { id: crypto.randomUUID(), sourceId, targetId, label: '' };
    this.document.update((current) => ({ ...current, connections: [...current.connections, connection] }));
    return connection;
  }

  updateConnection(id: string, label: string): void {
    this.document.update((doc) => ({
      ...doc,
      connections: doc.connections.map((c) => (c.id === id ? { ...c, label } : c)),
    }));
  }

  reverseConnection(id: string): void {
    this.document.update((doc) => ({
      ...doc,
      connections: doc.connections.map((c) =>
        c.id === id ? { ...c, sourceId: c.targetId, targetId: c.sourceId } : c,
      ),
    }));
  }

  removeConnection(id: string): void {
    this.document.update((doc) => ({ ...doc, connections: doc.connections.filter((c) => c.id !== id) }));
  }

  /** Adds image files as custom icons; returns names of files that were rejected. */
  async importIcons(files: File[]): Promise<string[]> {
    const rejected: string[] = [];
    const added: DesignIcon[] = [];
    for (const file of files) {
      if (!file.type.startsWith('image/') || file.size > MAX_ICON_BYTES) {
        rejected.push(file.name);
        continue;
      }
      try {
        const src = await this.readAsDataUrl(file);
        added.push({
          id: `custom-${crypto.randomUUID()}`,
          name: file.name.replace(/\.[^.]+$/, ''),
          category: 'Custom',
          src,
          custom: true,
        });
      } catch {
        rejected.push(file.name);
      }
    }
    if (added.length) {
      this.document.update((doc) => ({ ...doc, customIcons: [...doc.customIcons, ...added] }));
    }
    return rejected;
  }

  removeCustomIcon(iconId: string): void {
    this.document.update((doc) => ({
      ...doc,
      customIcons: doc.customIcons.filter((icon) => icon.id !== iconId),
      nodes: doc.nodes.filter((node) => node.iconId !== iconId),
      connections: doc.connections.filter((c) =>
        doc.nodes.some((n) => n.id === c.sourceId && n.iconId !== iconId) &&
        doc.nodes.some((n) => n.id === c.targetId && n.iconId !== iconId),
      ),
    }));
  }

  clear(): void {
    this.document.update((doc) => ({ ...emptyDocument(), customIcons: doc.customIcons }));
  }

  exportJson(): string {
    return JSON.stringify(this.document(), null, 2);
  }

  /** Replaces the design with imported JSON; returns an error message or null. */
  importJson(text: string): string | null {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return 'The file is not valid JSON.';
    }
    const doc = this.parseDocument(parsed);
    if (!doc) {
      return 'The file is not a valid system design document.';
    }
    this.document.set(doc);
    return null;
  }

  toSvg(): { svg: string; width: number; height: number } {
    const doc = this.document();
    const icons = this.iconMap();
    const nodes = new Map(doc.nodes.map((node) => [node.id, node]));
    const padding = 40;
    const maxX = Math.max(0, ...doc.nodes.map((n) => n.x + NODE_WIDTH));
    const maxY = Math.max(0, ...doc.nodes.map((n) => n.y + NODE_HEIGHT));
    const width = Math.max(320, maxX + padding);
    const height = Math.max(240, maxY + padding);
    const parts: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Segoe UI, Arial, sans-serif">`,
      `<defs><marker id="arrow" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto"><path d="M0 0 10 4 0 8z" fill="#334155"/></marker></defs>`,
      `<rect width="${width}" height="${height}" fill="#ffffff"/>`,
    ];
    for (const c of doc.connections) {
      const source = nodes.get(c.sourceId);
      const target = nodes.get(c.targetId);
      if (!source || !target) {
        continue;
      }
      const line = this.connectionLine(source, target);
      parts.push(
        `<line x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}" stroke="#334155" stroke-width="2" marker-end="url(#arrow)"/>`,
      );
      if (c.label) {
        parts.push(
          `<text x="${(line.x1 + line.x2) / 2}" y="${(line.y1 + line.y2) / 2 - 6}" font-size="12" text-anchor="middle" fill="#0f172a" stroke="#fff" stroke-width="4" paint-order="stroke">${escapeXml(c.label)}</text>`,
        );
      }
    }
    for (const node of doc.nodes) {
      const icon = icons.get(node.iconId);
      const cx = node.x + NODE_WIDTH / 2;
      if (icon) {
        parts.push(
          `<image href="${escapeXml(icon.src)}" x="${cx - NODE_SIZE / 2}" y="${node.y}" width="${NODE_SIZE}" height="${NODE_SIZE}"/>`,
        );
      }
      parts.push(
        `<text x="${cx}" y="${node.y + NODE_SIZE + 18}" font-size="13" text-anchor="middle" fill="#0f172a">${escapeXml(node.label)}</text>`,
      );
    }
    parts.push('</svg>');
    return { svg: parts.join(''), width, height };
  }

  /** Line between two node icons, trimmed to the icon borders. */
  connectionLine(source: DesignNode, target: DesignNode): { x1: number; y1: number; x2: number; y2: number } {
    const half = NODE_SIZE / 2 + 4;
    const sx = source.x + NODE_WIDTH / 2;
    const sy = source.y + NODE_SIZE / 2;
    const tx = target.x + NODE_WIDTH / 2;
    const ty = target.y + NODE_SIZE / 2;
    const dx = tx - sx;
    const dy = ty - sy;
    if (dx === 0 && dy === 0) {
      return { x1: sx, y1: sy, x2: tx, y2: ty };
    }
    const scale = half / Math.max(Math.abs(dx), Math.abs(dy));
    return {
      x1: Math.round(sx + dx * scale),
      y1: Math.round(sy + dy * scale),
      x2: Math.round(tx - dx * scale),
      y2: Math.round(ty - dy * scale),
    };
  }

  private parseDocument(value: unknown): SystemDesignDocument | null {
    if (!isRecord(value) || value['format'] !== 'system-design') {
      return null;
    }
    const rawIcons = Array.isArray(value['customIcons']) ? value['customIcons'] : [];
    const customIcons: DesignIcon[] = [];
    for (const raw of rawIcons) {
      if (
        isRecord(raw) &&
        typeof raw['id'] === 'string' &&
        typeof raw['name'] === 'string' &&
        typeof raw['src'] === 'string' &&
        raw['src'].startsWith('data:image/')
      ) {
        customIcons.push({ id: raw['id'], name: raw['name'], category: 'Custom', src: raw['src'], custom: true });
      }
    }
    const known = new Set([...AZURE_ICONS, ...customIcons].map((icon) => icon.id));
    const nodes: DesignNode[] = [];
    for (const raw of Array.isArray(value['nodes']) ? value['nodes'] : []) {
      if (
        isRecord(raw) &&
        typeof raw['id'] === 'string' &&
        typeof raw['iconId'] === 'string' &&
        known.has(raw['iconId']) &&
        typeof raw['label'] === 'string' &&
        typeof raw['x'] === 'number' &&
        typeof raw['y'] === 'number'
      ) {
        nodes.push({ id: raw['id'], iconId: raw['iconId'], label: raw['label'], x: raw['x'], y: raw['y'] });
      }
    }
    const ids = new Set(nodes.map((node) => node.id));
    const connections: DesignConnection[] = [];
    for (const raw of Array.isArray(value['connections']) ? value['connections'] : []) {
      if (
        isRecord(raw) &&
        typeof raw['id'] === 'string' &&
        typeof raw['sourceId'] === 'string' &&
        typeof raw['targetId'] === 'string' &&
        ids.has(raw['sourceId']) &&
        ids.has(raw['targetId'])
      ) {
        connections.push({
          id: raw['id'],
          sourceId: raw['sourceId'],
          targetId: raw['targetId'],
          label: typeof raw['label'] === 'string' ? raw['label'] : '',
        });
      }
    }
    return { format: 'system-design', version: 1, nodes, connections, customIcons };
  }

  private loadInitial(): SystemDesignDocument {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return this.parseDocument(JSON.parse(stored)) ?? emptyDocument();
      }
    } catch {
      // Fall through to an empty design.
    }
    return emptyDocument();
  }

  private readAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
}
