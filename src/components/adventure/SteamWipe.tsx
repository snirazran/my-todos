'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import styles from './SteamWipe.module.css';

const COLUMNS = 3;
const ROWS = 5;
const PUFF_MS = 420;
const COLUMN_GAP_MS = 90;
const JITTER_MS = 60;
const SPREAD_MS = (COLUMNS - 1) * COLUMN_GAP_MS + JITTER_MS;
const COVER_MS = 520;
const CLEAR_MS = 600;
const TOTAL_MS = CLEAR_MS + SPREAD_MS + PUFF_MS;

const PUFFS = Array.from({ length: COLUMNS * ROWS }, (_, i) => {
  const column = i % COLUMNS;
  const row = Math.floor(i / COLUMNS);
  const late = ((i * 7) % 5) / 4;
  return {
    left: `${((column + 0.5) / COLUMNS) * 100 + (row % 2 ? 5 : -5)}%`,
    top: `${((row + 0.5) / ROWS) * 100}%`,
    delay: Math.round(column * COLUMN_GAP_MS + late * JITTER_MS),
  };
});

export function SteamWipe({
  className,
  style,
  onCovered,
  onDone,
}: {
  className?: string;
  style?: CSSProperties;
  onCovered: () => void;
  onDone: () => void;
}) {
  const calls = useRef({ onCovered, onDone });
  useEffect(() => {
    calls.current = { onCovered, onDone };
  }, [onCovered, onDone]);

  useEffect(() => {
    const covered = window.setTimeout(() => calls.current.onCovered(), COVER_MS);
    const done = window.setTimeout(() => calls.current.onDone(), TOTAL_MS + 40);
    return () => {
      window.clearTimeout(covered);
      window.clearTimeout(done);
    };
  }, []);

  return (
    <div aria-hidden className={cn(styles.wipe, className)} style={style}>
      <span className={styles.fill} style={{ animationDuration: `${TOTAL_MS}ms` }} />
      {PUFFS.map((puff, i) => (
        <span
          key={i}
          className={styles.puff}
          style={{
            left: puff.left,
            top: puff.top,
            animationDuration: `${PUFF_MS}ms`,
            animationDelay: `${puff.delay}ms, ${CLEAR_MS + puff.delay}ms`,
          }}
        />
      ))}
    </div>
  );
}
