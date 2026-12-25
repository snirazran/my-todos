'use client';

import { useEffect, useRef, type CSSProperties, type Ref } from 'react';
import { cn } from '@/lib/utils';
import { Candy } from './Candy';
import styles from './Candy.module.css';

const SPOTS = [
  [20.6, 79.6, 79], [50, 88.1, 10], [32.9, 88, 52], [67.1, 87.9, -4], [41.1, 76.4, -25],
  [58.7, 76.3, -40], [31.6, 64.9, -30], [49.8, 64.6, 45], [79.6, 79.2, -32], [68.4, 64.9, 45],
  [85.7, 67, -59], [14.4, 67.3, -74], [59.5, 53.1, 20], [40.4, 53, -30], [83.7, 53.9, -86],
  [74.1, 43, 66], [16.1, 54.2, -46], [25.6, 43.2, -19], [41.8, 39.4, -30], [59, 36.7, 38],
] as const;

const CANDY_WIDTH = 32.6;

export function jarSpots(have: number, need: number) {
  if (have <= 0) return 0;
  return Math.max(1, Math.min(SPOTS.length, Math.floor((have / Math.max(1, need)) * SPOTS.length)));
}

export function CandyJar({
  have,
  need,
  pour = false,
  lid = true,
  gulp = 0,
  className,
  ref,
}: {
  have: number;
  need: number;
  pour?: boolean;
  lid?: boolean;
  gulp?: number;
  className?: string;
  ref?: Ref<HTMLSpanElement>;
}) {
  const count = jarSpots(have, need);
  const settled = useRef(pour ? 0 : count);
  const from = settled.current;
  useEffect(() => {
    settled.current = count;
  }, [count]);

  return (
    <span ref={ref} aria-hidden className={cn(styles.jar, className)}>
      <span key={`body-${gulp}`} className={styles.body} data-gulp={gulp > 0 || undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/candy/jar.webp" alt="" draggable={false} className={styles.layer} />
      </span>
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
              '--turn': `${turn}deg`,
              '--wait': `${pour ? (index - from) * 55 : 0}ms`,
            } as CSSProperties}
          >
            <Candy index={index} size="100%" />
          </span>
        ))}
      </span>
      <svg viewBox="0 0 760 986" className={styles.layer} fill="none" stroke="#fff" strokeLinecap="round">
        <path d="M172 420C130 456 108 498 98 546" strokeWidth="30" opacity=".72" />
        <path d="M82 610V626" strokeWidth="24" opacity=".72" />
      </svg>
      {lid && (
        <span key={`lid-${gulp}`} className={styles.lid} data-gulp={gulp > 0 || undefined} data-jar-lid>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/candy/lid.webp" alt="" draggable={false} className={styles.layer} />
        </span>
      )}
    </span>
  );
}
