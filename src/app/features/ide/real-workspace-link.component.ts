import { Component } from '@angular/core';

@Component({
  selector: 'app-real-workspace-link',
  template: `
    <div class="workspace-notice">
      <p>
        <strong>Sample editor</strong> &mdash; files here are not connected to Git or the real
        workspace.
        <a href="http://127.0.0.1:8080/" target="_blank" rel="noopener noreferrer">
          Open developer workspace (new tab) <span aria-hidden="true">↗</span>
        </a>
        <span> — self-hosted setup required; see README.</span>
      </p>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .workspace-notice {
      padding: 9px 18px;
      border-bottom: 1px solid #554b69;
      background: #292333;
      color: #eee9f6;
      font:
        12px/1.5 Inter,
        ui-sans-serif,
        system-ui,
        sans-serif;
    }

    p {
      margin: 0;
    }

    a {
      color: #e2d5ff;
      font-weight: 700;
      text-decoration: underline;
    }

    a:focus-visible {
      outline: 2px solid #e2d5ff;
      outline-offset: 3px;
    }
  `,
})
export class RealWorkspaceLinkComponent {}
