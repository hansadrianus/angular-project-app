# ERD Relationship Side Routing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow users to independently drag ERD relationship endpoints to any entity side, with dynamic routing and cardinality markers that follow the line.

**Architecture:** Add optional `sourceSide` and `targetSide` metadata to relationships, retaining automatic side selection when those values are absent. The store validates and persists manual side choices; the ERD component computes endpoint geometry from current entity positions, renders dynamic paths, and exposes pointer and keyboard controls for changing sides.

**Tech Stack:** Angular 22 standalone component, TypeScript, signals, SVG, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-erd-relationship-side-routing-design.md`

## Global Constraints

- Use the existing Angular component, SVG canvas, store, signals, and pointer event patterns; no new dependencies.
- Add optional source and target side values to relationships in the existing version-1 document.
- Existing version-1 JSON without these optional values remains valid and uses automatic side selection.
- Preserve visible focus states and provide a non-drag keyboard method to set an endpoint side.
- Keep the ERD component stylesheet below the existing 4 kB warning budget.

## Review Focus

- Legacy version-1 relationship JSON with no side metadata must still import and use automatic routing; test in Task 1.
- Invalid imported side values must fail validation rather than silently default; test in Task 1.
- Dragging one endpoint must not change the other endpoint's chosen or automatic side; test in Task 2.
- Moving either entity after selecting an endpoint side must keep the endpoint on that side and update its coordinates; test in Task 2.
- Keyboard side selection must work without pointer input and expose the current endpoint and side accessibly; test in Task 2.

---

### Task 1: Persist optional relationship endpoint sides

**Files:**
- Modify: `src/app/features/erd/models/erd.model.ts`
- Modify: `src/app/features/erd/services/erd-store.service.ts`
- Create: `src/app/features/erd/services/erd-store.service.spec.ts`

**Interfaces:**
- Produces: `ErdRelationshipSide = 'left' | 'right' | 'top' | 'bottom'`; optional `sourceSide?: ErdRelationshipSide` and `targetSide?: ErdRelationshipSide`; `updateRelationshipSide(relationshipId: string, endpoint: 'source' | 'target', side: ErdRelationshipSide): void`.
- The update method changes only the requested endpoint side and preserves all other relationship/document values.

- [ ] **Step 1: Write failing tests** named `imports legacy relationships without endpoint sides`, `imports and exports explicit endpoint sides`, `rejects invalid endpoint sides`, and `updates only the requested relationship endpoint side`. Assert absent side values remain absent, explicit values survive round-trip, invalid values throw, and updating one side preserves the opposite side.
- [ ] **Step 2: Run the store tests** with `npm test -- --watch=false --include=src/app/features/erd/services/erd-store.service.spec.ts`; confirm the new model/store behavior is not implemented.
- [ ] **Step 3: Add the side type and optional model fields**, then validate side values when present in `validateDocument` and preserve them in its normalized relationship output.
- [ ] **Step 4: Implement `updateRelationshipSide`** as an immutable document update that changes only the selected relationship endpoint.
- [ ] **Step 5: Run the store tests** with `npm test -- --watch=false --include=src/app/features/erd/services/erd-store.service.spec.ts`; confirm the new persistence and compatibility tests pass.
- [ ] **Step 6: Commit** only the model, store, and store spec.

### Task 2: Route and drag relationship endpoints on all sides

**Files:**
- Modify: `src/app/features/erd/erd.component.ts`
- Modify: `src/app/features/erd/erd.component.html`
- Modify: `src/app/features/erd/erd.component.css`
- Modify: `src/app/features/erd/erd.component.spec.ts`

**Interfaces:**
- Consumes: Task 1's `ErdRelationshipSide` and `ErdStoreService.updateRelationshipSide`.
- Produces: `relationshipSide(entity: ErdEntity, other: ErdEntity, explicitSide?: ErdRelationshipSide): ErdRelationshipSide`, `relationshipEndpoint(entity: ErdEntity, side: ErdRelationshipSide): { x: number; y: number }`, and endpoint drag handlers `startEndpointDrag`, `updateEndpointDrag`, and `finishEndpointDrag`.
- Automatic side choice uses the dominant axis between entity centers: left/right when horizontal separation is at least vertical separation, otherwise top/bottom. For ties, choose horizontal; when centers coincide, source uses right and target uses left. A manually selected side overrides automatic choice for that endpoint.
- Endpoint points are at the center of the selected edge. Cubic connector control points extend outward from each endpoint along that side's normal. Existing SVG `orient="auto"` markers follow the resulting endpoint tangent.

- [ ] **Step 1: Write failing component tests** named `automatically routes relationships on horizontal and vertical sides`, `uses persisted sides for both endpoints`, `keeps cardinality markers attached to the routed endpoints`, `updates endpoint coordinates when an entity moves`, `drags only the selected endpoint to each entity side`, `leaves the saved side unchanged when a drag is canceled or released outside the entity`, and `changes the focused endpoint side with arrow keys`. Assert route endpoints are the corresponding edge midpoints, one endpoint drag leaves the opposite side unchanged, canceled/invalid drops do not mutate saved sides, entity movement updates geometry without changing a manually chosen side, and arrow keys map to left/right/top/bottom.
- [ ] **Step 2: Run the component tests** with `npm test -- --watch=false --include=src/app/features/erd/erd.component.spec.ts`; confirm the new geometry and endpoint interactions fail.
- [ ] **Step 3: Implement automatic/manual endpoint geometry** in `erd.component.ts`. Resolve entity dimensions from the existing 220px node width and rendered field count; compute the automatic side from entity centers unless that endpoint has a stored side.
- [ ] **Step 4: Replace fixed horizontal paths** with a cubic path whose endpoint locations and outward control vectors use the resolved sides. Keep source/target marker identities unchanged and let SVG marker orientation follow the path tangent.
- [ ] **Step 5: Add selected-relationship endpoint controls** in the template. Pointer dragging moves one endpoint preview around its attached entity, highlights the nearest side, and on pointer release calls `updateRelationshipSide` for only that endpoint.
- [ ] **Step 6: Add keyboard side controls** to endpoint handles: ArrowLeft, ArrowRight, ArrowUp, and ArrowDown set left, right, top, and bottom respectively; expose endpoint identity and current side through accessible labels, and retain visible focus styling.
- [ ] **Step 7: Run the full tests and build** with `npm test -- --watch=false` and `npm run build`; expected: all tests pass, build succeeds, and there is no ERD component style-budget warning.
- [ ] **Step 8: Commit** only the component, template, stylesheet, and component spec.

### Task 3: Final verification

**Files:**
- Verify: `src/app/features/erd/erd.component.spec.ts`
- Verify: `src/app/features/erd/services/erd-store.service.spec.ts`

- [ ] **Step 1: Run all tests** with `npm test -- --watch=false`; expected result is all test files pass.
- [ ] **Step 2: Run the production build** with `npm run build`; expected result is a successful build without ERD component style-budget warnings.
