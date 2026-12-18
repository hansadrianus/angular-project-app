# ERD Draw.io-Style Relationships

## Intent

Make the ERD canvas feel like a diagram editor: users create relationships by dragging from one entity to another, then select the fields and cardinality. The relationship is represented visually with standard ERD endpoint markers.

## Goals

- Add visible entity connection handles and support dragging a connection to another entity.
- After a valid drop, let users choose the source field, target field, and one-to-one, one-to-many, or many-to-many cardinality.
- Render relationships as clear routed SVG connectors with crow's-foot cardinality markers.
- Preserve the existing relationship model, autosave, JSON import/export, and ability to delete relationships.
- Keep keyboard-accessible relationship creation through the existing relationship action/editor.

## Non-goals

- Rebuild the canvas engine or add zoom, pan, grouping, or SQL generation.
- Change the persisted relationship schema.
- Allow freehand/cardinality marker dragging on an existing connector.

## Approaches

- **Drag entity connector to entity, then choose details (chosen):** familiar diagram-editor flow; field and cardinality selection happens after endpoints are clear.
- **Choose a relationship type first, then drag:** adds a setup step before users know the target entities.
- **Drag symbols onto an existing line:** does not fit the current canvas, which creates connections from selected entity fields and has no independent relationship palette.

## Proposed interaction

- Entity nodes show connection handles on hover/focus.
- Dragging a handle displays a temporary connector. Dropping on another node opens a relationship editor prefilled with both entities.
- The editor requires valid fields on both entities and a cardinality before saving. Canceling leaves the diagram unchanged.
- Saved connectors are routed between entity edges, with endpoint markers communicating one-to-one, one-to-many, or many-to-many.
- Existing entity context-menu relationship action and the toolbar action remain keyboard-friendly alternatives and use the same editor.
- Right-clicking a connector offers deletion; clicking a connector selects it for a visible focus/selection style.

## Constraints and implementation calls

- Use the existing Angular component, SVG canvas, relationship model, and signals; no new dependencies.
- Keep the existing persisted format and importer compatible.
- Connectors target entities, while the follow-up editor selects the exact source/target fields required by the existing model.
- The implementation may choose practical handle placement and connector routing, consistent with the draw.io-inspired grid and node style.

## Validation

- Verify drag-to-valid-target opens a prefilled editor and saving persists the chosen fields/cardinality.
- Verify canceling and dropping on an invalid target do not add relationships.
- Verify endpoint markers reflect each cardinality and existing JSON round-trips continue to work.
- Verify connector deletion and keyboard-accessible creation.
