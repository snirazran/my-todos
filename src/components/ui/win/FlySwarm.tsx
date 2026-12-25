import type { CSSProperties } from 'react';
import { FlyMark } from '@/components/ui/FlyAmount';
import styles from './Win.module.css';

const MOST_FLIES = 12;
const SWARM = [5, 6, 5];
const SWARM_SIZES = [46, 40, 51, 42, 48];
const ROWS: number[][] = [[1], [2], [2, 1], [2, 2], [3, 2], [3, 3], [2, 3, 2], [3, 2, 3], [3, 3, 3], [3, 4, 3], [4, 3, 4], [4, 4, 4]];
const WIDE = 248;
const TALL = 176;
const NUDGE = [
  { x: -3, y: 4 }, { x: 4, y: -5 }, { x: -2, y: -3 }, { x: 3, y: 5 }, { x: -4, y: 1 }, { x: 2, y: -4 }, { x: 0, y: 5 },
];

function flySpots(count: number) {
  const many = count > MOST_FLIES;
  const rows = many ? SWARM : ROWS[Math.max(1, count) - 1];
  const most = Math.max(...rows);
  const across = many ? 40 : WIDE / Math.max(most, 2);
  const down = many ? 55 : Math.min(TALL / rows.length, across * 1.05);
  const even = rows.length > 1 && rows.every((row) => row === most);
  const size = Math.round(Math.min(count === 1 ? 104 : 80, across * 0.76, down * 0.8));
  let at = 0;
  return rows.flatMap((row, line) => Array.from({ length: row }, (_, place) => {
    const nudge = NUDGE[at % NUDGE.length];
    const loose = count < 3 ? 0 : across / 80;
    const shift = even ? (line % 2 ? 1 : -1) * across * 0.12 : 0;
    const spot = {
      x: Math.round((place - (row - 1) / 2) * across + shift + nudge.x * loose),
      y: Math.round((line - (rows.length - 1) / 2) * down + nudge.y * loose + (count === 2 ? (place ? -12 : 12) : 0)),
      size: many ? SWARM_SIZES[at % SWARM_SIZES.length] : size,
    };
    at += 1;
    return spot;
  }));
}

export function FlySwarm({ amount }: { amount: string }) {
  const count = Number.parseInt(amount, 10) || 1;
  return (
    <span className={styles.swarm}>
      {flySpots(count).map(({ x, y, size }, at) => (
        <span key={at} className={styles.flySpot} style={{ left: x - size / 2, top: y - size / 2, '--i': at } as CSSProperties}>
          <FlyMark size={size} alwaysPlay className="dark:brightness-100" />
        </span>
      ))}
    </span>
  );
}
