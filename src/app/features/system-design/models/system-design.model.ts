export interface DesignIcon {
  id: string;
  name: string;
  category: string;
  src: string;
  custom: boolean;
}

export interface DesignNode {
  id: string;
  iconId: string;
  label: string;
  x: number;
  y: number;
}

export interface DesignConnection {
  id: string;
  sourceId: string;
  targetId: string;
  label: string;
}

export interface SystemDesignDocument {
  format: 'system-design';
  version: 1;
  nodes: DesignNode[];
  connections: DesignConnection[];
  customIcons: DesignIcon[];
}

export const NODE_SIZE = 64;
export const NODE_WIDTH = 120;
export const NODE_HEIGHT = 100;
