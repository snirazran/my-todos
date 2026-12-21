import { useLayoutEffect, useRef } from 'react';
import { RoomPuzzleIcon } from '@/components/room/RoomControls';
import styles from './GalaPuzzle.module.css';

export type PuzzleOrigin = { x: number; y: number; pending: number; slow?: boolean };

export function puzzleOrigin(slot: Element | null | undefined, pending: number, slow = false) {
  const rect = slot?.getBoundingClientRect();
  if (!rect?.width || !rect.height) return null;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, pending, slow };
}

const stars = [0.12, 0.22, 0.33, 0.42, 0.50, 0.58, 0.65, 0.72, 0.79];

export function PuzzleFlight({ origin, onLand }: {
  origin: PuzzleOrigin; onLand: (origin: PuzzleOrigin) => void;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const root = anchor.current;
    const piece = root?.firstElementChild;
    if (!root || !piece?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onLand(origin);
      return;
    }
    const target = root.getBoundingClientRect();
    const dx = Math.min(window.innerWidth - 24, Math.max(24, origin.x)) - target.left;
    const dy = Math.min(window.innerHeight - 24, Math.max(24, origin.y)) - target.top;
    const bend = Math.max(0, Math.min(112, Math.abs(dy) * .26, Math.min(origin.x, target.left) - 32));
    const duration = origin.slow ? 3000 : 900;
    const position = (time: number) => {
      const t = time * time * (3 - 2 * time);
      return `translate3d(${dx * (1 - t) - bend * 4 * t * (1 - t)}px, ${dy * (1 - t)}px, 0)`;
    };

    const flight = piece.animate(Array.from({ length: 49 }, (_, i) => {
      const time = i / 48;
      const arc = Math.sin(Math.PI * time);
      const scale = Math.min(1, .58 + time * 3.6) + .38 * arc;
      return {
        transform: `${position(time)} rotate(${-22 * Math.sin(2 * Math.PI * time)}deg) scale(${scale})`,
        opacity: Math.min(1, time * 12),
      };
    }), { duration, fill: 'both' });
    const trail = stars.map((time, i) => {
      const side = i % 2 ? -1 : 1;
      const at = position(time);
      return root.children[i + 1].animate([
        { transform: `${at} scale(.55)`, opacity: 0 },
        { transform: `${at} translateX(${side * 12}px) scale(1)`, opacity: 1, offset: .32 },
        { transform: `${at} translate(${side * 20}px, 12px) scale(.4)`, opacity: 0 },
      ], { duration: duration * .26, delay: time * duration });
    });
    flight.onfinish = () => onLand(origin);
    return () => {
      flight.onfinish = null;
      flight.cancel();
      trail.forEach(star => star.cancel());
    };
  }, [onLand, origin]);

  return (
    <span ref={anchor} className={styles.flight} aria-hidden>
      <RoomPuzzleIcon />
      {stars.map(time => <i key={time} />)}
    </span>
  );
}
