'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import styles from './LeapWorld.module.css';

export const LEAP_MOODS = ['morning', 'noon', 'golden', 'dusk', 'night'] as const;
export type LeapMood = (typeof LEAP_MOODS)[number];

export function leapMood(league: number): LeapMood {
  return LEAP_MOODS[Math.min(Math.max(0, league), LEAP_MOODS.length - 1)];
}

const FIREFLIES = [
  [8, 34, 5, 0, 5.6], [20, 62, 4, 1.4, 6.4], [34, 26, 4, 2.6, 5.2], [63, 30, 4, .8, 6.8],
  [81, 55, 5, 2.1, 5.9], [92, 24, 4, 3.3, 6.1], [73, 74, 4, 1.9, 7.2], [47, 82, 4, 2.9, 6.6],
];

const STARS = [
  [6, 18, 3], [14, 44, 2], [23, 9, 3], [31, 30, 2], [42, 13, 2], [55, 24, 3],
  [64, 7, 2], [72, 36, 3], [83, 14, 2], [90, 40, 3], [96, 22, 2], [36, 52, 2],
];

function useLayers(mood: LeapMood) {
  const [order, setOrder] = useState<LeapMood[]>([mood]);
  if (order[order.length - 1] === mood) return order;
  const next = [...order.filter((name) => name !== mood), mood];
  setOrder(next);
  return next;
}

export function LeapWorld({ mood, children, className, style, art = 'auto' }: {
  mood: LeapMood;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  art?: 'auto' | 'wide';
}) {
  const order = useLayers(mood);
  const at = LEAP_MOODS.indexOf(mood);
  return (
    <div className={cn(styles.world, className)} data-mood={mood} style={style}>
      <div aria-hidden className={styles.scenery} data-art={art}
        style={{ '--pan': (at - (LEAP_MOODS.length - 1) / 2) / (LEAP_MOODS.length - 1) } as CSSProperties}>
        {LEAP_MOODS.map((name, i) => {
          const layer = order.indexOf(name);
          if (layer < 0 && Math.abs(i - at) > 1) return null;
          return (
            <span key={name} className={styles.layer} data-sky={name} data-on={name === mood || undefined}
              style={{ zIndex: layer + 1 }}>
              <picture>
                {art === 'auto' && <source media="(max-aspect-ratio: 1/1)" srcSet={`/leap/scene/${name}-tall.webp`} />}
                <img src={`/leap/scene/${name}-wide.webp`} alt="" draggable={false} />
              </picture>
            </span>
          );
        })}
        <div className={styles.stars}>
          {STARS.map(([left, top, size], i) => (
            <i key={i} style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, animationDelay: `${-i * .7}s` }} />
          ))}
        </div>
        <div className={styles.fireflies}>
          {FIREFLIES.map(([left, top, size, delay, duration], i) => (
            <i key={i} className="leap-firefly" style={{
              left: `${left}%`, top: `${top}%`, width: size, height: size,
              animationDelay: `${delay}s`, animationDuration: `${duration}s`,
            }} />
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}
