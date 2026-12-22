# ERD Entity-to-Entity Relationship Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users start relationship creation by dragging from an entity edge to another entity.

**Architecture:** Detect primary-pointer presses within a 12px band on exactly one entity edge and begin the existing connection preview from that edge midpoint. Dropping on another entity opens the existing editor; persist the dragged source side with the new relationship. Keep entity-body movement and the existing connection handle as alternatives.

**Tech Stack:** Angular 22 standalone component, TypeScript, signals, SVG, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-erd-entity-to-entity-relationship-design.md`

## Global Constraints

- Add a 12px-wide hit zone along the middle of each of the entity box's four edges.
- Dragging from an edge previews a relationship from that edge midpoint; dropping on a different entity opens the existing relationship editor with source and target preselected.
- The new relationship retains the source side where the drag began, while the target side remains automatically routed.
- Dragging the entity body continues to move the box.
- The existing connection button remains as an alternative entry point.
- Keep keyboard creation available through the existing relationship action; the edge hit zones are pointer targets, not additional tab stops.
- Do not stage or commit because the repository Git integrity remains damaged and the user authorized code/tests only.

## Review Focus

- Presses at corners are near two edge bands and must not accidentally start a connection; test with `does not start an edge connection from an ambiguous corner`.
- A non-primary pointer press must not create a connection draft; test with `ignores non-primary pointer presses on entity edges`.
- Releasing on the source, blank canvas, or outside the canvas must clear the draft without creating a relationship; test with `cancels edge connections dropped on the source or outside entities`.
- Changing the source entity in the editor must discard the original drag's source side; test with `clears the dragged source side when the source entity changes`.
- A drag from the entity body must still reposition the box without starting a connection; test with `continues moving an entity when dragging its body`.

---

### Task 1: Create relationships by dragging from entity edges

**Files:**
- Modify: `src/app/features/erd/erd.component.ts`
- Modify: `src/app/features/erd/erd.component.html`
- Modify: `src/app/features/erd/erd.component.spec.ts`
- Modify: `src/app/features/erd/services/erd-store.service.ts`
- Verify: `src/app/features/erd/services/erd-store.service.spec.ts`

**Interfaces:**
- Consumes: `ErdRelationshipSide`, existing `startConnection`, `finishConnection`, `openRelationshipEditor`, and `ErdStoreService.addRelationship`.
- Produces:
  - `startConnectionFromNode(entity: ErdEntity, event: PointerEvent): void`, starting only for primary-button presses within 12px of exactly one edge.
  - `startConnection(entityId: string, event: PointerEvent, sourceSide?: ErdRelationshipSide): void`.
  - `ConnectionDraft.sourceSide?: ErdRelationshipSide`.
  - `openRelationshipEditor(sourceEntityId?: string, targetEntityId?: string, sourceSide?: ErdRelationshipSide): void`.
  - `ErdStoreService.addRelationship(sourceEntityId: string, sourceFieldId: string, targetEntityId: string, targetFieldId: string, cardinality: ErdCardinality, sourceSide?: ErdRelationshipSide): void`.

- [x] **Step 1: Write failing component tests** named `starts a relationship draft from each entity edge without moving the entity`, `drops a source-edge connection onto another entity and saves its source side`, `clears the dragged source side when the source entity changes`, `does not start an edge connection from an ambiguous corner`, `ignores non-primary pointer presses on entity edges`, `cancels edge connections dropped on the source or outside entities`, and `continues moving an entity when dragging its body`. Assert all four edge midpoints select their corresponding sides; source and target are preselected after drop; saving preserves the dragged source side and leaves targetSide undefined; changing the source clears that side; ambiguous, non-primary, canceled, and outside drops create no relationship; and a body drag only changes entity position.
- [x] **Step 2: Run the component tests** with `npm test -- --watch=false --isolate --include=src/app/features/erd/erd.component.spec.ts`; confirm the new edge-drag interactions fail before implementation.
- [x] **Step 3: Implement edge detection and source-side previews** in `erd.component.ts`. Use a 12px edge-distance threshold; if two edges are equally near within that threshold, do not start a connection. Ignore non-primary presses. Use `relationshipEndpoint(entity, sourceSide)` as the preview origin when a side is provided, and preserve the existing handle-origin behavior otherwise.
- [x] **Step 4: Connect edge drafts to the existing editor** in `erd.component.ts`. Pass `ConnectionDraft.sourceSide` into `openRelationshipEditor`; clear it if the source entity changes; pass it to `store.addRelationship` when saving.
- [x] **Step 5: Persist the optional source side** in `erd-store.service.ts` without adding the property when no side was provided. Keep existing five-argument callers unchanged.
- [x] **Step 6: Attach the entity edge interaction** in `erd.component.html`. Route pointer-down on each canvas node to `startConnectionFromNode`; keep the existing mousedown node-move behavior and connection button. Update the canvas hint and entity accessible label to explain edge dragging.
- [x] **Step 7: Run focused ERD tests** with `npm test -- --watch=false --isolate --include=src/app/features/erd/erd.component.spec.ts --include=src/app/features/erd/services/erd-store.service.spec.ts`; expected: edge creation, source-side persistence, body movement, cancellation, and existing relationship behaviors pass.
- [x] **Step 8: Run the full suite and production build** with `npm test -- --watch=false --isolate` and `npm run build`; expected: all tests pass, build succeeds, and there is no ERD component style-budget warning.
