import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import type { Pad } from './pondPads';
import styles from './PlusPad.module.css';

const LIGHTS = [
  { x: 6, y: 30, size: 4, delay: 0, sway: 8 },
  { x: 90, y: 22, size: 5, delay: -1.7, sway: -9 },
  { x: 20, y: 4, size: 3, delay: -3.1, sway: -6 },
  { x: 78, y: -4, size: 3.5, delay: -4.2, sway: 7 },
  { x: 97, y: 58, size: 3, delay: -2.4, sway: 6 },
];

export function PlusLights({ lift, paused, className }: { lift: number; paused?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn('pointer-events-none absolute inset-0', paused && styles.still, className)}>
      {LIGHTS.map(({ x, y, size, delay, sway }) => (
        <span key={x} className={styles.light} style={{
          left: x + '%', top: y + '%', width: size, height: size, animationDelay: delay + 's', '--sway': sway + 'px', '--lift': lift + 'px',
        } as CSSProperties} />
      ))}
    </span>
  );
}

export function PlusPad({ pad, sceneWidth, paused, lotusSide = 'left' }: { pad: Pad; sceneWidth: number; paused?: boolean; lotusSide?: 'left' | 'right' }) {
  const { x, y, w, h } = pad.leaf;
  const lotus = pad.lotus ?? { x: -7, y: -9 };
  return (
    <span aria-hidden className={cn('pointer-events-none absolute', paused && styles.still)}
      style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%' }}>
      <span className={styles.halo} />
      <span className={styles.lotus} style={{ [lotusSide]: lotus.x + '%', top: lotus.y + '%' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pond/lotus.webp" alt="" draggable={false} className={styles.reflection} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pond/lotus.webp" alt="" draggable={false} className={styles.flower} />
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/pond/pad-gold.webp" alt="" draggable={false} className={styles.pad} />
      <PlusLights lift={sceneWidth * w * 0.0022} paused={paused} />
    </span>
  );
}
