import { Injectable, effect, signal } from '@angular/core';
import {
  FlowchartDocument,
  FlowchartLane,
  FlowchartNode,
  FlowchartNodeType,
  FlowchartSwimlane,
  FlowchartSwimlaneOrientation,
} from '../models/flowchart.model';

const STORAGE_KEY = 'flowchart-designer-v1';
const HORIZONTAL_LANE_WIDTH = 900;
const HORIZONTAL_LANE_HEIGHT = 120;
const VERTICAL_LANE_WIDTH = 200;
const VERTICAL_LANE_HEIGHT = 500;

const DEFAULT_LABELS: Record<FlowchartNodeType, string> = {
  terminator: 'Terminator',
  'start-end': 'Start/End',
  process: 'Process',
  decision: 'Decision',
  'input-output': 'Input/Output',
  'predefined-process': 'Predefined Process',
  document: 'Document',
  'multiple-documents': 'Multiple Documents',
  'stored-data': 'Stored Data',
  database: 'Database',
  'manual-input': 'Manual Input',
  'manual-operation': 'Manual Operation',
  preparation: 'Preparation',
  display: 'Display',
  delay: 'Delay',
  'on-page-connector': 'On-page Connector',
  'off-page-connector': 'Off-page Connector',
  merge: 'Merge',
  or: 'Or',
  collate: 'Collate',
  sort: 'Sort',
  extract: 'Extract',
};

const LEGACY_NODE_TYPES: FlowchartNodeType[] = ['start-end'];
const NODE_TYPES = Object.keys(DEFAULT_LABELS).filter(
  (type): type is FlowchartNodeType => !LEGACY_NODE_TYPES.includes(type as FlowchartNodeType),
);

@Injectable({ providedIn: 'root' })
export class FlowchartStoreService {
  readonly document = signal<FlowchartDocument>(this.loadInitial());

