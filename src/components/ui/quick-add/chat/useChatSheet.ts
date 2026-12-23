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

function fadeScrim(modal: HTMLElement) {
  if (!modal.animate || reduceMotion()) return;
  const { backgroundColor, clipPath, opacity } = getComputedStyle(modal, '::before');
  if (opacity === '0') return;
  const scrim = document.createElement('div');
  scrim.setAttribute('aria-hidden', 'true');
  Object.assign(scrim.style, {
    position: 'fixed', inset: '0', zIndex: '1399', pointerEvents: 'none', backgroundColor, clipPath,
  });
  document.body.append(scrim);
  const remove = () => scrim.remove();
  void scrim.animate([{ opacity }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' })
    .finished.then(remove, remove);
}

// A native modal keeps focus and the mobile back action inside the sheet.
// Use transforms while dragging. Reflow the log just once at the new snap point.
export function useChatSheet(
  open: boolean,
  full: boolean,
  setFull: (full: boolean) => void,
  dismiss: () => void,
  inline = false,
  touch = false,
) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const dragged = useRef(false);
  const from = useRef<number | null>(null);
  const closing = useRef(false);
  const pull = useRef<(down: boolean) => void>(() => {});
  useLayoutEffect(() => {
    pull.current = (down) => {
      if (!down) return;
      if (full) resize();
      else close();
    };
  });

  useLayoutEffect(() => {
    const el = sheet.current;
    if (!open || inline || !el) return;
    let startX = 0;
    let startY = 0;
    let time = 0;
    let offset = 0;
    let active = false;
    let skip = false;
    const start = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      skip =
        e.touches.length !== 1 ||
        !!gesture.current ||
        !!target?.closest('[data-sheet-handle]');
      active = false;
      offset = 0;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      time = e.timeStamp;
    };
    const move = (e: TouchEvent) => {
      if (skip || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!active) {
        if (dy <= 6 || !e.cancelable) return;
        if (Math.abs(dx) > dy) {
          skip = true;
          return;
        }
        let node = e.target as HTMLElement | null;
        while (node && node !== el) {
          if (node.scrollTop > 0) return;
          node = node.parentElement;
        }
        active = true;
        startY = e.touches[0].clientY - 6;
        time = e.timeStamp;
      }
      e.preventDefault();
      offset = Math.max(0, e.touches[0].clientY - startY);
      if (!reduceMotion()) el.style.transform = 'translateY(' + offset + 'px)';
    };
    const end = (e: TouchEvent) => {
      if (!active) return;
      active = false;
      const speed = offset / Math.max(1, e.timeStamp - time);
      const down =
        e.type === 'touchend' && (offset > 90 || (offset > 24 && speed > 0.5));
      if (down) {
        pull.current(true);
        return;
      }
      el.style.transform = '';
      if (offset)
        animate(
          el,
          [
            { transform: 'translateY(' + offset + 'px)' },
            { transform: 'translateY(0)' },
          ],
          180,
        );
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
      el.style.transform = '';
    };
  }, [open, inline]);

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!open || !modal) return;
    const trigger = document.activeElement;
    closing.current = false;
    delete modal.dataset.closing;
    // Let the browser focus the composer once, instead of first scrolling
    // the drag handle into view and then activating the software keyboard.
    (touch ? sheet.current : modal.querySelector('textarea'))?.setAttribute('autofocus', '');
    // The transparent part of the board is still modal. Keep background
    // controls inert until the closing animation has finished.
    modal.showModal();
    if (!trigger?.matches(':focus-visible')) {
      animate(
        sheet.current,
        [{ transform: inline ? 'translateY(8px) scale(.97)' : 'translateY(22px)' }, { transform: 'translateY(0)' }],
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
  }, [open, inline, touch]);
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
      if (inline) fadeScrim(modal);
      dismiss();
      return;
    }
    // A close can interrupt an entrance, resize, or a drag. Start from the
    // painted position and pin the viewport while the keyboard retracts.
    const opacity = getComputedStyle(modal).opacity;
    const transform = getComputedStyle(panel).transform;
    const dockBottom = inline ? getComputedStyle(panel).marginBottom : null;
    const rect = modal.getBoundingClientRect();
    modal.style.setProperty('--exit-top', rect.top + 'px');
    modal.style.setProperty('--exit-height', rect.height + 'px');
    modal.style.setProperty('--exit-pad', getComputedStyle(modal).paddingBottom);
    // The visual viewport can lose its keyboard inset mid-fade. Freeze the
    // panel's own margin too, including safe area and short-screen rules.
    if (dockBottom) modal.style.setProperty('--exit-dock-bottom', dockBottom);
    modal.dataset.closing = 'true';
    panel.getAnimations().forEach((a) => a.cancel());
    modal.getAnimations().forEach((a) => a.cancel());
    const duration = 145;
    panel.animate(
      [
        { transform },
        { transform: (inline ? 'translateY(8px)' : 'translateY(30px)') +
            (transform === 'none' ? '' : ' ' + transform) },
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
