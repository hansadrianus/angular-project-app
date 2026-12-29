import { DOCUMENT } from '@angular/common';
import { Injector } from '@angular/core';
import { getRegisteredPackages } from '@ui5/webcomponents-base/dist/asset-registries/Themes.js';
import { getTheme } from '@ui5/webcomponents-base/dist/config/Theme.js';
import '../ui5-elements';
import { ThemeService } from './theme.service';

const themeStorage = new Map<string, string>();
let systemDark = false;
let systemThemeChange: (() => void) | undefined;
const localStorageStub = {
  getItem: (key: string) => themeStorage.get(key) ?? null,
  setItem: (key: string, value: string) => themeStorage.set(key, value),
  removeItem: (key: string) => themeStorage.delete(key),
};

const createInjector = (): Injector =>
  Injector.create({
    providers: [
      ThemeService,
      {
        provide: DOCUMENT,
        useValue: {
          documentElement: document.documentElement,
          defaultView: {
            localStorage: localStorageStub,
            matchMedia: () => ({
              get matches() {
                return systemDark;
              },
              addEventListener: (_type: string, listener: () => void) => {
                systemThemeChange = listener;
              },
            }),
          },
        } as unknown as Document,
      },
    ],
  });

describe('ThemeService', () => {
  let injector: Injector;

  beforeEach(() => {
    themeStorage.clear();
    systemDark = false;
    systemThemeChange = undefined;
    document.documentElement.removeAttribute('data-theme');
    injector = createInjector();
  });

  afterEach(() => {
    themeStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('registers shared UI5 theme properties on the document root', () => {
    expect(getRegisteredPackages().get('@ui5/webcomponents-theming')).toEqual({
      cssVariablesTarget: 'root',
    });
  });

  it('defaults to the system preference', () => {
    const service = injector.get(ThemeService);

    expect(service.theme()).toBe('system');
    expect(localStorageStub.getItem('projectflow-theme')).toBeNull();
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('tracks system color-scheme changes when system is selected', () => {
    injector.get(ThemeService);

    systemDark = true;
    systemThemeChange?.();

    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('persists explicit choices and applies them globally', () => {
    const service = injector.get(ThemeService);

    service.setTheme('dark');

    expect(service.theme()).toBe('dark');
    expect(localStorageStub.getItem('projectflow-theme')).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(getTheme()).toBe('sap_horizon_dark');

    service.setTheme('light');
    expect(getTheme()).toBe('sap_horizon');
  });

  it('restores a saved preference', () => {
    localStorageStub.setItem('projectflow-theme', 'light');

    injector = createInjector();
    const service = injector.get(ThemeService);

    expect(service.theme()).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
  });
});
