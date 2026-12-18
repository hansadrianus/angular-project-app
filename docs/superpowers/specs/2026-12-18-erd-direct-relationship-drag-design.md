# ERD Direct Relationship Drag

## Intent

Let users adjust relationship endpoints by interacting with the relationship line itself instead of needing visible endpoint buttons.

## Chosen approach

Dragging near either endpoint starts a drag for that endpoint only. Clicking the middle of the line selects the relationship without changing an endpoint. Dragging the selected end around its attached entity previews the nearest side; releasing over that entity persists the side. A click without meaningful movement only selects the line. Releasing outside the entity or canceling leaves the saved side unchanged.

The line remains keyboard-focusable and selectable. Endpoint controls remain available to keyboard and screen-reader users, appearing visually when focused, but are not required for pointer interaction.

## Alternatives considered

- **Drag near an endpoint (chosen):** the grabbed end is unambiguous; a middle-line click only selects. Requires endpoint hit areas wider than the visible stroke.
- **Drag anywhere and move the nearest endpoint:** larger drag target, but ambiguous around the line midpoint.
- **Keep endpoint buttons as the primary controls:** clear endpoint identity, but does not provide the requested direct line interaction.

## Constraints and non-goals

- Preserve automatic routing until an endpoint is actually dragged.
- Preserve independently persisted source and target sides, pointer cancellation, outside-drop behavior, and keyboard accessibility.
- Use the existing Angular signals, SVG canvas, and pointer handling; add no dependencies.
- Do not add whole-connector routing handles or arbitrary freeform waypoints.
