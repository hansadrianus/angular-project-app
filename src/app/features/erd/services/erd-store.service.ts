import { Injectable, effect, signal } from '@angular/core';
import {
  ErdCardinality,
  ErdDocument,
  ErdEntity,
  ErdField,
  ErdDataType,
  ErdRelationshipSide,
  ErdMultiplicity,
  cardinalityFor,
  endpointMultiplicity,
  isErdMultiplicity
} from '../models/erd.model';

const STORAGE_KEY = 'erd-catalog-designer-v1';
export const ERD_DATA_TYPES: ErdDataType[] = [
  'integer',
  'decimal',
  'varchar',
  'text',
  'boolean',
  'date',
  'datetime',
  'JSON'
];

@Injectable({ providedIn: 'root' })
export class ErdStoreService {
  readonly document = signal<ErdDocument>(this.loadInitial());
  readonly savedAt = signal('just now');

  constructor() {
    effect(() => {
      const value = this.document();
      try {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
        this.savedAt.set(
          new Intl.DateTimeFormat(undefined, {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          }).format(new Date())
        );
      } catch {
        // Storage may be unavailable in restricted browser contexts.
      }
    });
  }

  private id(prefix: string): string {
    const random =
      globalThis.crypto?.randomUUID?.() ??
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    return `${prefix}-${random}`;
  }

  addEntity(name = 'New entity'): void {
    const entity: ErdEntity = {
      id: this.id('entity'),
      name: name.trim() || 'New entity',
      fields: [
        {
          id: this.id('field'),
          name: 'id',
          dataType: 'integer',
          primaryKey: true,
          foreignKey: false,
          nullable: false,
          unique: true
        }
      ]
    };
    this.document.update((doc) => ({ ...doc, entities: [...doc.entities, entity] }));
  }

  updateEntity(entityId: string, name: string): void {
    this.document.update((doc) => ({
      ...doc,
      entities: doc.entities.map((entity) =>
        entity.id === entityId ? { ...entity, name: name.trim() || entity.name } : entity
      )
    }));
  }

  deleteEntity(entityId: string): void {
    this.document.update((doc) => ({
      ...doc,
      entities: doc.entities.filter((entity) => entity.id !== entityId),
      relationships: doc.relationships.filter(
        (relationship) =>
          relationship.sourceEntityId !== entityId &&
          relationship.targetEntityId !== entityId
      )
    }));
  }

  copyEntity(entityId: string): void {
    const source = this.document().entities.find((entity) => entity.id === entityId);
    if (!source) return;
    const fields = source.fields.map((field) => ({ ...field, id: this.id('field') }));
    const copy: ErdEntity = {
      id: this.id('entity'),
      name: `${source.name} copy`,
      fields
    };
    this.document.update((doc) => ({ ...doc, entities: [...doc.entities, copy] }));
  }

  moveEntity(entityId: string, direction: -1 | 1): void {
    this.document.update((doc) => {
      const entities = [...doc.entities];
      const index = entities.findIndex((entity) => entity.id === entityId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= entities.length) return doc;
      [entities[index], entities[target]] = [entities[target], entities[index]];
      return { ...doc, entities };
    });
  }

  placeEntity(entityId: string, x: number, y: number): void {
    this.document.update((doc) => ({
      ...doc,
      entities: doc.entities.map((entity) =>
        entity.id === entityId ? { ...entity, position: { x, y } } : entity
      )
    }));
  }

  unplaceEntity(entityId: string): void {
    this.document.update((doc) => ({
      ...doc,
      entities: doc.entities.map((entity) => {
        if (entity.id !== entityId) return entity;
        const { position: _position, ...rest } = entity;
        return rest;
      })
    }));
  }

  addField(entityId: string): void {
    const field: ErdField = {
      id: this.id('field'),
      name: 'new_field',
      dataType: 'varchar',
      primaryKey: false,
      foreignKey: false,
      nullable: true,
      unique: false
    };
    this.document.update((doc) => ({
      ...doc,
      entities: doc.entities.map((entity) =>
        entity.id === entityId
          ? { ...entity, fields: [...entity.fields, field] }
          : entity
      )
    }));
  }

