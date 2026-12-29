import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IdeComponent } from './ide.component';

describe('IdeComponent', () => {
  let storedValues: Map<string, string>;

  beforeEach(() => {
    storedValues = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storedValues.get(key) ?? null,
      setItem: (key: string, value: string) => storedValues.set(key, value),
    });
    TestBed.configureTestingModule({
      imports: [IdeComponent],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens files in tabs, edits and saves them, and restores saved content', () => {
    const fixture = TestBed.createComponent(IdeComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    root.querySelector<HTMLButtonElement>('[data-file-path="src/app.html"]')?.click();
    fixture.detectChanges();
    expect(root.querySelectorAll('.editor-tab')).toHaveLength(2);

    const editor = root.querySelector('textarea.code-input') as HTMLTextAreaElement;
    editor.value = '<main>Saved locally</main>';
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(root.querySelector('.dirty-indicator')).toBeTruthy();

    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
    expect(root.querySelector('.dirty-indicator')).toBeNull();

    fixture.destroy();
    const restored = TestBed.createComponent(IdeComponent);
    restored.detectChanges();
    const restoredRoot = restored.nativeElement as HTMLElement;
    restoredRoot.querySelector<HTMLButtonElement>('[data-file-path="src/app.html"]')?.click();
    restored.detectChanges();

    expect((restoredRoot.querySelector('textarea.code-input') as HTMLTextAreaElement).value).toBe(
      '<main>Saved locally</main>',
    );
    restored.destroy();
  });

  it('links to the separately hosted developer workspace and distinguishes the sample editor', () => {
    const fixture = TestBed.createComponent(IdeComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const link = root.querySelector('app-real-workspace-link a') as HTMLAnchorElement;

    expect(link.href).toBe('http://127.0.0.1:8080/');
    expect(link.target).toBe('_blank');
    expect(root.querySelector('app-real-workspace-link')?.textContent).toContain(
      'not connected to Git',
    );
    fixture.destroy();
  });

  it('selects a neighboring tab when closing the active file and shows an empty state when none remain', () => {
    const fixture = TestBed.createComponent(IdeComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    root.querySelector<HTMLButtonElement>('[data-file-path="src/app.html"]')?.click();
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('[aria-label="Close app.html"]')?.click();
    fixture.detectChanges();
    expect(root.querySelector('textarea.code-input')).toBeTruthy();

    root.querySelector<HTMLButtonElement>('[aria-label="Close app.ts"]')?.click();
    fixture.detectChanges();
    expect(root.querySelector('.empty-editor')).toBeTruthy();
    fixture.destroy();
  });
});
