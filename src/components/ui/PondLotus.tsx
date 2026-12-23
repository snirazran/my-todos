import type { CSSProperties } from 'react';
import styles from './PondLotus.module.css';

// Petals pivot at their shared base so the bud can bloom without moving the stem.
export function PondLotus({ open }: { open: boolean | number }) {
  return (
    <g style={{ '--open': Number(open) } as CSSProperties} stroke="#63334a" strokeWidth="3.5">
      <path fill="#ff87aa" d="M0 0Q-34-19 0-57Q34-19 0 0Z" />
      <path fill="#ffb8cc" d="M0-50Q-13-33-8-19Q-1-33 0-50" stroke="none" />
      <g className={styles.rear}>
        <path fill="#ffa3be" d="M0 0Q-35-1-35-42Q-6-37 0-9Q6-37 35-42Q35-1 0 0Z" />
        <ellipse cx="0" cy="-13" rx="17" ry="14" fill="#ffc24f" />
        <path stroke="#fff1a1" strokeWidth="5" d="M-8-19l3-2" />
      </g>
      <path className={styles.leftPetal} fill="#ff83aa" d="M0 0Q-32 6-48-25Q-17-30 0 0Z" />
      <path className={styles.rightPetal} fill="#ff83aa" d="M0 0Q32 6 48-25Q17-30 0 0Z" />
      <path fill="#ffd1d9" d="M0 2Q-19-7 0-20Q19-7 0 2Z" />
    </g>
  );
}