  updateField(entityId: string, fieldId: string, patch: Partial<ErdField>): void {
    this.document.update((doc) => ({
      ...doc,
      entities: doc.entities.map((entity) =>
        entity.id === entityId
          ? {
              ...entity,
              fields: entity.fields.map((field) =>
                field.id === fieldId ? { ...field, ...patch } : field
              )
            }
          : entity
      )
    }));
  }

  deleteField(entityId: string, fieldId: string): void {
    this.document.update((doc) => ({
      ...doc,
      entities: doc.entities.map((entity) =>
        entity.id === entityId
          ? { ...entity, fields: entity.fields.filter((field) => field.id !== fieldId) }
          : entity
      ),
      relationships: doc.relationships.filter(
        (relationship) =>
          !(
            (relationship.sourceEntityId === entityId &&
              relationship.sourceFieldId === fieldId) ||
            (relationship.targetEntityId === entityId &&
              relationship.targetFieldId === fieldId)
          )
      )
    }));
  }

  copyField(entityId: string, fieldId: string): void {
    this.document.update((doc) => ({
      ...doc,
      entities: doc.entities.map((entity) => {
        if (entity.id !== entityId) return entity;
        const index = entity.fields.findIndex((field) => field.id === fieldId);
        if (index < 0) return entity;
        const fields = [...entity.fields];
        fields.splice(index + 1, 0, {
          ...fields[index],
          id: this.id('field'),
          name: `${fields[index].name}_copy`
        });
        return { ...entity, fields };
      })
    }));
  }

