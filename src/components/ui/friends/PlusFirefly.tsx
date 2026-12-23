'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { FrogHandle } from '@/components/ui/frog';
import { Firefly } from '@/components/ui/companion/Firefly';
import { CompanionFlight, type CompanionMood, type Stage } from '@/lib/companion/flight';
import { hasArrived, markArrived, perchOf, rememberPerch } from '@/lib/companion/presence';
import { useRiveIdlePause } from '@/lib/riveIdlePause';
import styles from './PlusFirefly.module.css';

const ARTBOARD = { width: 128, artWidth: 93, artTop: 66.4, artBottom: 117.75 };
const BODY_Y = 0.6;
const EDGE = 0.46;
const SURFACE_MS = 500;
const LATEST_START_MS = 1400;
const SETTLE_BY_MS = 6000;

export function PlusFirefly({ who, frogRef, width, left, right, roof = 0.6, scale: ratio = 0.38, perch, paused, halo }: {
  who: string;
  frogRef: RefObject<FrogHandle | null>;
  width: number;
  left: number;
  right: number;
  roof?: number;
  scale?: number;
  perch?: number;
  paused?: boolean;
  halo?: boolean;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const fly = useRef<HTMLSpanElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const turn = useRef<HTMLSpanElement>(null);
  const flight = useRef<CompanionFlight | null>(null);
  const [started, setStarted] = useState(false);
  const [flapping, setFlapping] = useState(true);
  const [mood, setMood] = useState<CompanionMood>('happy');
  const [waving, setWaving] = useState(false);
  const reduceMotion = !!useReducedMotion();
  const idle = useRiveIdlePause((s) => s.idle);
  const size = Math.round(width * ratio);
  const live = started && !paused && !idle && !reduceMotion;

  const paint = useCallback(() => {
    const now = flight.current;
    if (!now || !fly.current || !body.current || !turn.current) return;
    const { pos, front, depth, squash, tilt } = now;
    fly.current.style.zIndex = front ? '10' : '-1';
    fly.current.style.transform = `translate3d(${pos.x - size / 2}px, ${pos.y - size * BODY_Y}px, 0) scale(${depth})`;
    body.current.style.transform = `scale(${1 + squash * 0.14}, ${1 - squash * 0.2})`;
    turn.current.style.transform = `rotate(${tilt * now.turn + now.lean + now.roll}deg)`;
    turn.current.style.setProperty('--look', String(-now.turn));
    turn.current.style.setProperty('--look-y', String(now.lookUp));
    setFlapping(now.flapping);
    setMood(now.mood);
    setWaving(now.waving);
  }, [size]);

  useEffect(() => {
    const scale = width / ARTBOARD.width;
    const unit = ARTBOARD.artWidth * scale;
    const half = size * EDGE;
    const head = perch ?? ARTBOARD.artTop * scale;
    const stage: Stage = {
      x: width / 2,
      head,
      floor: ARTBOARD.artBottom * scale,
      unit,
      left: Math.max(left + half, width / 2 - unit),
      right: Math.min(right - half, width / 2 + unit),
      top: head - unit * roof,
    };
    let known = { x: NaN, at: 0, y: null as number | null };
    const surface = (x: number) => {
      if (perch !== undefined) return perch;
      const now = performance.now();
      if (Math.abs(known.x - x) < 1 && now - known.at < SURFACE_MS) return known.y;
      const rect = host.current?.getBoundingClientRect();
      const top = rect && frogRef.current?.topAt(rect.left + x);
      known = { x, at: now, y: rect && typeof top === 'number' ? top - rect.top : null };
      return known.y;
    };
    const mine = new CompanionFlight({
      size,
      stage: () => stage,
      surface,
      calm: () => false,
      talking: () => false,
      ready: () => true,
    });
    flight.current = mine;
    if (reduceMotion) {
      mine.settle();
      paint();
      setStarted(true);
      return;
    }
    const place = 'pond:' + who;
    if (!hasArrived(place)) {
      paint();
      const timer = window.setTimeout(() => {
        markArrived(place);
        setStarted(true);
      }, Math.random() * LATEST_START_MS);
      return () => {
        window.clearTimeout(timer);
        rememberPerch(who, mine.perch);
      };
    }
    let frame = 0;
    const since = performance.now();
    const rest = () => {
      known = { x: NaN, at: 0, y: null };
      if (surface(width / 2) === null && performance.now() - since < SETTLE_BY_MS) {
        frame = requestAnimationFrame(rest);
        return;
      }
      mine.rest(perchOf(who));
      paint();
      setStarted(true);
    };
    rest();
    return () => {
      cancelAnimationFrame(frame);
      rememberPerch(who, mine.perch);
    };
  }, [who, frogRef, width, left, right, perch, size, reduceMotion, paint]);

  useEffect(() => {
    if (!live) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      flight.current?.step((now - last) / 1000);
      last = now;
      paint();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [live, paint]);

  return (
    <span ref={host} aria-hidden className="pointer-events-none absolute inset-0">
      <span ref={fly} className={styles.fly} data-shown={started || undefined} style={{ width: size, height: size }}>
        <span ref={body} className={styles.body}>
          <span ref={turn} className={styles.turn}>
            <Firefly size={size} mood={mood} flapping={flapping && !reduceMotion} paused={!live} halo={halo} waving={waving} />
          </span>
        </span>
      </span>
    </span>
  );
}
