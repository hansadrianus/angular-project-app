# AngularProjectApp

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.1.8.

The shared application shell and workspace controls use UI5 Web Components,
including buttons, inputs, selects, checkboxes, and date pickers. The Horizon
theme follows the system, light, or dark preference selected in the application.
The shell uses system fonts rather than downloading UI5 fonts, so it remains usable offline.

## PDF editor

The PDF editor processes files on your device. Upload a PDF, add text or a typed
or drawn visual signature, then position items by clicking the page or entering
coordinates. Use a white background to cover existing text before adding its
replacement. **The original content remains recoverable: this is not redaction.**
Visual signatures are not cryptographic signatures, and changing a signed PDF
may invalidate existing signatures. Encrypted PDFs are not supported.

PNG and JPEG images and signatures can be dragged on the page or positioned
with the coordinate controls. Merge PDFs appends files in the order supplied by
the file picker. Navigate to a page and use the move buttons to reorder it;
its editable overlays move with it. Form fields in
appended PDFs are flattened, and bookmarks and other document-level features
may not be retained. XFA forms in appended PDFs are not supported.

Save local draft stores one editable document and its overlays in this browser's
local storage database; saving another draft replaces it. Clearing browser data
removes the draft. Download creates a PDF copy; it does not save the editable
draft. Standard PDF fonts limit added text to characters supported by Helvetica.
Clear current PDF removes the open document and unsaved changes after confirmation,
but leaves the saved local draft available to restore.

## ERD relationship multiplicity

The relationship editor sets multiplicity independently at each entity endpoint:
`0..1` (optional one), `1..1` (exactly one), `0..*` (optional many), or
`1..*` (one or more). Existing relationships can be updated in the editor's
relationship list. Older saved diagrams without explicit multiplicities retain
their original required-one and one-or-more meanings.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## GitHub Pages deployment

In the repository's **Settings → Pages**, enable Pages and select **GitHub Actions**
as the build and deployment source. Pushes to `master` build and deploy the app;
the build runs even if Pages has not been configured, but deployment requires it.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