  constructor() {
    effect(() => {
      const value = this.document();
      if (typeof localStorage === 'undefined') return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      } catch (error) {
        console.error('Unable to save flowchart data.', error);
      }
    });
  }

  addNode(type: FlowchartNodeType, x: number, y: number): void {
    const nodeType = this.canonicalNodeType(type);
    this.document.update((document) => ({
      ...document,
      nodes: [
        ...document.nodes,
        {
          id: this.id('node'),
          type: nodeType,
          label: DEFAULT_LABELS[nodeType],
          x,
          y,
          laneId: this.findLaneId(x + 75, y + 40, document.swimlanes),
        },
      ],
    }));
  }

  moveNode(nodeId: string, x: number, y: number): void {
    this.document.update((document) => ({
      ...document,
      nodes: document.nodes.map((node) =>
        node.id === nodeId
          ? {
              ...node,
              x,
              y,
              laneId: this.findLaneId(x + 75, y + 40, document.swimlanes),
            }
          : node,
      ),
    }));
  }

  updateNodeLabel(nodeId: string, label: string): void {
    this.document.update((document) => ({
      ...document,
      nodes: document.nodes.map((node) =>
        node.id === nodeId
          ? { ...node, label: label.trim() || DEFAULT_LABELS[node.type] }
          : node,
      ),
    }));
  }

  deleteNode(nodeId: string): void {
    this.document.update((document) => ({
      ...document,
      nodes: document.nodes.filter((node) => node.id !== nodeId),
      connectors: document.connectors.filter(
        (connector) => connector.sourceId !== nodeId && connector.targetId !== nodeId,
      ),
    }));
  }

  addConnector(sourceId: string, targetId: string): void {
    const nodes = this.document().nodes;
    if (
      sourceId === targetId ||
      !nodes.some((node) => node.id === sourceId) ||
      !nodes.some((node) => node.id === targetId)
    ) {
      return;
    }

    this.document.update((document) => ({
      ...document,
      connectors: [...document.connectors, { id: this.id('connector'), sourceId, targetId }],
    }));
  }

  deleteConnector(connectorId: string): void {
    this.document.update((document) => ({
      ...document,
      connectors: document.connectors.filter((connector) => connector.id !== connectorId),
    }));
  }

  addSwimlane(orientation: FlowchartSwimlaneOrientation, x: number, y: number): void {
    const vertical = orientation === 'vertical';
    const lanes = [1, 2, 3].map((number): FlowchartLane => ({
      id: this.id('lane'),
      label: `Lane ${number}`,
    }));
    const swimlane: FlowchartSwimlane = {
      id: this.id('swimlane'),
      orientation,
      x,
      y,
      width: vertical ? VERTICAL_LANE_WIDTH * lanes.length : HORIZONTAL_LANE_WIDTH,
      height: vertical ? VERTICAL_LANE_HEIGHT : HORIZONTAL_LANE_HEIGHT * lanes.length,
      lanes,
    };
    this.document.update((document) => ({
      ...document,
      swimlanes: [...document.swimlanes, swimlane],
    }));
  }

  moveSwimlane(swimlaneId: string, x: number, y: number): void {
    this.document.update((document) => {
      const swimlane = document.swimlanes.find((candidate) => candidate.id === swimlaneId);
      if (!swimlane) return document;
      const offsetX = x - swimlane.x;
      const offsetY = y - swimlane.y;
      const laneIds = new Set(swimlane.lanes.map((lane) => lane.id));

      return {
        ...document,
        swimlanes: document.swimlanes.map((candidate) =>
          candidate.id === swimlaneId ? { ...candidate, x, y } : candidate,
        ),
        nodes: document.nodes.map((node) =>
          node.laneId && laneIds.has(node.laneId)
            ? { ...node, x: node.x + offsetX, y: node.y + offsetY }
            : node,
        ),
      };
    });
  }

  addLane(swimlaneId: string): void {
    this.document.update((document) => ({
      ...document,
      swimlanes: document.swimlanes.map((swimlane) => {
        if (swimlane.id !== swimlaneId) return swimlane;
        const lane: FlowchartLane = {
          id: this.id('lane'),
          label: `Lane ${swimlane.lanes.length + 1}`,
        };
        const vertical = swimlane.orientation === 'vertical';
        return {
          ...swimlane,
          width: swimlane.width + (vertical ? VERTICAL_LANE_WIDTH : 0),
          height: swimlane.height + (vertical ? 0 : HORIZONTAL_LANE_HEIGHT),
          lanes: [...swimlane.lanes, lane],
        };
      }),
    }));
  }

  updateLaneLabel(laneId: string, label: string): void {
    this.document.update((document) => ({
      ...document,
      swimlanes: document.swimlanes.map((swimlane) => ({
        ...swimlane,
        lanes: swimlane.lanes.map((lane) =>
          lane.id === laneId ? { ...lane, label: label.trim() || 'Lane' } : lane,
        ),
      })),
    }));
  }

  deleteSwimlane(swimlaneId: string): void {
    this.document.update((document) => {
      const swimlane = document.swimlanes.find((candidate) => candidate.id === swimlaneId);
      if (!swimlane) return document;
      const laneIds = new Set(swimlane.lanes.map((lane) => lane.id));

      return {
        ...document,
        swimlanes: document.swimlanes.filter((candidate) => candidate.id !== swimlaneId),
        nodes: document.nodes.map((node) =>
          node.laneId && laneIds.has(node.laneId) ? { ...node, laneId: null } : node,
        ),
      };
    });
  }

  importDocument(value: unknown): void {
    this.document.set(this.validateDocument(value));
  }

  exportDocument(): FlowchartDocument {
    return this.validateDocument(this.document());
  }

  validateDocument(value: unknown): FlowchartDocument {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Invalid flowchart document.');
    }

    const document = value as Record<string, unknown>;
    const version = document['version'];
    if (
      document['format'] !== 'flowchart-designer' ||
      (version !== 1 && version !== 2) ||
      !Array.isArray(document['nodes']) ||
      !Array.isArray(document['connectors']) ||
      (version === 2 && !Array.isArray(document['swimlanes']))
    ) {
      throw new Error('Invalid flowchart document.');
    }

    const swimlanes = version === 1 ? [] : this.validateSwimlanes(document['swimlanes']);
    const laneIds = new Set(swimlanes.flatMap((swimlane) => swimlane.lanes.map((lane) => lane.id)));
    const nodes = document['nodes'].map((value): FlowchartNode => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('Invalid flowchart node.');
      }
      const node = value as Record<string, unknown>;
      if (typeof node['type'] !== 'string' || !this.isSupportedNodeType(node['type'], version)) {
        throw new Error('Invalid flowchart node type.');
      }
      if (
        typeof node['id'] !== 'string' ||
        !node['id'] ||
        typeof node['label'] !== 'string' ||
        typeof node['x'] !== 'number' ||
        !Number.isFinite(node['x']) ||
        typeof node['y'] !== 'number' ||
        !Number.isFinite(node['y'])
      ) {
        throw new Error('Invalid flowchart node.');
      }
      const laneId = version === 1 ? null : node['laneId'];
      if (laneId !== null && (typeof laneId !== 'string' || !laneIds.has(laneId))) {
        throw new Error('Invalid flowchart lane reference.');
      }
      return {
        id: node['id'],
        type: this.canonicalNodeType(node['type'] as FlowchartNodeType),
        label: node['label'],
        x: node['x'],
        y: node['y'],
        laneId,
      };
    });
    const nodeIds = new Set(nodes.map((node) => node.id));
    if (nodeIds.size !== nodes.length) throw new Error('Duplicate flowchart node ID.');
    const connectorIds = new Set<string>();
    const connectors = document['connectors'].map((value) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('Invalid flowchart connector.');
      }
      const connector = value as Record<string, unknown>;
      if (
        typeof connector['id'] !== 'string' ||
        !connector['id'] ||
        connectorIds.has(connector['id']) ||
        typeof connector['sourceId'] !== 'string' ||
        typeof connector['targetId'] !== 'string' ||
        connector['sourceId'] === connector['targetId'] ||
        !nodeIds.has(connector['sourceId']) ||
        !nodeIds.has(connector['targetId'])
      ) {
        throw new Error('Invalid flowchart connector endpoint.');
      }
      connectorIds.add(connector['id']);
      return {
        id: connector['id'],
        sourceId: connector['sourceId'],
        targetId: connector['targetId'],
      };
    });

    return {
      format: 'flowchart-designer',
      version: 2,
      nodes,
      connectors,
      swimlanes,
    };
  }

  private validateSwimlanes(value: unknown): FlowchartSwimlane[] {
    if (!Array.isArray(value)) throw new Error('Invalid flowchart swimlanes.');
    const groupIds = new Set<string>();
    const laneIds = new Set<string>();
    return value.map((value): FlowchartSwimlane => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('Invalid flowchart swimlane.');
      }
      const swimlane = value as Record<string, unknown>;
      if (
        typeof swimlane['id'] !== 'string' ||
        !swimlane['id'] ||
        groupIds.has(swimlane['id']) ||
        (swimlane['orientation'] !== 'horizontal' && swimlane['orientation'] !== 'vertical') ||
        typeof swimlane['x'] !== 'number' ||
        !Number.isFinite(swimlane['x']) ||
        typeof swimlane['y'] !== 'number' ||
        !Number.isFinite(swimlane['y']) ||
        typeof swimlane['width'] !== 'number' ||
        typeof swimlane['height'] !== 'number' ||
        !Array.isArray(swimlane['lanes']) ||
        swimlane['lanes'].length === 0
      ) {
        throw new Error('Invalid flowchart swimlane.');
      }
      groupIds.add(swimlane['id']);
      const lanes = swimlane['lanes'].map((value): FlowchartLane => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          throw new Error('Invalid flowchart lane.');
        }
        const lane = value as Record<string, unknown>;
        if (
          typeof lane['id'] !== 'string' ||
          !lane['id'] ||
          laneIds.has(lane['id']) ||
          groupIds.has(lane['id']) ||
          typeof lane['label'] !== 'string'
        ) {
          throw new Error('Invalid flowchart lane.');
        }
        laneIds.add(lane['id']);
        return { id: lane['id'], label: lane['label'] };
      });
      const vertical = swimlane['orientation'] === 'vertical';
      const width = vertical ? VERTICAL_LANE_WIDTH * lanes.length : HORIZONTAL_LANE_WIDTH;
      const height = vertical ? VERTICAL_LANE_HEIGHT : HORIZONTAL_LANE_HEIGHT * lanes.length;
      if (swimlane['width'] !== width || swimlane['height'] !== height) {
        throw new Error('Invalid flowchart swimlane dimensions.');
      }
      return {
        id: swimlane['id'],
        orientation: swimlane['orientation'],
        x: swimlane['x'],
        y: swimlane['y'],
        width,
        height,
        lanes,
      };
    });
  }

  private isSupportedNodeType(value: string, version: unknown): value is FlowchartNodeType {
    return NODE_TYPES.includes(value as FlowchartNodeType) || (version === 1 && value === 'start-end');
  }

  private canonicalNodeType(type: FlowchartNodeType): FlowchartNodeType {
    return type === 'start-end' ? 'terminator' : type;
  }

  private findLaneId(
    x: number,
    y: number,
    swimlanes: FlowchartSwimlane[],
  ): string | null {
    for (const swimlane of [...swimlanes].reverse()) {
      if (
        x < swimlane.x ||
        y < swimlane.y ||
        x >= swimlane.x + swimlane.width ||
        y >= swimlane.y + swimlane.height
      ) {
        continue;
      }
      const index =
        swimlane.orientation === 'horizontal'
          ? Math.floor((y - swimlane.y) / HORIZONTAL_LANE_HEIGHT)
          : Math.floor((x - swimlane.x) / VERTICAL_LANE_WIDTH);
      return swimlane.lanes[index]?.id ?? null;
    }
    return null;
  }

  private loadInitial(): FlowchartDocument {
    const emptyDocument: FlowchartDocument = {
      format: 'flowchart-designer',
      version: 2,
      nodes: [],
      connectors: [],
      swimlanes: [],
    };
    if (typeof localStorage === 'undefined') return emptyDocument;

    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? this.validateDocument(JSON.parse(raw)) : emptyDocument;
  }

  private id(prefix: string): string {
    const random =
      globalThis.crypto?.randomUUID?.() ??
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    return `${prefix}-${random}`;
  }
}
