# AngularProjectApp

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.1.8.

The shared application shell and workspace controls use UI5 Web Components,
including buttons, inputs, selects, checkboxes, and date pickers. The Horizon
theme follows the system, light, or dark preference selected in the application.
The shell uses system fonts rather than downloading UI5 fonts, so it remains usable offline.

Spreadsheet imports use `@e965/xlsx`, a third-party npm republisher of the
patched SheetJS Community Edition, because the legacy npm `xlsx` package is
outdated. Imports continue to support `.xlsx`, `.xls`, and `.csv` files.

## Developer workspace

Code Studio includes a browser-only sample editor. Its files are **not** connected
to Git, GitHub, or the developer workspace. For real files, source control, an
interactive terminal, and Node.js/npm, run the separate self-hosted code-server
workspace below. The **Open developer workspace** link in Code Studio opens it in
a new tab.

The workspace is intended for **one trusted developer**. The terminal can execute
arbitrary commands inside the container, and code-server's password gives full
access to the workspace and its credentials. Docker is not a security boundary for
untrusted users or projects. Do not mount the Docker socket, host home directory,
or sensitive host files into the container.

1. Install Docker and Docker Compose on the workspace host. In a terminal, from
   this repository, set a strong, unique password and start the workspace:

   ```bash
   read -rs -p 'Code-server password: ' CODE_SERVER_PASSWORD; echo
   export CODE_SERVER_PASSWORD
   docker compose -f deployment/code-server/compose.yaml up -d --build
   unset CODE_SERVER_PASSWORD
   ```

   The password is supplied to the container environment and is visible to users
   with Docker access. It is not stored by ProjectFlow. Keep Docker access private.
   To restart or update the container, set the same password again before running
   the Compose command. Files, Git configuration, and extensions persist in the
   `code-server-home` Docker volume; deleting that volume deletes those files.

2. Open `http://127.0.0.1:8080/` on the **workspace host** and sign in with that
   password. For a remote host, first run this command on your own computer, keep
   it open, and then use the same local URL:

   ```bash
   ssh -N -L 8080:127.0.0.1:8080 user@workspace-host
   ```

   The service binds only to the host's loopback interface. Do not expose it
   directly to the network: access to its terminal is access to the workspace.
   Use an SSH tunnel, or configure a properly authenticated HTTPS reverse proxy
   with WebSocket support separately and navigate to that proxy's URL instead.
   The Code Studio link always opens `127.0.0.1:8080` on the browser's machine.

3. Use **Terminal → New Terminal** in code-server. Configure your Git identity,
   add an SSH key to your GitHub account, and clone your repository into the
   workspace. If code-server is in Restricted Mode, use **Manage Workspace
   Trust** and trust only folders whose contents you trust; Git integration and
   other features are disabled in Restricted Mode.

   ```bash
   git config --global user.name "Your Name"
   git config --global user.email "you@example.com"
   ssh-keygen -t ed25519 -C "code-server"
   cat ~/.ssh/id_ed25519.pub
   # Add the public key to GitHub, then replace OWNER/REPO with your repository.
   # Verify GitHub's published SSH host fingerprint before accepting it.
   cd ~/project
   git clone git@github.com:OWNER/REPO.git
   ```

   Open the cloned folder in code-server to use its Source Control panel to stage
   and commit changes; use Git commands or the panel to fetch and push. GitHub
   access depends on the permissions granted to your SSH key and repository.
   The container includes Git, SSH, Node.js, and npm. Extensions come from
   Open VSX, not Microsoft's marketplace, so availability may differ from VS Code.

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
