import type { CSSProperties } from 'react';
import type { CompanionSpark } from '@/lib/companion/flight';
import { PropArt } from './CompanionProp';
import styles from './CompanionSparkle.module.css';

const INKS = ['#ffd449', '#ff8fb4', '#7fe3d6', '#b59bff'];
const HEART = 'M0 9C-15-2-9-13 0-6C9-13 15-2 0 9Z';

export function CompanionSparkle({ kind, x, y, unit, scale = 1, flip = false, onDone }: {
  kind: CompanionSpark;
  x: number;
  y: number;
  unit: number;
  scale?: number;
  flip?: boolean;
  onDone: () => void;
}) {
  if (kind === 'puff' || kind === 'plane') {
    return (
      <svg aria-hidden className={styles.gone} data-kind={kind} viewBox="0 0 200 200" fill="none"
        style={{ left: x - (unit * scale) / 2, top: y - unit * scale * 0.6, width: unit * scale, height: unit * scale, '--way': flip ? -1 : 1 } as CSSProperties}
        onAnimationEnd={(event) => { if (event.target === event.currentTarget) onDone(); }}>
        <g transform={flip ? 'translate(200 0) scale(-1 1)' : undefined}><PropArt name={kind} /></g>
      </svg>
    );
  }
  const big = kind === 'boom';
  const count = big ? 14 : 8;
  return (
    <svg aria-hidden className={styles.spark} data-kind={kind} viewBox="-100 -100 200 200"
      style={{ left: x, top: y, '--wide': `${unit * (big ? 4.4 : 2)}px` } as CSSProperties}
      onAnimationEnd={(event) => { if (event.target === event.currentTarget) onDone(); }}>
      {kind === 'zzz' ? (
        [0, 1].map((at) => (
          <g key={at} className={styles.zed} style={{ '--at': at } as CSSProperties}>
            <path transform={`translate(${at * 30} ${at * -26}) scale(${1 + at * 0.35})`} d="M-9-10H9L-9 10H9" fill="none" stroke="#0b0b0b" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
            <path transform={`translate(${at * 30} ${at * -26}) scale(${1 + at * 0.35})`} d="M-9-10H9L-9 10H9" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))
      ) : kind === 'heart' ? (
        [{ at: 0, s: 2 }, { at: 1, s: 1.2 }, { at: 2, s: 1 }].map(({ at, s }) => (
          <g key={at} className={styles.heart} style={{ '--at': at } as CSSProperties}>
            <path transform={`translate(${[0, -26, 24][at]} ${[0, 6, 12][at]}) scale(${s})`} d={HEART} fill="#ff7d95" stroke="#8c2f4b" strokeWidth={4 / s}
              strokeLinejoin="round" />
          </g>
        ))
      ) : (
        Array.from({ length: count }, (_, i) => (
          <g key={i} transform={`rotate(${(360 / count) * i})`}>
            <path className={styles.ray} d="M0-30V-88" pathLength="1" stroke={INKS[i % INKS.length]} strokeWidth={big ? 6 : 8} strokeLinecap="round" />
            {big && <circle className={styles.dot} cy="-92" r="4.5" fill={INKS[(i + 1) % INKS.length]} />}
          </g>
        ))
      )}
    </svg>
  );
}
