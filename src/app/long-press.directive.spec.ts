import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LongPressDirective } from './long-press.directive';

@Component({
  imports: [LongPressDirective],
  template: `<div appLongPress (contextmenu)="menus = menus + 1"></div>`,
})
class HostComponent {
  menus = 0;
}

describe('LongPressDirective', () => {
  const touch = (type: string, x = 10) =>
    new PointerEvent(type, { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: x });

  function setup() {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const target = fixture.nativeElement.querySelector('div') as HTMLElement;
    return { host: fixture.componentInstance, target };
  }

  afterEach(() => vi.useRealTimers());

  it('opens the context menu when a touch is held', () => {
    const { host, target } = setup();
    target.dispatchEvent(touch('pointerdown'));
    vi.advanceTimersByTime(600);
    expect(host.menus).toBe(1);
  });

  it('does not open it when the finger moves or lifts early', () => {
    const { host, target } = setup();
    target.dispatchEvent(touch('pointerdown'));
    target.dispatchEvent(touch('pointermove', 60));
    target.dispatchEvent(touch('pointerdown'));
    target.dispatchEvent(touch('pointerup'));
    vi.advanceTimersByTime(600);
    expect(host.menus).toBe(0);
  });
});
