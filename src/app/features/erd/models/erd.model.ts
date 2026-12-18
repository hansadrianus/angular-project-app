export type ErdDataType =
  | 'integer'
  | 'decimal'
  | 'varchar'
  | 'text'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'JSON';

export type ErdCardinality = 'one-to-one' | 'one-to-many' | 'many-to-many';

export type ErdRelationshipSide = 'left' | 'right' | 'top' | 'bottom';

export interface ErdPosition {
  x: number;
  y: number;
}

export interface ErdField {
  id: string;
  name: string;
  dataType: ErdDataType;
  primaryKey: boolean;
  foreignKey: boolean;
  nullable: boolean;
  unique: boolean;
}

export interface ErdEntity {
  id: string;
  name: string;
  fields: ErdField[];
  position?: ErdPosition;
}

export interface ErdRelationship {
  id: string;
  sourceEntityId: string;
  sourceFieldId: string;
  targetEntityId: string;
  targetFieldId: string;
  cardinality: ErdCardinality;
  sourceSide?: ErdRelationshipSide;
  targetSide?: ErdRelationshipSide;
}

export interface ErdDocument {
  format: 'erd-catalog-designer';
  version: 1;
  entities: ErdEntity[];
  relationships: ErdRelationship[];
}
