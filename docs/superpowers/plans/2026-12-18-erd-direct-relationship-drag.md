# ERD Direct Relationship Drag Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users drag relationship endpoints directly from the line near each endpoint, without relying on visible endpoint buttons.

**Architecture:** Keep the visible SVG connector clickable and add a wider transparent SVG stroke as its pointer hit area. A pointer-down within 28 canvas pixels of one endpoint starts that endpoint's drag; a midpoint click only selects the connector. Keep endpoint buttons as keyboard/screen-reader controls, visually revealed on keyboard focus.

**Tech Stack:** Angular 22 standalone component, TypeScript, signals, SVG, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-erd-direct-relationship-drag-design.md`

## Global Constraints

- Preserve automatic side selection until an endpoint is actually dragged.
- Preserve independently persisted source and target sides, pointer cancellation, outside-drop behavior, and keyboard accessibility.
- Use the existing Angular signals, SVG canvas, and pointer handling; add no dependencies.
- Do not add whole-connector routing handles or arbitrary freeform waypoints.
- Do not stage or commit; the existing Git-corruption ruling remains in effect.

## Review Focus

- A midpoint press on a connector must select it without moving either endpoint; test in Task 1.
- When both endpoints are equally near the pointer, no endpoint should move ambiguously; test in Task 1.
- Starting near the target end must not update the source side; test in Task 1.
- Releasing outside the attached entity or canceling must preserve the saved side; retain and run existing Task 1 regression coverage.
- Keyboard users must still be able to focus endpoint controls and change sides without pointer input; test in Task 1.

---

### Task 1: Drag endpoints directly from relationship lines

**Files:**
- Modify: `src/app/features/erd/erd.component.ts`
- Modify: `src/app/features/erd/erd.component.html`
- Modify: `src/app/features/erd/erd.component.css`
- Modify: `src/app/features/erd/erd.component.spec.ts`

**Interfaces:**
- Consumes: `relationshipEndpointFor(relationship, endpoint)`, `startEndpointDrag`, `updateEndpointDrag`, `finishEndpointDrag`, and `ErdStoreService.updateRelationshipSide`.
- Produces: `startRelationshipEndpointDrag(relationshipId: string, event: PointerEvent): void`, which selects the nearer endpoint only when the pointer is within 28 canvas pixels of exactly one endpoint; equal distances or a farther pointer only select the relationship.
- The transparent hit stroke must be at least 24px wide and remain visually absent. Endpoint buttons remain keyboard/screen-reader controls, with visible styling only on keyboard focus.

- [ ] **Step 1: Write failing component tests** named `starts a drag from the source line endpoint without visible pointer controls`, `starts a drag from the target line endpoint without changing the source`, `selects a connector without changing endpoint sides when pressed away from its ends`, and `does not start an endpoint drag when both endpoints are equally near`. Assert direct pointer input on the line moves only the nearest endpoint to the selected entity side, a middle click only selects, and an ambiguous tie changes neither saved side.
- [ ] **Step 2: Run the component tests** with `npm test -- --watch=false --isolate --include=src/app/features/erd/erd.component.spec.ts`; confirm the new direct-line interaction tests fail before implementation.
- [ ] **Step 3: Add a transparent, wide SVG hit stroke** in `erd.component.html` and `erd.component.css`, routing its pointer-down to `startRelationshipEndpointDrag`; keep the visible path clickable and keyboard-focusable.
- [ ] **Step 4: Implement nearest-endpoint selection** in `erd.component.ts`, using canvas coordinates and the 28px threshold. Delegate an unambiguous endpoint gesture to the existing drag lifecycle; leave midpoint and tie presses as selection-only.
- [ ] **Step 5: Keep endpoint buttons accessible without requiring pointer use** by disabling their pointer hit-testing and visual appearance until keyboard focus, while retaining labels and arrow-key side changes.
- [ ] **Step 6: Run the component tests** with `npm test -- --watch=false --isolate --include=src/app/features/erd/erd.component.spec.ts`; confirm direct endpoint drags, selection-only clicks, keyboard controls, cancellation, and outside-drop tests pass.
- [ ] **Step 7: Run the full suite and production build** with `npm test -- --watch=false --isolate` and `npm run build`; expected: all tests pass, build succeeds, and there is no ERD component style-budget warning.
