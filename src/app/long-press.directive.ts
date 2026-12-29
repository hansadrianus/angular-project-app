import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE = 8;

/** Raises `contextmenu` on touch long-press, which iOS Safari does not do natively. */
@Directive({ selector: '[appLongPress]' })
export class LongPressDirective {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private startX = 0;
  private startY = 0;
  private swallowClick = false;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const listeners: [string, (event: Event) => void][] = [
      ['pointerdown', (event) => this.start(event as PointerEvent)],
      ['pointermove', (event) => this.move(event as PointerEvent)],
      ['pointerup', () => this.cancel()],
      ['pointercancel', () => this.cancel()],
      ['contextmenu', () => this.cancel()],
      ['click', (event) => this.onClick(event)],
    ];
    // Capture phase: child handlers stop propagation of pointer events.
    for (const [type, listener] of listeners) host.addEventListener(type, listener, true);
    inject(DestroyRef).onDestroy(() => {
      this.cancel();
      for (const [type, listener] of listeners) host.removeEventListener(type, listener, true);
    });
  }

  private start(event: PointerEvent): void {
    this.cancel();
    this.swallowClick = false;
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    const { target, clientX, clientY } = event;
    if (!target || (target as Element).closest('input, ui5-input, ui5-select')) return;
    this.startX = clientX;
    this.startY = clientY;
    this.timer = setTimeout(() => {
      this.swallowClick = true;
      target.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX, clientY }),
      );
    }, LONG_PRESS_MS);
  }

  private move(event: PointerEvent): void {
    if (Math.hypot(event.clientX - this.startX, event.clientY - this.startY) > MOVE_TOLERANCE) {
      this.cancel();
    }
  }

  private cancel(): void {
    clearTimeout(this.timer);
  }

  // The click that follows a long press would otherwise close the menu it just opened.
  private onClick(event: Event): void {
    if (!this.swallowClick) return;
    this.swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }
}
