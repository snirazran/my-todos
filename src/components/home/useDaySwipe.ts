'use client';

import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { useDayDrag } from './DayDrag';

type Gesture = {
  id: number;
  x: number;
  y: number;
  lastX: number;
  lastTime: number;
  velocity: number;
  locked: boolean;
};

function blocked(target: EventTarget | null, root: HTMLElement) {
  // Events from sheets portalled into document.body also reach React parents.
  if (!(target instanceof Element) || !root.contains(target)) return true;
  for (let el: Element | null = target; el && el !== root; el = el.parentElement) {
    if (el.matches('input, textarea, select, [contenteditable="true"], [data-no-day-swipe], [data-card-swipe]')) return true;
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

export function useDaySwipe({
  enabled, mouse = false, onLock, onMove, onRelease, onStep,
}: {
  enabled: boolean;
  mouse?: boolean;
  onLock: () => void;
  onMove: (dx: number) => void;
  onRelease: (dx: number, velocity: number, cancelled: boolean) => void;
  onStep: (dir: 1 | -1) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const dayDrag = useDayDrag();
  const step = useRef(onStep);
  step.current = onStep;

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    let total = 0;
    let last = 0;
    let stepped = false;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || blocked(e.target, el)) return;
      e.preventDefault();
      if (gesture.current || dayDrag?.store.get().session) return;
      if (e.timeStamp - last > 180 || total * e.deltaX < 0) {
        total = 0;
        stepped = false;
      }
      last = e.timeStamp;
      total += e.deltaX;
      if (!stepped && Math.abs(total) >= 45) {
        stepped = true;
        step.current(total > 0 ? 1 : -1);
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [enabled, dayDrag]);

  const finish = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.id) return;
    gesture.current = null;
    if (!g.locked) return;
    const cancelled = e.type !== 'pointerup' || !!dayDrag?.store.get().session;
    const velocity = e.timeStamp - g.lastTime > 80 ? 0 : g.velocity;
    onRelease(g.lastX - g.x, velocity, cancelled);
  };

  return {
    ref,
    onPointerDownCapture(e: PointerEvent<HTMLDivElement>) {
      if (!e.isPrimary || e.button !== 0) return;
      suppressClick.current = false;
      if (!enabled || (!mouse && e.pointerType === 'mouse') || blocked(e.target, e.currentTarget)) return;
      gesture.current = {
        id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX,
        lastTime: e.timeStamp, velocity: 0, locked: false,
      };
    },
    onPointerMoveCapture(e: PointerEvent<HTMLDivElement>) {
      const g = gesture.current;
      if (!g || g.id !== e.pointerId) return;
      const dx = e.clientX - g.x;
      if (!g.locked) {
        const dy = e.clientY - g.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dx) <= Math.abs(dy) || dayDrag?.store.get().session) {
          gesture.current = null;
          return;
        }
        g.locked = true;
        suppressClick.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        onLock();
      }
      const dt = e.timeStamp - g.lastTime;
      if (dt > 0) g.velocity = 0.75 * (e.clientX - g.lastX) * 1000 / dt + 0.25 * g.velocity;
      g.lastTime = e.timeStamp;
      g.lastX = e.clientX;
      onMove(dx);
    },
    onPointerUpCapture: finish,
    onPointerCancelCapture: finish,
    onLostPointerCapture(e: PointerEvent<HTMLDivElement>) {
      // Touch transfers implicit capture from the pressed child to the surface.
      if (e.target === e.currentTarget) finish(e);
    },
    onClickCapture(e: MouseEvent<HTMLDivElement>) {
      if (!suppressClick.current || !e.detail) return;
      suppressClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}
