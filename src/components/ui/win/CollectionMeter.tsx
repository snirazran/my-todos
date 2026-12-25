'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import type { CollectionProgress } from './useCollectionProgress';
import styles from './Win.module.css';

const FILL_AFTER_MS = 520;
const MOST_PIPS = 12;

export function CollectionMeter({
  progress,
  shown,
  tone,
  className,
}: {
  progress: CollectionProgress;
  shown: boolean;
  tone: 'card' | 'water';
  className?: string;
}) {
  const { have, total, grew, label } = progress;
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    if (!shown) {
      setFilled(false);
      return;
    }
    const timer = window.setTimeout(() => setFilled(true), FILL_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [shown]);

  const before = grew ? have - 1 : have;
  const now = filled ? have : before;
  const complete = filled && have >= total;
  const pips = total <= MOST_PIPS;
  return (
    <div className={cn(styles.meter, className)} data-tone={tone} data-complete={complete || undefined}>
      <p className={styles.meterText}>
        <span className="truncate">{label}</span>
        <span key={now} className={cn('shrink-0 tabular-nums', filled && grew && styles.meterBump)}>
          {now} of {total}
        </span>
      </p>
      {pips ? (
        <span aria-hidden className={styles.pips}>
          {Array.from({ length: total }, (_, index) => (
            <i key={index} data-on={index < before || undefined} data-new={(filled && grew && index === have - 1) || undefined} />
          ))}
        </span>
      ) : (
        <span aria-hidden className={styles.track}>
          <i style={{ '--fill': Math.max(0.03, now / total) } as CSSProperties} />
        </span>
      )}
    </div>
  );
}
