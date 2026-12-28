import { TestBed } from '@angular/core/testing';
import { ErdRelationship } from '../models/erd.model';
import { ErdStoreService } from './erd-store.service';

describe('ErdStoreService relationship endpoint sides', () => {
  let store: ErdStoreService;
  let relationship: ErdRelationship;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [ErdStoreService] });
    store = TestBed.inject(ErdStoreService);
    store.addEntity('Customer');
    store.addEntity('Order');
    const [source, target] = store.document().entities;
    store.addRelationship(
      source.id,
      source.fields[0].id,
      target.id,
      target.fields[0].id,
      'one-to-many'
    );
    relationship = store.document().relationships[0];
  });

  it('imports legacy relationships without endpoint sides', () => {
    const legacy = store.exportDocument();
    delete legacy.relationships[0].sourceSide;
    delete legacy.relationships[0].targetSide;

    expect(store.validateDocument(legacy).relationships[0]).not.toHaveProperty('sourceSide');
    expect(store.validateDocument(legacy).relationships[0]).not.toHaveProperty('targetSide');
  });

  it('imports and exports explicit endpoint sides', () => {
    const document = store.exportDocument();
    const relationshipWithSides = document.relationships[0];
    relationshipWithSides.sourceSide = 'top';
    relationshipWithSides.targetSide = 'bottom';

    store.importDocument(document);

    expect(store.exportDocument().relationships[0]).toMatchObject({
      sourceSide: 'top',
      targetSide: 'bottom'
    });
  });

  it('rejects invalid endpoint sides', () => {
    const document = store.exportDocument();
    const invalidRelationship = document.relationships[0] as unknown as Record<string, unknown>;
    invalidRelationship['sourceSide'] = 'diagonal';

    expect(() => store.validateDocument(document)).toThrow('Invalid relationship side.');
  });

  it('updates only the requested relationship endpoint side', () => {
    store.updateRelationshipSide(relationship.id, 'source', 'top');

    expect(store.document().relationships[0]).toMatchObject({
      sourceSide: 'top'
    });
    expect(store.document().relationships[0]).not.toHaveProperty('targetSide');
  });

  it('round-trips optional multiplicities and keeps cardinality in sync', () => {
    store.updateRelationshipMultiplicity(relationship.id, 'source', '0..*');
    store.updateRelationshipMultiplicity(relationship.id, 'target', '0..1');
    const exported = store.exportDocument();
    expect(exported.relationships[0]).toMatchObject({
      cardinality: 'many-to-one',
      sourceMultiplicity: '0..*',
      targetMultiplicity: '0..1'
    });
    store.importDocument(exported);
    expect(store.exportDocument().relationships[0]).toEqual(exported.relationships[0]);
  });

  it('rejects invalid multiplicities when importing', () => {
    const document = store.exportDocument();
    const invalid = document.relationships[0] as unknown as Record<string, unknown>;
    invalid['targetMultiplicity'] = '2..*';
    expect(() => store.validateDocument(document)).toThrow('Invalid relationship multiplicity.');
  });
});
