import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RealWorkspaceLinkComponent } from './real-workspace-link.component';

type WorkspaceLanguage = 'TypeScript' | 'HTML' | 'CSS' | 'Markdown' | 'JSON';

interface WorkspaceFile {
  path: string;
  name: string;
  language: WorkspaceLanguage;
  content: string;
}

const STORAGE_KEY = 'projectflow-code-studio-files-v1';

const WORKSPACE_FILES: WorkspaceFile[] = [
  {
    path: 'src/app.ts',
    name: 'app.ts',
    language: 'TypeScript',
    content: `type Task = {
  id: number;
  title: string;
  done: boolean;
};

const tasks: Task[] = [
  { id: 1, title: 'Sketch the interface', done: true },
  { id: 2, title: 'Build something great', done: false },
];

function remainingTasks(items: Task[]): Task[] {
  return items.filter((task) => !task.done);
}

console.log(\`\${remainingTasks(tasks).length} tasks left\`);`,
  },
  {
    path: 'src/app.html',
    name: 'app.html',
    language: 'HTML',
    content: `<main class="app">
  <header class="app-header">
    <span class="app-mark" aria-hidden="true">✳</span>
    <div>
      <p class="eyebrow">YOUR NEXT IDEA</p>
      <h1>Make it happen.</h1>
    </div>
  </header>

  <section class="task-list" aria-label="Project tasks">
    @for (task of tasks; track task.id) {
      <button class="task-row" [class.is-done]="task.done">
        <span class="task-check" aria-hidden="true">✓</span>
        <span>{{ task.title }}</span>
      </button>
    }
  </section>
</main>`,
  },
  {
    path: 'src/styles.css',
    name: 'styles.css',
    language: 'CSS',
    content: `:root {
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  color: #172033;
  background: #f5f7fb;
}

.app {
  width: min(100% - 48px, 680px);
  margin: 72px auto;
}

.app-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 32px;
}

.task-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 16px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: white;
}`,
  },
  {
    path: 'README.md',
    name: 'README.md',
    language: 'Markdown',
    content: `# Small steps, good work\n\nA tiny task app for turning ideas into finished projects.\n\n## Getting started\n\n1. Pick a task.\n2. Make a little progress.\n3. Celebrate the momentum.`,
  },
  {
    path: 'package.json',
    name: 'package.json',
    language: 'JSON',
    content: `{
  "name": "little-by-little",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "start": "vite",
    "build": "tsc && vite build"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "vite": "^6.0.0"
  }
}`,
  },
];

@Component({
  selector: 'app-ide',
  imports: [RouterLink, RealWorkspaceLinkComponent],
  templateUrl: './ide.component.html',
  styleUrl: './ide.component.css',
  host: {
    '(window:keydown)': 'onWindowKeydown($event)',
  },
})
export class IdeComponent {
  readonly files = signal(this.loadFiles());
  readonly openPaths = signal<string[]>(['src/app.ts']);
  readonly activePath = signal<string | null>('src/app.ts');
  readonly savedContents = signal(this.loadSavedContents());
  readonly operationStatus = signal('Ready');
  readonly activeFile = computed(
    () => this.files().find((file) => file.path === this.activePath()) ?? null,
  );
  readonly openFiles = computed(() =>
    this.openPaths()
      .map((path) => this.files().find((file) => file.path === path))
      .filter((file): file is WorkspaceFile => file !== undefined),
  );
  readonly lineNumbers = computed(() => {
    const lineCount = (this.activeFile()?.content ?? '').split('\n').length;
    return Array.from({ length: lineCount }, (_, index) => index + 1);
  });
  readonly hasUnsavedChanges = computed(() => {
    const file = this.activeFile();
    return file !== null && file.content !== this.savedContents()[file.path];
  });

  openFile(path: string): void {
    if (!this.files().some((file) => file.path === path)) return;
    this.openPaths.update((paths) => (paths.includes(path) ? paths : [...paths, path]));
    this.activePath.set(path);
    this.operationStatus.set(`Opened ${path}`);
  }

  selectTab(path: string): void {
    this.activePath.set(path);
  }

  closeTab(path: string, event: Event): void {
    event.stopPropagation();
    const paths = this.openPaths();
    const index = paths.indexOf(path);
    const remaining = paths.filter((openPath) => openPath !== path);
    this.openPaths.set(remaining);
    if (this.activePath() === path) {
      this.activePath.set(remaining[Math.min(index, remaining.length - 1)] ?? null);
    }
  }

  updateActiveFile(event: Event): void {
    const target = event.target;
    const path = this.activePath();
    if (!(target instanceof HTMLTextAreaElement) || !path) return;
    const content = target.value;
    this.files.update((files) =>
      files.map((file) => (file.path === path ? { ...file, content } : file)),
    );
    this.operationStatus.set('Unsaved changes');
  }

  saveActiveFile(): void {
    const file = this.activeFile();
    if (!file) return;
    try {
      const contents = { ...this.savedContents(), [file.path]: file.content };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(contents));
      this.savedContents.set(contents);
      this.operationStatus.set(`Saved ${file.path}`);
    } catch {
      this.operationStatus.set('Unable to save. Check your browser storage settings.');
    }
  }

  onWindowKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      this.saveActiveFile();
    }
  }

  private loadFiles(): WorkspaceFile[] {
    const stored = this.loadSavedContents();
    return WORKSPACE_FILES.map((file) => ({
      ...file,
      content: stored[file.path] ?? file.content,
    }));
  }

  private loadSavedContents(): Record<string, string> {
    const contents = Object.fromEntries(WORKSPACE_FILES.map((file) => [file.path, file.content]));
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return contents;
      const parsed: unknown = JSON.parse(saved);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return contents;
      for (const file of WORKSPACE_FILES) {
        const value = (parsed as Record<string, unknown>)[file.path];
        if (typeof value === 'string') contents[file.path] = value;
      }
      return contents;
    } catch {
      return contents;
    }
  }
}