  moveField(entityId: string, fieldId: string, direction: -1 | 1): void {
    this.document.update((doc) => ({
      ...doc,
      entities: doc.entities.map((entity) => {
        if (entity.id !== entityId) return entity;
        const fields = [...entity.fields];
        const index = fields.findIndex((field) => field.id === fieldId);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= fields.length) return entity;
        [fields[index], fields[target]] = [fields[target], fields[index]];
        return { ...entity, fields };
      })
    }));
  }

  addRelationship(
    sourceEntityId: string,
    sourceFieldId: string,
    targetEntityId: string,
    targetFieldId: string,
    cardinality: ErdCardinality,
    sourceSide?: ErdRelationshipSide,
    sourceMultiplicity?: ErdMultiplicity,
    targetMultiplicity?: ErdMultiplicity
  ): void {
    this.document.update((doc) => ({
      ...doc,
      relationships: [
        ...doc.relationships,
        {
          id: this.id('relationship'),
          sourceEntityId,
          sourceFieldId,
          targetEntityId,
          targetFieldId,
          cardinality,
          ...(sourceMultiplicity === undefined ? {} : { sourceMultiplicity }),
          ...(targetMultiplicity === undefined ? {} : { targetMultiplicity }),
          ...(sourceSide === undefined ? {} : { sourceSide })
        }
      ]
    }));
  }

  deleteRelationship(relationshipId: string): void {
    this.document.update((doc) => ({
      ...doc,
      relationships: doc.relationships.filter(
        (relationship) => relationship.id !== relationshipId
      )
    }));
  }

  updateRelationshipSide(
    relationshipId: string,
    endpoint: 'source' | 'target',
    side: ErdRelationshipSide
  ): void {
    this.document.update((doc) => ({
      ...doc,
      relationships: doc.relationships.map((relationship) => {
        if (relationship.id !== relationshipId) return relationship;
        return endpoint === 'source'
          ? { ...relationship, sourceSide: side }
          : { ...relationship, targetSide: side };
      })
    }));
  }

  updateRelationshipMultiplicity(
    relationshipId: string,
    endpoint: 'source' | 'target',
    multiplicity: ErdMultiplicity
  ): void {
    this.document.update((doc) => ({
      ...doc,
      relationships: doc.relationships.map((relationship) => {
        if (relationship.id !== relationshipId) return relationship;
        const source = endpoint === 'source' ? multiplicity : endpointMultiplicity(relationship, 'source');
        const target = endpoint === 'target' ? multiplicity : endpointMultiplicity(relationship, 'target');
        return {
          ...relationship,
          sourceMultiplicity: source,
          targetMultiplicity: target,
          cardinality: cardinalityFor(source, target)
        };
      })
    }));
  }

  exportDocument(): ErdDocument {
    return structuredClone(this.document());
  }

  importDocument(value: unknown): void {
    const document = this.validateDocument(value);
    this.document.set(document);
  }

  validateDocument(value: unknown): ErdDocument {
    if (!value || typeof value !== 'object') throw new Error('JSON must contain an object.');
    const root = value as Record<string, unknown>;
    if (root['format'] !== 'erd-catalog-designer') {
      throw new Error('Unsupported format marker.');
    }
    if (root['version'] !== 1) throw new Error('Unsupported format version.');
    if (!Array.isArray(root['entities']) || !Array.isArray(root['relationships'])) {
      throw new Error('entities and relationships must be arrays.');
    }

    const entityIds = new Set<string>();
    const entityNames = new Set<string>();
    const fieldIds = new Set<string>();
    const entities: ErdEntity[] = [];

    for (const rawEntity of root['entities']) {
      if (!rawEntity || typeof rawEntity !== 'object') throw new Error('Invalid entity.');
      const entity = rawEntity as Record<string, unknown>;
      if (typeof entity['id'] !== 'string' || typeof entity['name'] !== 'string') {
        throw new Error('Entity ID and name are required.');
      }
      if (entityIds.has(entity['id']) || entityNames.has(entity['name'].trim().toLowerCase())) {
        throw new Error('Duplicate entity ID or name.');
      }
      if (!Array.isArray(entity['fields'])) throw new Error('Entity fields must be an array.');
      entityIds.add(entity['id']);
      entityNames.add(entity['name'].trim().toLowerCase());
      const fieldNames = new Set<string>();
      const fields: ErdField[] = [];

      for (const rawField of entity['fields']) {
        if (!rawField || typeof rawField !== 'object') throw new Error('Invalid field.');
        const field = rawField as Record<string, unknown>;
        if (
          typeof field['id'] !== 'string' ||
          typeof field['name'] !== 'string' ||
          !ERD_DATA_TYPES.includes(field['dataType'] as ErdDataType)
        ) {
          throw new Error('Field ID, name, and valid data type are required.');
        }
        const nameKey = field['name'].trim().toLowerCase();
        if (fieldIds.has(field['id']) || fieldNames.has(nameKey)) {
          throw new Error('Duplicate field ID or name.');
        }
        if (
          typeof field['primaryKey'] !== 'boolean' ||
          typeof field['foreignKey'] !== 'boolean' ||
          typeof field['nullable'] !== 'boolean' ||
          typeof field['unique'] !== 'boolean'
        ) {
          throw new Error('Field flags must be booleans.');
        }
        fieldIds.add(field['id']);
        fieldNames.add(nameKey);
        fields.push({
          id: field['id'],
          name: field['name'],
          dataType: field['dataType'] as ErdDataType,
          primaryKey: field['primaryKey'],
          foreignKey: field['foreignKey'],
          nullable: field['nullable'],
          unique: field['unique']
        });
      }

      let position: ErdEntity['position'];
      if (entity['position'] !== undefined) {
        if (!entity['position'] || typeof entity['position'] !== 'object') {
          throw new Error('Invalid entity position.');
        }
        const rawPosition = entity['position'] as Record<string, unknown>;
        if (
          typeof rawPosition['x'] !== 'number' ||
          !Number.isFinite(rawPosition['x']) ||
          typeof rawPosition['y'] !== 'number' ||
          !Number.isFinite(rawPosition['y'])
        ) {
          throw new Error('Invalid entity position.');
        }
        position = { x: rawPosition['x'], y: rawPosition['y'] };
      }
      entities.push({
        id: entity['id'],
        name: entity['name'],
        fields,
        ...(position ? { position } : {})
      });
    }

    const relationshipIds = new Set<string>();
    const relationships: ErdDocument['relationships'] = [];
    const isRelationshipSide = (value: unknown): value is ErdRelationshipSide =>
      value === 'left' || value === 'right' || value === 'top' || value === 'bottom';
    const validCardinalities: ErdCardinality[] = [
      'one-to-one',
      'one-to-many',
      'many-to-one',
      'many-to-many'
    ];

    for (const rawRelationship of root['relationships']) {
      if (!rawRelationship || typeof rawRelationship !== 'object') {
        throw new Error('Invalid relationship.');
      }
      const relationship = rawRelationship as Record<string, unknown>;
      if (
        typeof relationship['id'] !== 'string' ||
        typeof relationship['sourceEntityId'] !== 'string' ||
        typeof relationship['sourceFieldId'] !== 'string' ||
        typeof relationship['targetEntityId'] !== 'string' ||
        typeof relationship['targetFieldId'] !== 'string'
      ) {
        throw new Error('Relationship references are required.');
      }
      if (relationshipIds.has(relationship['id'])) {
        throw new Error('Duplicate relationship ID.');
      }
      if (
        !validCardinalities.includes(relationship['cardinality'] as ErdCardinality)
      ) {
        throw new Error('Invalid relationship cardinality.');
      }
      const sourceMultiplicity = relationship['sourceMultiplicity'];
      const targetMultiplicity = relationship['targetMultiplicity'];
      if (
        (sourceMultiplicity !== undefined && !isErdMultiplicity(sourceMultiplicity)) ||
        (targetMultiplicity !== undefined && !isErdMultiplicity(targetMultiplicity))
      ) {
        throw new Error('Invalid relationship multiplicity.');
      }
      const sourceSide = relationship['sourceSide'];
      const targetSide = relationship['targetSide'];
      if (
        (sourceSide !== undefined && !isRelationshipSide(sourceSide)) ||
        (targetSide !== undefined && !isRelationshipSide(targetSide))
      ) {
        throw new Error('Invalid relationship side.');
      }
      const sourceEntity = entities.find(
        (entity) => entity.id === relationship['sourceEntityId']
      );
      const targetEntity = entities.find(
        (entity) => entity.id === relationship['targetEntityId']
      );
      if (
        !sourceEntity ||
        !targetEntity ||
        !sourceEntity.fields.some((field) => field.id === relationship['sourceFieldId']) ||
        !targetEntity.fields.some((field) => field.id === relationship['targetFieldId'])
      ) {
        throw new Error('Relationship contains missing references.');
      }
      relationshipIds.add(relationship['id']);
      relationships.push({
        id: relationship['id'],
        sourceEntityId: relationship['sourceEntityId'],
        sourceFieldId: relationship['sourceFieldId'],
        targetEntityId: relationship['targetEntityId'],
        targetFieldId: relationship['targetFieldId'],
        cardinality: relationship['cardinality'] as ErdCardinality,
        ...(sourceMultiplicity === undefined ? {} : { sourceMultiplicity }),
        ...(targetMultiplicity === undefined ? {} : { targetMultiplicity }),
        ...(sourceSide === undefined ? {} : { sourceSide }),
        ...(targetSide === undefined ? {} : { targetSide })
      });
    }

    return {
      format: 'erd-catalog-designer',
      version: 1,
      entities,
      relationships
    };
  }

  private loadInitial(): ErdDocument {
    const fallback: ErdDocument = {
      format: 'erd-catalog-designer',
      version: 1,
      entities: [],
      relationships: []
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? this.validateDocument(JSON.parse(raw)) : fallback;
    } catch {
      return fallback;
    }
  }
}
