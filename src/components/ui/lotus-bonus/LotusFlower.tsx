import type { CSSProperties } from 'react';
import styles from './LotusBonus.module.css';

type Pose = [angle: number, scaleX: number, scaleY: number];
type Petal = { length: number; width: number; closed: Pose; open: Pose; shade: 'back' | 'mid' | 'front'; folds?: boolean };

const BEHIND: Petal[] = [
  { length: 132, width: 33, closed: [-11, 0.8, 0.94], open: [-60, 1, 1], shade: 'back' },
  { length: 132, width: 33, closed: [11, 0.8, 0.94], open: [60, 1, 1], shade: 'back' },
  { length: 146, width: 35, closed: [-6, 0.8, 0.96], open: [-31, 1, 1], shade: 'back' },
  { length: 146, width: 35, closed: [6, 0.8, 0.96], open: [31, 1, 1], shade: 'back' },
  { length: 154, width: 37, closed: [0, 0.9, 0.98], open: [0, 1, 1], shade: 'mid' },
];

const AHEAD: Petal[] = [
  { length: 122, width: 34, closed: [-17, 0.92, 1.02], open: [-82, 1, 0.98], shade: 'mid' },
  { length: 122, width: 34, closed: [17, 0.92, 1.02], open: [82, 1, 0.98], shade: 'mid' },
  { length: 124, width: 37, closed: [-9, 1, 1.06], open: [-62, 1.08, 0.7], shade: 'front' },
  { length: 124, width: 37, closed: [9, 1, 1.06], open: [62, 1.08, 0.7], shade: 'front' },
  { length: 122, width: 40, closed: [0, 1, 1.05], open: [0, 1.1, -0.27], shade: 'front', folds: true },
];

const STAMENS = [-34, -21, -8, 8, 21, 34];

const round = (value: number) => Math.round(value * 100) / 100;

function petalPath(length: number, width: number) {
  return `M0 4C${-width * 1.15} ${round(-length * 0.16)} ${-width * 1.1} ${round(-length * 0.66)} 0 ${-length}C${width * 1.1} ${round(-length * 0.66)} ${width * 1.15} ${round(-length * 0.16)} 0 4Z`;
}

function sheenPath(length: number, width: number) {
  return `M0 ${round(-length * 0.9)}C${round(-width * 0.72)} ${round(-length * 0.62)} ${round(-width * 0.7)} ${round(-length * 0.34)} ${round(-width * 0.42)} ${round(-length * 0.18)}C${round(-width * 0.4)} ${round(-length * 0.42)} ${round(-width * 0.28)} ${round(-length * 0.66)} 0 ${round(-length * 0.9)}Z`;
}

function Petals({ petals, open }: { petals: Petal[]; open: number }) {
  return petals.map((petal, index) => {
    const amount = petal.folds ? open * open : open;
    const [angle, scaleX, scaleY] = petal.closed.map(
      (value, part) => value + (petal.open[part] - value) * amount,
    );
    return (
      <g
        key={index}
        className={styles.petal}
        style={{ transform: `rotate(${round(angle)}deg) scale(${round(scaleX)}, ${round(scaleY)})` }}
      >
        <path
          className={styles[petal.shade]}
          d={petalPath(petal.length, petal.width)}
          vectorEffect="non-scaling-stroke"
        />
        <path className={styles.sheen} d={sheenPath(petal.length, petal.width)} />
      </g>
    );
  });
}

export function LotusFlower({ open, part = 'all' }: { open: number; part?: 'all' | 'behind' | 'ahead' }) {
  if (part === 'ahead') {
    return (
      <g strokeLinecap="round" strokeLinejoin="round">
        <Petals petals={AHEAD} open={open} />
      </g>
    );
  }
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <Petals petals={BEHIND} open={open} />
      <g className={styles.heart} style={{ '--heart': round(0.3 + open * 0.7) } as CSSProperties}>
        {STAMENS.map((angle) => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M0-16V-66" className={styles.stamen} />
            <circle cy="-68" r="5.5" className={styles.pollen} />
          </g>
        ))}
        <ellipse cy="-36" rx="29" ry="22" className={styles.pod} />
        <path d="M-15-45q5-7 14-8" className={styles.podShine} />
      </g>
      {part === 'all' && <Petals petals={AHEAD} open={open} />}
    </g>
  );
}
