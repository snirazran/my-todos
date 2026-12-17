import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { hapticSelect } from '@/lib/haptics';

type Gesture = { id: number; start: number; time: number; offset: number };
const easing = 'cubic-bezier(.32,.72,0,1)';
export const reduceMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function animate(
  node: HTMLElement | null,
  frames: Keyframe[],
  duration: number,
) {
  if (!node?.animate || reduceMotion()) return;
  return node.animate(frames, { duration, easing });
}

// A native modal keeps focus and the mobile back action inside the sheet.
// Use transforms while dragging. Reflow the log just once at the new snap point.
export function useChatSheet(
  open: boolean,
  full: boolean,
  setFull: (full: boolean) => void,
  dismiss: () => void,
) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const dragged = useRef(false);
  const from = useRef<number | null>(null);
  const closing = useRef(false);

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!open || !modal) return;
    const trigger = document.activeElement;
    closing.current = false;
    // Let the browser focus the composer once, instead of first scrolling
    // the drag handle into view and then activating the software keyboard.
    modal.querySelector('textarea')?.setAttribute('autofocus', '');
    modal.showModal();
    if (!trigger?.matches(':focus-visible')) {
      animate(
        sheet.current,
        [{ transform: 'translateY(22px)' }, { transform: 'translateY(0)' }],
        190,
      );
      animate(modal, [{ opacity: 0 }, { opacity: 1 }], 145);
    }
    return () => {
      modal.close();
      modal
        .getAnimations?.({ subtree: true })
        .forEach((animation) => animation.cancel());
      gesture.current = null;
      from.current = null;
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, [open]);
  useLayoutEffect(() => {
    if (from.current === null || !sheet.current) return;
    const dy = from.current - sheet.current.getBoundingClientRect().top;
    from.current = null;
    animate(
      sheet.current,
      [
        { transform: 'translateY(' + dy + 'px)' },
        { transform: 'translateY(0)' },
      ],
      240,
    );
  }, [full]);

  function close(instant = false) {
    const modal = dialog.current;
    const panel = sheet.current;
    if (!modal || !panel || closing.current) return;
    closing.current = true;
    if (instant || reduceMotion() || !modal.animate) {
      dismiss();
      return;
    }
    // A close can interrupt an entrance, resize, or a drag. Start from the
    // painted position and pin the viewport while the keyboard retracts.
    const opacity = getComputedStyle(modal).opacity;
    const transform = getComputedStyle(panel).transform;
    const y = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
    const rect = modal.getBoundingClientRect();
    modal.style.setProperty('--exit-top', rect.top + 'px');
    modal.style.setProperty('--exit-height', rect.height + 'px');
    modal.dataset.closing = 'true';
    panel.getAnimations().forEach((a) => a.cancel());
    modal.getAnimations().forEach((a) => a.cancel());
    const duration = 145;
    panel.animate(
      [
        { transform: 'translateY(' + y + 'px)' },
        { transform: 'translateY(' + (y + 30) + 'px)' },
      ],
      { duration, easing, fill: 'forwards' },
    );
    // Keep the last frame until the actual unmount, even on a slow render.
    const exit = modal.animate([{ opacity }, { opacity: 0 }], {
      duration,
      easing: 'ease-out',
      fill: 'forwards',
    });
    const finish = () => {
      if (dialog.current === modal && modal.open) dismiss();
    };
    void exit.finished.then(finish, finish);
  }
  function resize(instant = false) {
    const el = sheet.current;
    if (!el) return;
    if (!instant) from.current = el.getBoundingClientRect().top;
    el.style.transform = '';
    setFull(!full);
    hapticSelect();
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    const el = sheet.current;
    if (!g || !el || g.id !== e.pointerId) return;
    gesture.current = null;
    const dy = e.clientY - g.start;
    const speed = Math.abs(dy) / Math.max(1, e.timeStamp - g.time);
    if (
      e.type === 'pointerup' &&
      (Math.abs(dy) > 60 || (Math.abs(dy) > 14 && speed > 0.45))
    ) {
      dragged.current = true;
      if (dy > 0 && !full) {
        close();
        return;
      }
      if ((dy > 0 && full) || (dy < 0 && !full)) {
        resize();
        return;
      }
    }
    el.style.transform = '';
    if (g.offset)
      animate(
        el,
        [
          { transform: 'translateY(' + g.offset + 'px)' },
          { transform: 'translateY(0)' },
        ],
        180,
      );
  }
  const handle = {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if (gesture.current || !e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      dragged.current = false;
      e.currentTarget.setPointerCapture(e.pointerId);
      gesture.current = {
        id: e.pointerId,
        start: e.clientY,
        time: e.timeStamp,
        offset: 0,
      };
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      const g = gesture.current;
      if (!g || !sheet.current || g.id !== e.pointerId) return;
      const delta = e.clientY - g.start;
      if (Math.abs(delta) > 5) dragged.current = true;
      if (!dragged.current || reduceMotion()) return;
      g.offset =
        delta < 0
          ? Math.max(-95, delta * (full ? 0.12 : 0.42))
          : Math.min(210, delta * 0.78);
      sheet.current.style.transform = 'translateY(' + g.offset + 'px)';
    },
    onPointerUp: release,
    onPointerCancel: release,
    onClick(e: { detail: number }) {
      if (!e.detail || !dragged.current) resize(!e.detail);
    },
  };
  return { dialog, sheet, handle, close, resize };
}
