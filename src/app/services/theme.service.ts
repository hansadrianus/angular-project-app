import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { setTheme } from '@ui5/webcomponents-base/dist/config/Theme.js';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'projectflow-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly systemDarkQuery = this.document.defaultView?.matchMedia?.(
    '(prefers-color-scheme: dark)',
  );
  readonly theme = signal<ThemePreference>(this.readTheme());

  constructor() {
    this.syncDocumentTheme();
    this.systemDarkQuery?.addEventListener('change', this.onSystemThemeChange);
  }

  setTheme(theme: ThemePreference): void {
    this.theme.set(theme);
    this.syncDocumentTheme();
    this.document.defaultView?.localStorage?.setItem(THEME_STORAGE_KEY, theme);
  }

  private readonly onSystemThemeChange = (): void => {
    if (this.theme() === 'system') this.syncDocumentTheme();
  };

  private readTheme(): ThemePreference {
    const storedTheme = this.document.defaultView?.localStorage?.getItem(THEME_STORAGE_KEY);
    return storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system'
      ? storedTheme
      : 'system';
  }

  private syncDocumentTheme(): void {
    const theme = this.theme();
    const resolvedTheme =
      theme === 'system' ? (this.systemDarkQuery?.matches ? 'dark' : 'light') : theme;
    this.document.documentElement.dataset['theme'] = resolvedTheme;
    void setTheme(resolvedTheme === 'dark' ? 'sap_horizon_dark' : 'sap_horizon').catch((error: unknown) => {
      console.error('Unable to apply UI5 theme', error);
    });
  }
}
