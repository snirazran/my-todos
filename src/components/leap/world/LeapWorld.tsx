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

const TALL_ART = {
  auto: '(max-aspect-ratio: 1/1)',
  framed: '(max-aspect-ratio: 1/1), (min-width: 768px) and (min-height: 540px)',
};

const GLINTS = [
  [12, 31, 46], [70, 27, 58], [40, 36, 34], [84, 44, 40], [6, 53, 54], [58, 62, 38], [24, 70, 44], [78, 73, 52],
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
  art?: 'auto' | 'wide' | 'framed';
}) {
  const order = useLayers(mood);
  const at = LEAP_MOODS.indexOf(mood);
  return (
    <div className={cn(styles.world, className)} data-mood={mood} style={style}>
      <div aria-hidden className={styles.scenery}
        style={{ '--pan': (at - (LEAP_MOODS.length - 1) / 2) / (LEAP_MOODS.length - 1) } as CSSProperties}>
        {LEAP_MOODS.map((name, i) => {
          const layer = order.indexOf(name);
          if (layer < 0 && Math.abs(i - at) > 1) return null;
          return (
            <span key={name} className={styles.layer} data-water={name} data-on={name === mood || undefined}
              style={{ zIndex: layer + 1 }}>
              <picture>
                {art !== 'wide' && <source media={TALL_ART[art]} srcSet={`/leap/water/${name}-tall.webp`} />}
                <img src={`/leap/water/${name}-wide.webp`} alt="" draggable={false} />
              </picture>
            </span>
          );
        })}
        <div className={styles.glints}>
          {GLINTS.map(([left, top, width], i) => (
            <i key={i} style={{ left: `${left}%`, top: `${top}%`, width, animationDelay: `${-i * 1.3}s` }} />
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
