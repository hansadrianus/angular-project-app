# Flowchart Shapes and File Interchange Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand the flowchart editor with standard symbols, editable horizontal/vertical swimlanes, and local JSON/PNG file interchange.

**Architecture:** Extend the existing flowchart-only model/store to document version 2 and migrate version 1 documents on read/import. Extend the existing HTML/SVG canvas for the symbol catalog and lane membership; reuse the current capture service and browser file APIs for export/import.

**Tech Stack:** Angular 22 standalone components, TypeScript, signals, SVG, localStorage, html2canvas, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-flowchart-designer-design.md`

## Global Constraints

- Add no dependencies.
- Keep flowchart storage separate from ERD storage.
- Retain existing v1 local data through migration and preserve stable types/IDs for import/export.
- Keep export and import entirely local; no server or third-party service.

## Review Focus

- Invalid JSON or dangling lane/connector IDs never replace the current diagram; cover with `rejects invalid imports without changing the current document`.
- Existing v1 local and imported documents survive migration, including `start-end`; cover with `migrates version-one flowcharts and legacy terminators`.
- Adding lanes preserves existing node-to-lane associations and appends the new row/column; cover with `appends a lane without changing existing lane assignments`.
- Moving/deleting a swimlane preserves diagram content according to its membership rules; cover with `moves assigned nodes with their swimlane and preserves nodes when deleting it`.
- PNG export captures an expanded surface and reports capture errors; cover with `exports the full flowchart surface as a PNG`.

---

### Task 1: Version the flowchart model and store

**Files:**
- Modify: `src/app/features/flowchart/models/flowchart.model.ts`
- Modify: `src/app/features/flowchart/services/flowchart-store.service.ts`
- Modify: `src/app/features/flowchart/services/flowchart-store.service.spec.ts`

**Interfaces:**
- `FlowchartNodeType` includes `terminator`, `process`, `decision`, `input-output`, `predefined-process`, `document`, `multiple-documents`, `stored-data`, `database`, `manual-input`, `manual-operation`, `preparation`, `display`, `delay`, `on-page-connector`, `off-page-connector`, `merge`, `or`, `collate`, `sort`, and `extract`.
- `FlowchartNode` adds `laneId: string | null`.
- `FlowchartSwimlane` contains `id`, `orientation: 'horizontal' | 'vertical'`, `x`, `y`, `width`, `height`, and `lanes: { id, label }[]`.
- `FlowchartDocument` uses `version: 2` and contains `nodes`, `connectors`, and `swimlanes`.
- `FlowchartStoreService` provides `addSwimlane(orientation, x, y): void`, `moveSwimlane(id, x, y): void`, `addLane(swimlaneId): void`, `updateLaneLabel(laneId, label): void`, `deleteSwimlane(id): void`, `importDocument(value: unknown): void`, and `exportDocument(): FlowchartDocument` alongside existing methods. Node creation/movement assigns a lane when the node center is inside one.

- [x] Add failing store tests for migration, invalid lane references, default lane dimensions, lane assignment, add-lane preservation, moving a group with its nodes, and deleting a group without deleting nodes/connectors.
- [x] Run `npm test -- --watch=false --isolate --include=src/app/features/flowchart/services/flowchart-store.service.spec.ts`; confirm the new cases fail for missing behavior.
- [x] Implement v2 types, store methods, validation, and migration from v1 (including `start-end` to `terminator`) while preserving the existing localStorage key.
- [x] Run the focused store tests; expected: all pass.

### Task 2: Add standard symbols and swimlane canvas interactions

**Files:**
- Modify: `src/app/features/flowchart/flowchart.component.ts`
- Modify: `src/app/features/flowchart/flowchart.component.html`
- Modify: `src/app/features/flowchart/flowchart.component.css`
- Modify: `src/app/features/flowchart/flowchart.component.spec.ts`

**Interfaces:**
- Consumes the version-2 model and store APIs from Task 1.
- Palette entries are grouped as Flowchart and Swimlanes; each supported node symbol is addable by click, drag/drop, and canvas context menu.
- Swimlane group headers initiate move; lane context menus rename lanes or add lanes. Swimlane deletion preserves nodes and connectors.
- SVG node shapes use a single typed geometry mapping for outline and optional detail paths. Canvas dimensions grow to contain all nodes and swimlanes.

- [x] Add failing component tests for every palette symbol, creating both swimlane orientations from palette/context menus, lane rename/add, group movement with assigned nodes, and group deletion preserving nodes.
- [x] Run `npm test -- --watch=false --isolate --include=src/app/features/flowchart/flowchart.component.spec.ts`; confirm the new cases fail for missing behavior.
- [x] Implement the grouped symbol palette, SVG geometry, lane rendering, lane context actions, group dragging, and content-sized canvas.
- [x] Run component and store tests; expected: all pass.

### Task 3: Add JSON and PNG import/export

**Files:**
- Modify: `src/app/features/flowchart/flowchart.component.ts`
- Modify: `src/app/features/flowchart/flowchart.component.html`
- Modify: `src/app/features/flowchart/flowchart.component.css`
- Modify: `src/app/features/flowchart/flowchart.component.spec.ts`

**Interfaces:**
- JSON actions: `exportJson()`, `triggerImport()`, and `onImport(event)` use `FlowchartStoreService.exportDocument()` and `importDocument(value)`.
- PNG action: `exportPng()` captures `.flow-canvas-surface` through `CaptureService.captureElement`.
- Import replaces a non-empty document only after confirmation; parse, validation, and capture errors appear in an accessible live status region and leave current data unchanged.

- [ ] Add failing tests for JSON export content, v1/v2 JSON file imports, malformed-file rejection, replacement confirmation/cancel, PNG download, and PNG capture failure reporting.
- [ ] Run focused component tests; confirm the new cases fail for missing behavior.
- [ ] Implement toolbar controls, hidden JSON file input, local download handling, confirmation, and accessible operation status.
- [ ] Run focused component and store tests; expected: all pass.

### Task 4: Verify and document the completed feature

**Files:**
- Modify: `docs/superpowers/specs/2026-12-22-flowchart-designer-design.md`
- Modify: `docs/superpowers/plans/2026-12-22-flowchart-shapes-interchange.md`

- [ ] Run `npm test -- --watch=false --isolate`; expected: all tests pass.
- [ ] Run `npm run build`; expected: production build succeeds without flowchart component style-budget warnings.
- [ ] Review the final diff and confirm no ERD feature files or ERD storage behavior changed.
- [ ] Mark plan tasks complete and summarize verification.
