# ERD Relationship Side Routing

## Intent

Let users place each end of an ERD relationship on any side of its entity, so lines can route naturally around the diagram instead of only connecting horizontal edges.

## Goals

- Allow the source and target endpoints to be dragged independently and snapped to the left, right, top, or bottom side of their respective entities.
- Recalculate connector geometry as entities move or endpoint sides change.
- Keep cardinality markers at their endpoint and orient them along the connector.
- Retain automatic side selection for relationships that have not been manually adjusted.
- Persist manual endpoint sides while continuing to import existing version-1 JSON relationships without side data.

## Non-goals

- Dragging the whole connector as a route handle.
- Freehand connector control points, arbitrary attachment positions, or multi-segment route editing.
- Changing relationship fields, cardinality semantics, or the document format version.

## Approaches

- **Independent draggable endpoints (chosen):** drag either end to one of the four sides; each side is saved independently and the connector reroutes. This directly matches the user's chosen A mockup and gives precise control.
- **Whole-connector route handle:** drag the connector midpoint to choose a route corridor, leaving endpoint sides automatic. This is less direct when only one end needs changing.
- **Automatic routing only:** choose sides from entity geometry without drag adjustment. This cannot satisfy the requested direct manipulation.

## Interaction

- Selecting or hovering a relationship reveals an endpoint handle at each attached entity.
- Dragging an endpoint around its entity highlights the nearest eligible side. On release, that end snaps to the side and the line updates; the other end stays unchanged.
- Releasing outside the attached entity or canceling the pointer gesture leaves the saved endpoint side unchanged.
- New and legacy relationships without explicit side choices use automatic side selection based on entity positions. Their routes update when entities move.
- Once manually placed, an endpoint retains its chosen side when either entity moves; its anchor position and connector geometry still update with the entity.
- Cardinality markers remain semantically attached to source and target, rotating with the path direction.
- Endpoint handles are keyboard accessible; ArrowLeft, ArrowRight, ArrowUp, and ArrowDown set the focused endpoint to left, right, top, and bottom respectively.

## Persistence and compatibility

- Add optional source and target side values to relationships in the existing version-1 document.
- Existing version-1 JSON without these optional values remains valid and uses automatic side selection.
- Validate provided side values during import and preserve them in export and local storage.

## Implementation calls

- Use the existing Angular component, SVG canvas, store, signals, and pointer event patterns; no new dependencies.
- Anchor endpoints at the midpoint of the chosen entity edge; route with cubic paths selected from the two endpoint sides and relative entity positions.
- Keep automatic routing data implicit (no stored `auto` value); store a side only after a user manually adjusts that endpoint.
- Preserve visible focus states and provide a non-drag keyboard method to set an endpoint side.
- Keep the ERD component stylesheet below the existing 4 kB warning budget.

## Validation

- Test route geometry for all four sides, automatic routing, and updates after moving entities.
- Test pointer dragging snaps the requested endpoint to each side without changing the opposite endpoint.
- Test releasing outside the entity or canceling a drag leaves the saved side unchanged.
- Test keyboard side selection, marker orientation, and persisted side import/export.
- Test old version-1 relationships without endpoint sides remain valid and auto-routed.
