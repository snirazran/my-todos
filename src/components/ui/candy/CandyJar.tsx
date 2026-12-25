'use client';

import { useEffect, useRef, type CSSProperties, type Ref } from 'react';
import { cn } from '@/lib/utils';
import { Candy } from './Candy';
import styles from './Candy.module.css';

const SPOTS = [
  [65.8, 88.6, 8], [42.5, 88.6, -15], [26.7, 85.5, 75], [78.7, 81, -18], [54.1, 79.8, 40],
  [38.1, 76.5, 35], [17.1, 75.4, -79], [66.8, 72.4, -30], [85.3, 69.1, -44], [49.8, 67.4, 5],
  [29.8, 65.4, 45], [14.1, 62.7, -53], [73.1, 60.5, 25], [41.4, 56.3, 50], [57.8, 56.2, 40],
  [18.5, 50.3, -26], [81.1, 49.6, -85], [33.3, 45.1, -40], [66, 45.1, 45], [49.5, 45.1, 25],
] as const;

const CANDY_WIDTH = 34.2;
const CANDY_HEIGHT = 27;
const MOUTH_Y = 26;
const POUR_FROM = -34;
export const POUR_STEP_MS = 60;
export const FALL_MS = 560;

const SQUASH: Keyframe[] = [
  { transform: 'none' },
  { transform: 'scale(1.06, 0.92)', offset: 0.28 },
  { transform: 'scale(0.98, 1.03)', offset: 0.62 },
  { transform: 'none' },
];

export function jarSpots(have: number, need: number) {
  if (have <= 0) return 0;
  return Math.max(1, Math.min(SPOTS.length, Math.floor((have / Math.max(1, need)) * SPOTS.length)));
}

export const landingTurn = (have: number, need: number) => SPOTS[Math.max(1, jarSpots(have, need)) - 1][2];

export function CandyJar({
  have,
  need,
  colors = [],
  pour = false,
  open = false,
  className,
  ref,
}: {
  have: number;
  need: number;
  colors?: readonly number[];
  pour?: boolean;
  open?: boolean;
  className?: string;
  ref?: Ref<HTMLSpanElement>;
}) {
  const count = jarSpots(have, need);
  const settled = useRef(pour ? 0 : count);
  const from = settled.current;
  useEffect(() => {
    if (count < settled.current) settled.current = count;
    const timer = window.setTimeout(() => {
      settled.current = count;
    }, FALL_MS + (pour ? count * POUR_STEP_MS : 0));
    return () => window.clearTimeout(timer);
  }, [count, pour]);

  const pot = useRef<HTMLSpanElement | null>(null);
  const wasOpen = useRef(open);
  useEffect(() => {
    const shut = wasOpen.current && !open;
    wasOpen.current = open;
    if (!shut || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    pot.current?.animate(SQUASH, { duration: 420, delay: 150, easing: 'ease-out' });
  }, [open]);

  return (
    <span ref={ref} aria-hidden className={cn(styles.jar, className)}>
      <span ref={pot} className={styles.pot}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/candy/jar.webp" alt="" draggable={false} className={styles.layer} />
        <span className={styles.glass}>
          {SPOTS.slice(0, count).map(([x, y, turn], index) => (
            <span
              key={index}
              className={styles.spot}
              data-fresh={index < from ? undefined : pour ? 'pour' : 'drop'}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                width: `${CANDY_WIDTH}%`,
                '--aside': `${((50 - x) / CANDY_WIDTH) * 100}%`,
                '--above': `${(((pour ? POUR_FROM : 4) - y) / CANDY_HEIGHT) * 100}%`,
                '--mouth': `${((MOUTH_Y - y) / CANDY_HEIGHT) * 100}%`,
                '--wait': `${pour ? (index - from) * POUR_STEP_MS : 0}ms`,
              } as CSSProperties}
            >
              <Candy index={colors[Math.floor((index * need) / SPOTS.length)] ?? index} size="100%" style={{ transform: `rotate(${turn}deg)` }} />
            </span>
          ))}
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/candy/rim.webp" alt="" draggable={false} className={styles.layer} />
        <svg viewBox="0 0 1024 1296" className={styles.layer} fill="none" stroke="#fff" strokeLinecap="round">
          <path d="M198 622C158 690 136 776 134 886" strokeWidth="46" opacity=".78" />
          <path d="M154 976C162 1010 178 1040 196 1062" strokeWidth="32" opacity=".78" />
        </svg>
        <span className={styles.lid} data-open={open || undefined} data-jar-lid>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/candy/lid.webp" alt="" draggable={false} className={styles.layer} />
        </span>
      </span>
    </span>
  );
}
