# ERD Entity-to-Entity Relationship Drag

## Intent

Let users start creating a relationship directly from an entity box and drop it onto a target entity, without relying on the small connection button.

## Chosen approach

Add a 12px-wide hit zone along the middle of each of the entity box's four edges. Dragging from an edge previews a relationship from that edge midpoint; dropping on a different entity opens the existing relationship editor with source and target preselected. The new relationship retains the source side where the drag began, while the target side remains automatically routed. Dragging the entity body continues to move the box. The existing connection button remains as an alternative entry point.

## Alternatives considered

- **Four edge hit zones (chosen):** direct drag from any side, with the body still available for moving the entity.
- **Drag from anywhere on the entity:** larger target, but conflicts with the existing body-drag-to-move behavior.
- **Keep only the connection button:** preserves current behavior but does not enable the requested drag from the entity box.

## Behavior and constraints

- Ignore drops on the source entity, blank canvas, or outside the canvas; clear the preview without creating a relationship.
- Preserve existing field/cardinality selection in the relationship editor.
- If the user changes the source entity in the editor after a drag, clear the dragged source side and retain automatic routing.
- Keep keyboard creation available through the existing relationship action; the edge hit zones are pointer targets, not additional tab stops.
- Use existing Angular pointer handlers, signals, SVG preview, and store; add no dependencies.
