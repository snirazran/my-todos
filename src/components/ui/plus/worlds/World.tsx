'use client';

import { createContext, useContext, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import { flashProof } from '@/components/ui/packs/packFx';
import { SheetEnteredContext } from '@/lib/sheetEntered';
import { clamp } from './motion';
import styles from './World.module.css';

export type Stage = {
  width: number;
  height: number;
  x: number;
  y: number;
  top: number;
  bottom: number;
  room: number;
  unit: number;
  back: CanvasRenderingContext2D;
  front: CanvasRenderingContext2D;
  light: (power: number) => void;
};
export type Touch = { x: number; y: number };
export type Play = {
  frame: (dt: number, clock: number, stage: Stage) => void;
  resize?: (stage: Stage) => void;
  down?: (at: Touch) => void;
  move?: (at: Touch) => void;
  up?: (at: Touch, tapped: boolean) => void;
  stop?: () => void;
};
export type WorldProps = { slot: RefObject<HTMLDivElement | null>; onDone: () => void };

export const WorldTouch = createContext<() => void>(() => {});

const BACK_SHARPNESS = 1.5;
const FRONT_SHARPNESS = 2;
const TAP_SLOP = 9;
const TIGHT = 0.7;

export function World({ slot, mood, hint, make, children, label, role = 'img', full }: {
  full?: boolean;
  slot: RefObject<HTMLDivElement | null>;
  mood: string;
  hint?: string | null;
  make: (still: boolean) => Play;
  children?: ReactNode;
  label: string;
  role?: 'img' | 'group';
}) {
  const still = !!useReducedMotion();
  const entered = useContext(SheetEnteredContext);
  const touched = useContext(WorldTouch);
  const root = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLSpanElement>(null);
  const castRef = useRef<HTMLDivElement>(null);
  const maker = useRef(make);
  const play = useRef<Play | null>(null);

  useEffect(() => {
    const base = root.current;
    const room = slot.current;
    const back = backRef.current?.getContext('2d');
    const front = frontRef.current?.getContext('2d');
    if (!entered || !base || !room || !back || !front) return;
    flashProof(back);
    flashProof(front);
    const actor = maker.current(still);
    play.current = actor;
    let stage: Stage | null = null;
    const light = (power: number) => {
      if (glowRef.current) glowRef.current.style.opacity = clamp(power).toFixed(3);
    };
    const measure = () => {
      const outer = base.getBoundingClientRect();
      const inner = room.getBoundingClientRect();
      if (!outer.width || !inner.width) return;
      const ratio = window.devicePixelRatio || 1;
      for (const [ink, sharpness] of [[back, BACK_SHARPNESS], [front, FRONT_SHARPNESS]] as const) {
        const scale = Math.min(sharpness, ratio);
        ink.canvas.width = Math.round(outer.width * scale);
        ink.canvas.height = Math.round(outer.height * scale);
        ink.setTransform(scale, 0, 0, scale, 0, 0);
        ink.lineCap = 'round';
        ink.lineJoin = 'round';
      }
      const top = inner.top - outer.top;
      stage = {
        width: outer.width, height: outer.height, back, front, top, light,
        x: inner.left - outer.left + inner.width / 2, y: top + inner.height / 2,
        bottom: top + inner.height, room: inner.height,
        unit: clamp(Math.min(inner.width / 393, inner.height / 420), 0.42, 1.3),
      };
      base.toggleAttribute('data-tight', stage.unit < TIGHT);
      actor.resize?.(stage);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(base);
    observer.observe(room);
    measure();
    let previous = 0;
    let clock = 0;
    let request = requestAnimationFrame(function paint(now) {
      request = requestAnimationFrame(paint);
      const dt = Math.min(0.05, previous ? Math.max(0, (now - previous) / 1000) : 0);
      previous = now;
      if (!stage) return;
      clock += dt;
      back.clearRect(0, 0, stage.width, stage.height);
      front.clearRect(0, 0, stage.width, stage.height);
      actor.frame(dt, clock, stage);
      castRef.current?.setAttribute('data-ready', '');
    });
    const canvases = [back.canvas, front.canvas];
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      actor.stop?.();
      play.current = null;
      for (const canvas of canvases) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, [entered, still, slot]);

  useEffect(() => {
    const base = root.current;
    if (!base) return;
    let id = -1;
    let from = { x: 0, y: 0 };
    let far = 0;
    const at = (event: PointerEvent) => {
      const { left, top } = base.getBoundingClientRect();
      return { x: event.clientX - left, y: event.clientY - top };
    };
    const down = (event: PointerEvent) => {
      if (event.button > 0 || id !== -1 || (event.target as Element).closest?.('[data-free]')) return;
      id = event.pointerId;
      from = at(event);
      far = 0;
      base.setPointerCapture(id);
      touched();
      play.current?.down?.(from);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== id) return;
      const now = at(event);
      far = Math.max(far, Math.hypot(now.x - from.x, now.y - from.y));
      play.current?.move?.(now);
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== id) return;
      id = -1;
      play.current?.up?.(at(event), event.type === 'pointerup' && far < TAP_SLOP);
    };
    base.addEventListener('pointerdown', down);
    base.addEventListener('pointermove', move);
    base.addEventListener('pointerup', up);
    base.addEventListener('pointercancel', up);
    return () => {
      base.removeEventListener('pointerdown', down);
      base.removeEventListener('pointermove', move);
      base.removeEventListener('pointerup', up);
      base.removeEventListener('pointercancel', up);
    };
  }, [touched]);

  return (
    <div ref={root} className={styles.world} data-mood={mood} data-full={full || undefined} role={role} aria-label={label}>
      <span ref={glowRef} className={styles.glow} />
      <canvas ref={backRef} className={styles.canvas} />
      <div ref={castRef} className={styles.cast}>{children}</div>
      <canvas ref={frontRef} className={styles.canvas} data-front />
      <span className={styles.hint} data-on={!!hint || undefined}>{hint}</span>
    </div>
  );
}
