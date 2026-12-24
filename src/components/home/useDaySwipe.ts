'use client';

import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { useDayDrag } from './DayDrag';

type Gesture = {
  id: number;
  x: number;
  y: number;
  lastX: number;
  trail: { x: number; t: number }[];
  locked: boolean;
};

const LOCK_PX = 8;
const TRAIL_MS = 90;

function trailVelocity(trail: Gesture['trail'], now: number) {
  const recent = trail.filter((p) => now - p.t <= TRAIL_MS);
  const first = recent[0];
  const last = recent[recent.length - 1];
  if (!first || last.t - first.t < 8) return 0;
  return ((last.x - first.x) * 1000) / (last.t - first.t);
}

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
    onRelease(g.lastX - g.x, trailVelocity(g.trail, e.timeStamp), cancelled);
  };

  return {
    ref,
    onPointerDownCapture(e: PointerEvent<HTMLDivElement>) {
      if (!e.isPrimary || e.button !== 0) return;
      suppressClick.current = false;
      if (!enabled || (!mouse && e.pointerType === 'mouse') || blocked(e.target, e.currentTarget)) return;
      gesture.current = {
        id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX,
        trail: [{ x: e.clientX, t: e.timeStamp }], locked: false,
      };
    },
    onPointerMoveCapture(e: PointerEvent<HTMLDivElement>) {
      const g = gesture.current;
      if (!g || g.id !== e.pointerId) return;
      if (!g.locked) {
        const dx = e.clientX - g.x;
        const dy = e.clientY - g.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < LOCK_PX) return;
        if (Math.abs(dx) <= Math.abs(dy) || dayDrag?.store.get().session) {
          gesture.current = null;
          return;
        }
        g.locked = true;
        g.x += Math.sign(dx) * LOCK_PX;
        suppressClick.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        onLock();
      }
      g.trail.push({ x: e.clientX, t: e.timeStamp });
      while (e.timeStamp - g.trail[0].t > TRAIL_MS) g.trail.shift();
      g.lastX = e.clientX;
      onMove(e.clientX - g.x);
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
