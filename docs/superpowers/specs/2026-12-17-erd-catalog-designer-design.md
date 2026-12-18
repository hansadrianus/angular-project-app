# ERD Catalog Designer

## Intent

Add a landing page where users choose between the existing Gantt Timeline and a new ERD Designer. The ERD page lets users create a database diagram locally without requiring a server.

## Goals

- Provide a landing page with clear Gantt Timeline and ERD Designer destinations; retain the existing Gantt experience.
- Organize Gantt and ERD code into separate feature folders, with shared navigation outside either feature.
- Provide an ERD workspace with an entity catalog beside a diagram canvas.
- Let users create entities (tables), add them to the diagram by drag-and-drop, and arrange diagram nodes by dragging.
- Let users create and edit fields and connect entities with relationships.
- Provide right-click context actions to add, copy, delete, and reorder entities and fields.
- Autosave the ERD locally and support portable JSON export/import.

## Proposed user experience

```text
Landing page
[ Gantt Timeline ]                  [ ERD Designer ]

ERD Designer
Entity catalog          Diagram
+ Add entity             ┌───────────────┐
  Product                │ Product       │
  Category       ──────> │ PK id: int    │
                         │ name: varchar │
                         └───────────────┘
                         Import JSON  Export JSON
```

New diagrams start empty. New entities are created in the catalog and dragged onto the canvas. Each entity has at most one canvas placement; removing it from the canvas returns it to the catalog, while deleting it from the catalog also removes its relationships. A placed entity can be repositioned on the canvas. The entity catalog remains the source list; an entity represents one table in the diagram, not a product inventory record.

## Data and behavior

- An entity has a stable ID, name, ordered fields, and an optional diagram position when placed.
- Each field has a stable ID, name, data type, primary-key, foreign-key, nullable, and unique flags.
- Initial data types: integer, decimal, varchar, text, boolean, date, datetime, and JSON.
- Relationships connect specific fields on two entities and record cardinality: one-to-one, one-to-many, or many-to-many. Users create/edit relationships using entity connection handles or a relationship action.
- Entity context menu: add field, copy entity, move up/down in the catalog, delete.
- Field context menu: add field, copy field, move up/down, delete.
- Copying an entity creates new IDs for the entity and its fields, copies field properties, starts unplaced, and does not copy relationships.
- Canvas entity nodes are draggable. Right-clicking an entity on the canvas offers entity/field actions and unplace/delete actions.
- Reordering catalog entries or fields is available from the context menu; dragging canvas nodes changes diagram position.
- Deleting a catalog entity also removes relationships that reference it, after confirmation. Unplacing a canvas node keeps the entity and its relationships in the catalog.
- One active ERD diagram is autosaved in browser local storage. Gantt persistence remains separate.
- JSON export includes a format/version marker, entities, fields, relationships, and layout positions.
- JSON import validates the complete document before replacing the current ERD and asks for confirmation. Reject malformed documents, duplicate IDs, invalid field types, missing references, invalid cardinalities, and duplicate entity or per-entity field names. Missing positions receive defaults. Invalid imports leave saved data untouched.

## Application organization

- Keep the landing page and shared navigation outside the feature folders.
- Place Gantt-specific UI, state, and routing code in a dedicated `gantt` feature folder; place ERD-specific UI, state, and routing code in a dedicated `erd` feature folder.
- Route the landing page to either feature and lazy-load each feature route.
- Use the repository's existing application source root and file naming conventions for these folders; update imports and tests affected by moving Gantt files.

## Approaches

- **Feature-separated catalog and canvas (chosen):** keep Gantt and ERD in separate feature folders, with shared landing/navigation, and manage ERD entities in a catalog beside a diagram canvas. This keeps both tools distinct while supporting the requested catalog metaphor.
- **Incremental ERD-only separation:** leave Gantt files in their current structure and create a feature folder only for ERD. This reduces file moves but does not meet the requested full feature separation.
- **Canvas-only editing:** create and manage all entities directly on the diagram. This is simpler but lacks the requested catalog experience.

## Constraints and non-goals

- Use the existing Angular/TypeScript application and its established routing and styling patterns; use lazy-loaded feature routes and adapt exact integration points to the current code.
- Use local browser storage and downloadable/uploadable JSON only; no backend, accounts, or cloud synchronization.
- No SQL/schema generation, collaborative editing, or product inventory management in this first version.
- Keep keyboard-accessible alternatives for drag operations and context actions.

## Decisions left to implementation

- Follow the repository's existing state-management and test conventions.
- Use a custom accessible context menu rather than the browser's native menu.
- Keep entity catalog ordering and canvas positions separate so moving a node does not unexpectedly reorder the catalog.
