# Flowchart Designer: Shape Catalog, Swimlanes, and File Interchange

## Intent

Expand the existing flowchart workspace so users can create conventional flowcharts with a broad set of standard symbols, organize work in horizontal or vertical swimlanes, and exchange diagrams as files. Browser-local autosave remains the default. The user asked for a draw.io-like flowchart tool, explicitly including swimlanes and JSON/image export and import.

## Goals

- Provide Terminator, Process, Decision, Data/Input-Output, Predefined Process, Document, Multiple Documents, Stored Data, Database, Manual Input, Manual Operation, Preparation, Display, Delay, On-page Connector, Off-page Connector, Merge, Or, Collate, Sort, and Extract symbols.
- Provide movable horizontal and vertical swimlane groups. Each group starts with three named lanes; users can rename lanes and add lanes.
- Let users drag shapes from a palette onto the canvas and move nodes by dragging.
- Let users create nodes and swimlanes from a right-click canvas menu and edit or delete diagram items from their context menus.
- Let users drag from one node to another to create a directed connector with an arrowhead.
- Persist the current diagram in browser local storage.
- Export the complete diagram as versioned JSON and PNG; import validated JSON files, confirming before replacing a non-empty diagram.
- Preserve existing version-1 flowcharts by migrating their four existing node types to the new document format.

## Non-goals

- Full draw.io parity, BPMN/UML notation, multiple pages, collaboration, freehand drawing, advanced connector routing, or arbitrary swimlane resizing.
- Importing image files or exporting to formats other than JSON and PNG.

## Approaches

- **Extend the existing dedicated flowchart model and canvas (chosen):** Add typed symbols, swimlane groups, validated JSON interchange, and PNG rendering to the current editor. This preserves current interactions, existing flowchart data, and ERD separation.
- **Add a diagramming framework:** This could offer a large catalog and advanced editing, but adds a dependency and requires replacing or adapting the existing editor and its tests.
- **Extend the ERD model:** This couples distinct diagram types and risks changing ERD behavior and stored ERD data.

## Design

Keep the current standalone, lazy-loaded editor, but group a broader, typed flowchart palette by symbol family. Render node outlines and their distinguishing details as SVG geometry so symbol types remain visually distinct without a new dependency. Nodes remain draggable, editable, and connectable by dragging from an edge. Swimlanes are movable containers behind nodes and connectors; a horizontal group contains rows and a vertical group contains columns. A new group starts with three lanes. Horizontal lanes are 900px wide and 120px high; vertical lanes are 200px wide and 500px high. Adding a lane appends a lane of the same size, extending the group in its lane direction. Lane labels can be edited. Nodes dropped in a lane or dragged into one become associated with it; moving the group moves its associated nodes. Nodes may also be placed outside lanes. Deleting a group removes its lane visuals and clears node associations without deleting or moving nodes or connectors. Canvas context menus create shapes or swimlanes; item menus edit or delete them.

Use document version 2 for nodes, connectors, and swimlane groups, while accepting version-1 documents and migrating the old `start-end` symbol to `terminator`. Nodes refer to a lane by ID, and validation rejects dangling lane or connector references. Keep the existing flowchart-specific `localStorage` key so autosave continues without disturbing ERD storage. JSON export downloads the complete current document; import parses and validates it before asking to replace the current diagram. Surface parse/validation failures in the editor and leave the existing document unchanged. PNG export captures the full diagram surface, expanded to include content outside its initial dimensions, through the existing `CaptureService`. Preserve existing connector semantics: any two distinct nodes may be connected, and parallel connectors are allowed.

Keep controls keyboard reachable and labels accessible. Export/import controls belong in the editor header, with status text for import/export outcomes. Do not add a dependency or alter ERD behavior.

## Constraints

- Use Angular 22 standalone components, signals, and native `@if`/`@for` template control flow.
- Add no dependencies.
- Keep flowchart storage separate from ERD storage.
- Retain existing v1 local data through migration and preserve stable types/IDs for import/export.
- Keep export and import entirely local; no server or third-party service.
