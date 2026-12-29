import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing',
  imports: [RouterLink],
  template: `
    <main class="landing">
      <section class="landing-content" aria-labelledby="landing-title">
        <h1 id="landing-title">Choose your workspace</h1>
        <p>Plan projects or design database structures without a server.</p>
        <div class="destination-grid">
          <a routerLink="/ide" class="destination-card">
            <span class="destination-icon" aria-hidden="true">⌘</span>
            <h2>Code Studio</h2>
            <p>Browse a project, edit files in tabs, and save your work locally.</p>
            <span class="destination-action">Open Code Studio</span>
          </a>
          <a routerLink="/gantt" class="destination-card">
            <span class="destination-icon" aria-hidden="true">▦</span>
            <h2>Gantt Timeline</h2>
            <p>Manage tasks, dependencies, holidays, and project schedules.</p>
            <span class="destination-action">Open Gantt Timeline</span>
          </a>
          <a routerLink="/erd" class="destination-card">
            <span class="destination-icon" aria-hidden="true">◫</span>
            <h2>ERD Designer</h2>
            <p>Create entities, fields, relationships, and export portable JSON.</p>
            <span class="destination-action">Open ERD Designer</span>
          </a>
          <a routerLink="/flowchart" class="destination-card">
            <span class="destination-icon" aria-hidden="true">◇</span>
            <h2>Flowchart Designer</h2>
            <p>Map processes with draggable shapes and directed connectors.</p>
            <span class="destination-action">Open Flowchart Designer</span>
          </a>
          <a routerLink="/system-design" class="destination-card">
            <span class="destination-icon" aria-hidden="true">☁</span>
            <h2>System Design</h2>
            <p>Drag Azure or custom icons to sketch architectures and export JSON or images.</p>
            <span class="destination-action">Open System Design</span>
          </a>
          <a routerLink="/pdf" class="destination-card">
            <span class="destination-icon" aria-hidden="true">PDF</span>
            <h2>PDF Editor</h2>
            <p>Add text and signatures, save a local draft, and download your PDF.</p>
            <span class="destination-action">Open PDF Editor</span>
          </a>
        </div>
      </section>
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
    }
    .landing {
      min-height: calc(100dvh - 44px);
      background: #f8fafc;
      color: #1e293b;
    }
    .landing-content {
      max-width: 960px;
      margin: 0 auto;
      padding: 72px 24px;
      text-align: center;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 36px;
    }
    .landing-content > p {
      margin: 0 0 32px;
      color: #64748b;
    }
    .destination-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 24px;
      text-align: left;
    }
    .destination-card {
      min-height: 260px;
      display: flex;
      flex-direction: column;
      padding: 28px;
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      background: white;
      color: inherit;
      text-decoration: none;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
    }
    .destination-card:hover {
      border-color: #2563eb;
      transform: translateY(-2px);
    }
    .destination-card:focus-visible {
      outline: 3px solid #1d4ed8;
      outline-offset: 3px;
    }
    .destination-icon {
      width: 52px;
      height: 52px;
      display: grid;
      place-items: center;
      border-radius: 10px;
      background: #dbeafe;
      color: #1d4ed8;
      font-size: 28px;
    }
    h2 {
      margin: 20px 0 8px;
      font-size: 22px;
    }
    .destination-card p {
      flex: 1;
      margin: 0;
      color: #64748b;
    }
    .destination-action {
      margin-top: 24px;
      font-weight: 700;
      color: #2563eb;
    }
    @media (max-width: 800px) {
      .destination-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 600px) {
      .destination-grid {
        grid-template-columns: 1fr;
      }
      .landing-content {
        padding-top: 40px;
      }
    }
  `,
})
export class LandingComponent {}
