import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import styles from './LeapWorld.module.css';

export const LEAP_MOODS = ['morning', 'noon', 'golden', 'dusk', 'night'] as const;
export type LeapMood = (typeof LEAP_MOODS)[number];

export function leapMood(league: number): LeapMood {
  return LEAP_MOODS[Math.min(Math.max(0, league), LEAP_MOODS.length - 1)];
}

const FIREFLIES = [
  [8, 34, 5, 0, 5.6], [20, 62, 4, 1.4, 6.4], [34, 26, 4, 2.6, 5.2], [63, 30, 4, .8, 6.8],
  [81, 55, 5, 2.1, 5.9], [92, 24, 4, 3.3, 6.1], [73, 74, 4, 1.9, 7.2], [47, 82, 4, 2.9, 6.6],
];

const STARS = [
  [6, 18, 3], [14, 44, 2], [23, 9, 3], [31, 30, 2], [42, 13, 2], [55, 24, 3],
  [64, 7, 2], [72, 36, 3], [83, 14, 2], [90, 40, 3], [96, 22, 2], [49, 47, 2],
];

function Cloud({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 110 40" className={cn(styles.cloud, className)}>
      <path d="M4 36q7-13 24-10a25 25 0 0 1 46 5q14-5 30 7H4Z" />
    </svg>
  );
}

function Reeds({ right = false }: { right?: boolean }) {
  return (
    <svg viewBox="0 0 96 170" className={cn(styles.reeds, right && styles.reedsRight)}>
      <g className={styles.sway}>
        <path d="M4 168Q6 72 46 38Q22 88 22 128Q36 98 70 94Q36 118 24 168Z" />
        <path d="M0 168V28Q18 82 12 168Z" />
        <path className={styles.stem} d="M14 166Q34 84 30 34M24 166Q48 112 56 70" />
        <path className={styles.seed} d="M30 40L28 14M55 74l6-22" />
      </g>
      <ellipse className={styles.reedWake} cx="26" cy="165" rx="44" ry="5" />
    </svg>
  );
}

export function LeapWorld({
  mood,
  children,
  className,
  style,
  calm = false,
}: {
  mood: LeapMood;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  calm?: boolean;
}) {
  return (
    <div className={cn(styles.world, className)} data-mood={mood} data-calm={calm || undefined} style={style}>
      <div aria-hidden className={styles.scenery}>
        <div className={styles.sky}>
          {LEAP_MOODS.map((name) => <span key={name} data-sky={name} />)}
        </div>
        <div className={styles.heavens}>
          <div className={styles.stars}>
            {STARS.map(([left, top, size], i) => (
              <i key={i} style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, animationDelay: `${-i * .7}s` }} />
            ))}
          </div>
          <span className={styles.sun} />
          <svg viewBox="0 0 120 120" className={styles.moon}>
            <circle cx="60" cy="60" r="58" opacity=".1" /><circle cx="60" cy="60" r="44" opacity=".14" />
            <path d="M68 29a33 33 0 1 0 22 46A33 33 0 0 1 68 29Z" />
          </svg>
          <Cloud className={styles.cloudLeft} />
          <Cloud className={styles.cloudRight} />
        </div>
        <svg className={styles.hills} viewBox="0 0 440 100" preserveAspectRatio="none">
          <path className={styles.far} d="M0 32Q78 15 139 58T270 66Q366 8 440 32V100H0Z" />
          <path className={styles.near} d="M0 54C93 42 126 98 262 76S370 46 440 56V100H0Z" />
        </svg>
        <div className={styles.lake}>
          <span className={styles.depth} />
          <span className={styles.sheen} />
          <svg className={styles.glints} viewBox="0 0 440 300">
            <g><path d="M42 26h50m-25 12h18m246-18h41m-15 11h28" /></g>
            <g><path d="M9 104h44m324 16h39m-86 26h32M55 162h39" /></g>
            <g><path d="M24 226h32m330-12h30M120 262h26m150 8h34" /></g>
          </svg>
        </div>
        <Reeds /><Reeds right />
        <div className={styles.fireflies}>
          {FIREFLIES.map(([left, top, size, delay, duration], i) => (
            <i key={i} className="leap-firefly" style={{
              left: `${left}%`, top: `${top}%`, width: size, height: size,
              animationDelay: `${delay}s`, animationDuration: `${duration}s`,
            }} />
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}
