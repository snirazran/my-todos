'use client';

import { useEffect, useRef, type CSSProperties, type Ref } from 'react';
import { cn } from '@/lib/utils';
import { Candy } from './Candy';
import styles from './Candy.module.css';

const SPOTS = [
  [48.5, 88.3, -15], [31.8, 88, 66], [65.8, 88.3, 8], [40, 76.6, -45], [56.8, 76.9, 35],
  [48.8, 64.8, -30], [19.8, 78.7, -87], [79.2, 79.9, -20], [31.5, 65, -5], [34.1, 51.6, 15],
  [70, 68.8, -30], [14.5, 65.9, -59], [85.5, 63.5, -56], [65.6, 55.9, 35], [17.5, 52.6, -31],
  [50.8, 49.3, -35], [81.2, 50.5, -83], [35.7, 38.2, 11], [67.6, 42.4, 40], [52.6, 35.9, 39],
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

export function CandyJar({
  have,
  need,
  pour = false,
  open = false,
  className,
  ref,
}: {
  have: number;
  need: number;
  pour?: boolean;
  open?: boolean;
  className?: string;
  ref?: Ref<HTMLSpanElement>;
}) {
  const count = jarSpots(have, need);
  const settled = useRef(pour ? 0 : count);
  const from = settled.current;
  useEffect(() => {
    settled.current = count;
  }, [count]);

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
              data-fresh={index >= from || undefined}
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
              <Candy index={index} size="100%" style={{ transform: `rotate(${turn}deg)` }} />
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
