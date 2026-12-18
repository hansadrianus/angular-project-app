# ERD Draw.io-Style Relationships Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add draw.io-style entity connectors that create field-specific ERD relationships by dragging, then display cardinality with crow's-foot endpoint markers.

**Architecture:** Keep relationship state and diagram rendering in the existing ERD component and `ErdStoreService` model. Add connection handles and a temporary SVG preview to the canvas; after a valid entity drop, reuse the relationship editor with source/target entities preselected. Render persistent connections as selected/deletable SVG elements with markers derived from the existing cardinality enum.

**Tech Stack:** Angular 22 standalone component, TypeScript, signals, SVG, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-erd-drawio-relationships-design.md`

## Global Constraints

- Use the existing Angular component, SVG canvas, relationship model, and signals; no new dependencies.
- Keep the existing persisted format and importer compatible.
- Connectors target entities, while the follow-up editor selects the exact source/target fields required by the existing model.
- The implementation may choose practical handle placement and connector routing, consistent with the draw.io-inspired grid and node style.

## Review Focus

- Dropping a connector on blank canvas or its own source must not create a relationship; test invalid targets leave relationship state unchanged.
- Canceling the field/cardinality editor must leave relationship state unchanged; test cancel after a valid drop.
- Existing or newly imported unplaced entities must be positioned before connection rendering; test legacy unplaced entities render as connectable canvas nodes.
- Cardinality markers must follow the persisted cardinality after edits/import; test each cardinality's endpoint marker mapping.
- Keyboard creation must remain available without dragging; test the existing relationship action opens the editor and can create a relationship.

---

### Task 1: Drag entities to start a relationship

**Files:**
- Modify: `src/app/features/erd/erd.component.ts`
- Modify: `src/app/features/erd/erd.component.html`
- Modify: `src/app/features/erd/erd.component.css`
- Test: `src/app/features/erd/erd.component.spec.ts`

**Interfaces:**
- Consumes: `ErdEntity.position`, `ErdStoreService.document`, `ErdStoreService.addRelationship`.
- Produces: `startConnection(entityId: string, event: PointerEvent): void`, `updateConnectionPreview(event: PointerEvent): void`, and `finishConnection(targetEntityId: string | null): void`.

- [ ] **Step 1: Write failing tests** named `starts a relationship draft from an entity handle`, `does not open relationship editor when dropped on blank canvas`, and `allows keyboard relationship creation without dragging`. Assert the drag draft tracks the source entity, blank-canvas drop leaves persisted relationships unchanged, and the toolbar action still opens the editor.
- [ ] **Step 2: Run the focused tests** with `npm test -- --watch=false`; confirm the new drag interaction tests fail before implementation.
- [ ] **Step 3: Add entity connection handles** with pointer event bindings and a temporary SVG path that follows the pointer in canvas coordinates, accounting for canvas scroll.
- [ ] **Step 4: Implement the three connection methods** in `erd.component.ts`. Start only from a source node; finish only on a different entity node; clear draft state after any completed or canceled gesture.
- [ ] **Step 5: Run the focused tests** with `npm test -- --watch=false`; confirm connection draft, invalid-drop, and keyboard-alternative tests pass.

### Task 2: Edit the new relationship and render cardinality

**Files:**
- Modify: `src/app/features/erd/erd.component.ts`
- Modify: `src/app/features/erd/erd.component.html`
- Modify: `src/app/features/erd/erd.component.css`
- Test: `src/app/features/erd/erd.component.spec.ts`

**Interfaces:**
- Consumes: Task 1's `finishConnection(targetEntityId)` and existing relationship editor signals.
- Produces: a valid drop opens the existing editor with both endpoint entities preselected; saving calls `ErdStoreService.addRelationship` with selected field IDs and cardinality. `relationshipMarker(relationship: ErdRelationship, endpoint: 'source' | 'target'): string` maps cardinalities to SVG marker IDs.

- [ ] **Step 1: Write failing tests** named `opens a prefilled relationship editor after dropping on another entity`, `saves chosen fields and cardinality`, `does not save a canceled relationship`, and `maps each cardinality to the correct endpoint markers`. Assert source and target selections match the dragged entity IDs, the persisted relationship keeps both field IDs and selected cardinality, cancel leaves the relationship list unchanged, and the three cardinalities map to one-one, one-many, and many-many endpoint symbols.
- [ ] **Step 2: Run the focused tests** with `npm test -- --watch=false`; confirm editor-prefill, save/cancel, and marker tests fail before implementation.
- [ ] **Step 3: Reuse the relationship editor** after valid drop, preselecting source and target entities and their first available fields. Do not persist a relationship until the user saves; preserve existing field selectors and cardinality choices.
- [ ] **Step 4: Render persistent connectors** as routed SVG paths with endpoint markers derived from `one-to-one`, `one-to-many`, and `many-to-many`. Add a visible connector selection state and right-click deletion that calls the existing store deletion method.
- [ ] **Step 5: Add or update tests** named `selects and deletes a relationship connector` and `positions imported unplaced entities before rendering connectors`; assert connector deletion removes only that relationship and imported entities have canvas positions.
- [ ] **Step 6: Run the focused tests** with `npm test -- --watch=false`; confirm relationship creation, markers, deletion, and import placement pass.

### Task 3: Full verification

**Files:**
- Verify: `src/app/features/erd/erd.component.spec.ts`

- [ ] **Step 1: Run all tests** with `npm test -- --watch=false`; expected result is all test files pass.
- [ ] **Step 2: Run the production build** with `npm run build`; expected result is a successful build without ERD component style-budget warnings.
