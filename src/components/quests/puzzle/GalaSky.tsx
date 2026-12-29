import type { CSSProperties, ReactNode } from 'react';
import { PUZZLE_FROG_BLEED } from '@/lib/quests/puzzleEvent';
import { usePuzzleEvent } from './PuzzleEventContext';
import styles from './Puzzle.module.css';

const STARS = [
  [7, 9, 1], [18, 22, .6], [31, 6, .7], [46, 15, 1.1], [63, 8, .6], [78, 20, .9], [92, 12, .7],
  [11, 41, .8], [88, 38, 1.1], [95, 57, .6], [5, 63, 1], [16, 80, .6], [83, 74, .8], [70, 90, .6], [35, 93, .8],
];

const BURSTS = [
  { x: 17, y: 9, size: 130, color: '#ffd25e', delay: 0 },
  { x: 82, y: 11, size: 142, color: '#ff8db4', delay: .5 },
  { x: 50, y: 6, size: 100, color: '#7fdcff', delay: 1.1 },
  { x: 5, y: 47, size: 100, color: '#c4f088', delay: 1.6 },
  { x: 96, y: 44, size: 112, color: '#ffd25e', delay: 2.1 },
];

const RAYS = Array.from({ length: 16 }, (_, i) => ({ angle: i * 22.5, reach: i % 2 ? 37 : 46 }));

export function Fireworks() {
  return (
    <div aria-hidden className={styles.fireworks}>
      {BURSTS.map(({ x, y, size, color, delay }) => (
        <svg key={`${x}-${y}`} viewBox="-50 -50 100 100" stroke={color} fill={color} strokeLinecap="round"
          style={{ left: `${x}%`, top: `${y}%`, width: size, '--delay': `${delay}s` } as CSSProperties}>
          {RAYS.map(({ angle, reach }) => (
            <g key={angle} transform={`rotate(${angle})`}>
              <path d={`M0-17V-${reach}`} strokeWidth="2.6" />
              <circle cy={-reach} r="3.2" stroke="none" fill={reach > 40 ? color : '#fff6d8'} />
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}

export function GalaSky({ party = false }: { party?: boolean }) {
  return (
    <div aria-hidden className={styles.sky}>
      {STARS.map(([x, y, scale], i) => (
        <i key={i} style={{ left: `${x}%`, top: `${y}%`, scale: `${scale}`, animationDelay: `${(i * 0.7) % 3.4}s` }} />
      ))}
      {party && <Fireworks />}
    </div>
  );
}

export function FrogStill({ children, className }: { children?: ReactNode; className?: string }) {
  const { picture, url } = usePuzzleEvent();
  return (
    <span className={className} style={{ '--bleed': picture ? PUZZLE_FROG_BLEED : 0 } as CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url('frog')} alt="" draggable={false} className={styles.still} />
      {children}
    </span>
  );
}

export function GalaFrog({ className = '' }: { className?: string }) {
  const { picture } = usePuzzleEvent();
  return (
    <div className={`${styles.frog} ${className}`} role="img" aria-label="Your frog wearing the prize">
      <FrogStill className={styles.frogArt}>
        {!picture && <>
          <i className={styles.sparkler} />
          <i className={styles.hatStar} />
        </>}
      </FrogStill>
    </div>
  );
}
