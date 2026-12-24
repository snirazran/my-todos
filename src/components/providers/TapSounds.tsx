'use client';

import { useEffect } from 'react';
import { playPress, playRelease, playToggle, soundRequests } from '@/lib/catchSounds';

const TAPPABLE = 'button, a[href], summary, [role="button"], [role="tab"], [role="switch"], [role="option"], [role="menuitem"], [role="radio"], [role="checkbox"]';
const TOUCH_PRESS_DELAY_MS = 45;
const MOVE_LIMIT_PX = 8;

function tappable(target: EventTarget | null): HTMLElement | null {
  const el = target instanceof Element ? target.closest<HTMLElement>(TAPPABLE) : null;
  if (!el || el.matches(':disabled, [aria-disabled="true"]')) return null;
  return el.closest('[data-tap-sound="off"]') ? null : el;
}

const pressedState = (el: HTMLElement) =>
  el.getAttribute('aria-checked') ?? el.getAttribute('aria-pressed');

export function TapSounds() {
  useEffect(() => {
    let timer = 0;
    let start = { x: 0, y: 0 };
    const cancel = () => {
      window.clearTimeout(timer);
      timer = 0;
    };
    const onDown = (event: PointerEvent) => {
      cancel();
      if (!event.isPrimary || event.button !== 0 || !tappable(event.target)) return;
      if (event.pointerType !== 'touch') {
        playPress();
        return;
      }
      start = { x: event.clientX, y: event.clientY };
      timer = window.setTimeout(playPress, TOUCH_PRESS_DELAY_MS);
    };
    const onMove = (event: PointerEvent) => {
      if (timer && Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_LIMIT_PX) cancel();
    };
    const onClick = (event: MouseEvent) => {
      cancel();
      const el = event.isTrusted ? tappable(event.target) : null;
      if (!el) return;
      const asked = soundRequests();
      const before = pressedState(el);
      const undo = el.dataset.tapSound === 'undo';
      window.setTimeout(() => {
        if (soundRequests() !== asked) return;
        const after = el.isConnected ? pressedState(el) : before;
        if (undo) playToggle(false);
        else if (after !== before && after !== null) playToggle(after === 'true');
        else playRelease();
      });
    };
    const options = { capture: true, passive: true } as const;
    window.addEventListener('pointerdown', onDown, options);
    window.addEventListener('pointermove', onMove, options);
    window.addEventListener('pointercancel', cancel, options);
    window.addEventListener('click', onClick, options);
    return () => {
      cancel();
      window.removeEventListener('pointerdown', onDown, options);
      window.removeEventListener('pointermove', onMove, options);
      window.removeEventListener('pointercancel', cancel, options);
      window.removeEventListener('click', onClick, options);
    };
  }, []);

  return null;
}
