export type FlowchartNodeType =
  | 'terminator'
  | 'start-end'
  | 'process'
  | 'decision'
  | 'input-output'
  | 'predefined-process'
  | 'document'
  | 'multiple-documents'
  | 'stored-data'
  | 'database'
  | 'manual-input'
  | 'manual-operation'
  | 'preparation'
  | 'display'
  | 'delay'
  | 'on-page-connector'
  | 'off-page-connector'
  | 'merge'
  | 'or'
  | 'collate'
  | 'sort'
  | 'extract';

export type FlowchartSwimlaneOrientation = 'horizontal' | 'vertical';

export interface FlowchartNode {
  id: string;
  type: FlowchartNodeType;
  label: string;
  x: number;
  y: number;
  laneId: string | null;
}

export interface FlowchartConnector {
  id: string;
  sourceId: string;
  targetId: string;
}

export interface FlowchartLane {
  id: string;
  label: string;
}

export interface FlowchartSwimlane {
  id: string;
  orientation: FlowchartSwimlaneOrientation;
  x: number;
  y: number;
  width: number;
  height: number;
  lanes: FlowchartLane[];
}

export interface FlowchartDocument {
  format: 'flowchart-designer';
  version: 2;
  nodes: FlowchartNode[];
  connectors: FlowchartConnector[];
  swimlanes: FlowchartSwimlane[];
}
