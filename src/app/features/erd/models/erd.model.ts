export type ErdDataType =
  | 'integer'
  | 'decimal'
  | 'varchar'
  | 'text'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'JSON';

export type ErdCardinality = 'one-to-one' | 'one-to-many' | 'many-to-one' | 'many-to-many';

export const ERD_MULTIPLICITIES = ['0..1', '1..1', '0..*', '1..*'] as const;
export type ErdMultiplicity = (typeof ERD_MULTIPLICITIES)[number];

export function isErdMultiplicity(value: unknown): value is ErdMultiplicity {
  return ERD_MULTIPLICITIES.some((multiplicity) => multiplicity === value);
}

export function cardinalityFor(source: ErdMultiplicity, target: ErdMultiplicity): ErdCardinality {
  const sourceMany = source.endsWith('*');
  const targetMany = target.endsWith('*');
  if (sourceMany) return targetMany ? 'many-to-many' : 'many-to-one';
  return targetMany ? 'one-to-many' : 'one-to-one';
}

export function endpointMultiplicity(
  relationship: ErdRelationship,
  endpoint: 'source' | 'target'
): ErdMultiplicity {
  const explicit = endpoint === 'source' ? relationship.sourceMultiplicity : relationship.targetMultiplicity;
  if (explicit) return explicit;
  const many = endpoint === 'source'
    ? relationship.cardinality === 'many-to-one' || relationship.cardinality === 'many-to-many'
    : relationship.cardinality === 'one-to-many' || relationship.cardinality === 'many-to-many';
  return many ? '1..*' : '1..1';
}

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
  sourceMultiplicity?: ErdMultiplicity;
  targetMultiplicity?: ErdMultiplicity;
  sourceSide?: ErdRelationshipSide;
  targetSide?: ErdRelationshipSide;
}

export interface ErdDocument {
  format: 'erd-catalog-designer';
  version: 1;
  entities: ErdEntity[];
  relationships: ErdRelationship[];
}
