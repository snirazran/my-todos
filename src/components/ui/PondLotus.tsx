import styles from './PondLotus.module.css';

const TINTS = {
  pink: { line: '#63334a', back: '#ff87aa', light: '#ffb8cc', rear: '#ffa3be', side: '#ff83aa', front: '#ffd1d9', heart: '#ffc24f' },
  gold: { line: '#6b4212', back: '#ffc53d', light: '#ffe58c', rear: '#ffd45c', side: '#ffbe33', front: '#fff0b0', heart: '#ff9f43' },
  violet: { line: '#40316f', back: '#a98bf5', light: '#d3c3ff', rear: '#bda4fb', side: '#a386f2', front: '#e6dcff', heart: '#ffc24f' },
};

export type LotusTint = keyof typeof TINTS;

// Petals pivot at their shared base so the bud can bloom without moving the stem.
export function PondLotus({ open, tint = 'pink' }: { open: boolean; tint?: LotusTint }) {
  const { line, back, light, rear, side, front, heart } = TINTS[tint];
  return (
    <g data-open={open} stroke={line} strokeWidth="3.5">
      <path fill={back} d="M0 0Q-34-19 0-57Q34-19 0 0Z" />
      <path fill={light} d="M0-50Q-13-33-8-19Q-1-33 0-50" stroke="none" />
      <g className={styles.rear}>
        <path fill={rear} d="M0 0Q-35-1-35-42Q-6-37 0-9Q6-37 35-42Q35-1 0 0Z" />
        <ellipse cx="0" cy="-13" rx="17" ry="14" fill={heart} />
        <path stroke="#fff1a1" strokeWidth="5" d="M-8-19l3-2" />
      </g>
      <path className={styles.leftPetal} fill={side} d="M0 0Q-32 6-48-25Q-17-30 0 0Z" />
      <path className={styles.rightPetal} fill={side} d="M0 0Q32 6 48-25Q17-30 0 0Z" />
      <path fill={front} d="M0 2Q-19-7 0-20Q19-7 0 2Z" />
    </g>
  );
}
