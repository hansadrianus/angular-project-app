# Flowchart Designer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a draw.io-inspired flowchart editor with draggable shapes, canvas context menus, directed connectors, and local persistence.

**Architecture:** Keep flowchart data in its own service/model and render a lazy-loaded canvas route. Use an HTML palette and positioned nodes over SVG paths; persist the document in localStorage.

**Tech Stack:** Angular 22 standalone components, TypeScript, signals, SVG, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-flowchart-designer-design.md`

## Global Constraints

- Add no dependencies.
- Keep flowchart storage separate from ERD storage.
- Use Angular 22 standalone components, signals, and native `@if`/`@for` template control flow.
- Support only Start/End, Process, Decision, and Input/Output node types in this iteration.
- Keep node movement, connector creation, and context-menu editing operable by pointer; label controls and keyboard focus must be accessible.

## Review Focus

- Dropping a palette item outside the canvas must not create a node; test with `ignores palette drops outside the canvas`.
- A drag from node body must move the node and not create a connector; test with `dragging a node body moves it without creating a connector`.
- A connection dropped on the source itself or blank canvas must cancel; test with `cancels connector drops on the source or blank canvas`.
- Deleting a node must remove connectors attached to it; test with `deleting a node also removes its connectors`.
- Reloading a saved document with unknown node types or invalid connector endpoints must not render invalid diagram state; test with `rejects invalid imported flowchart documents` (use a narrow service validation case).

---

### Task 1: Add a persistent flowchart model and store

**Files:**

- Create: `src/app/features/flowchart/models/flowchart.model.ts`
- Create: `src/app/features/flowchart/services/flowchart-store.service.ts`
- Create: `src/app/features/flowchart/services/flowchart-store.service.spec.ts`

**Interfaces:**

- Produces `FlowchartNodeType = 'start-end' | 'process' | 'decision' | 'input-output'`, `FlowchartNode`, `FlowchartConnector`, and `FlowchartDocument`.
- `FlowchartStoreService.document` is a signal; methods: `addNode(type, x, y)`, `moveNode(id, x, y)`, `updateNodeLabel(id, label)`, `deleteNode(id)`, `addConnector(sourceId, targetId)`, `deleteConnector(id)`, and `validateDocument(value: unknown)`.

- [x] Write failing store tests for node creation/default labels, node movement, label updates, connector creation, deletion cleanup, persistence, and invalid document rejection.
- [x] Run `npm test -- --watch=false --isolate --include=src/app/features/flowchart/services/flowchart-store.service.spec.ts`; confirm missing store behavior fails.
- [x] Implement the flowchart model and `FlowchartStoreService`, keeping storage in a flowchart-specific localStorage key.
- [x] Run the focused store tests; expected: all pass.

### Task 2: Build the interactive flowchart canvas

**Files:**

- Create: `src/app/features/flowchart/flowchart.component.ts`
- Create: `src/app/features/flowchart/flowchart.component.html`
- Create: `src/app/features/flowchart/flowchart.component.css`
- Create: `src/app/features/flowchart/flowchart.component.spec.ts`

**Interfaces:**

- Consumes the `FlowchartStoreService` APIs from Task 1.
- Provides a palette drag/drop canvas, node-body movement, right-click canvas/node/connector menus, inline label editing, and edge-to-edge connector creation.

- [x] Write failing component tests for dropping each shape, context-menu creation/edit/deletion, valid edge-to-edge connector creation, blank/self-drop cancellation, node movement, outside-palette-drop rejection, and connector cleanup when deleting a node.
- [x] Run `npm test -- --watch=false --isolate --include=src/app/features/flowchart/flowchart.component.spec.ts`; confirm the new interactions fail before implementation.
- [x] Implement accessible toolbar, palette, context menus, positioned flowchart nodes, SVG arrow connectors, and pointer handling without changing the ERD editor.
- [x] Run focused flowchart component and store tests; expected: all pass.

### Task 3: Add flowchart navigation and verify the feature

**Files:**

- Modify: `src/app/app.routes.ts`
- Modify: `src/app/landing.component.ts`

- [x] Add a lazy-loaded `/flowchart` route and a landing-page entry to the designer.
- [x] Run `npm test -- --watch=false --isolate` and `npm run build`; expected: all tests pass and production build succeeds.
- [x] Review the final diff and confirm ERD behavior and stored ERD data remain unchanged.
