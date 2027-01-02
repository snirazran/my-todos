/* eslint-disable @next/next/no-img-element */
import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { POND_PADS, type Pad } from './pondPads';
import styles from './Lake.module.css';

export const LAKE_SRC = '/lake/scene.webp';
export const PAD_SRC = '/lake/pad-green.webp';
export const PAD_GOLD_SRC = '/lake/pad-gold.webp';
export const WIDE_LAKE = styles.wide;
export const WATER = '#46d0e3';
const LOTUS_SRC = '/lake/lotus.webp';
const SHORE = 0.3126;

const CLOUDS = [
  { src: '/lake/cloud-1.webp', left: 4.9, top: 10.6, width: 22.8, most: 190, time: 53 },
  { src: '/lake/cloud-2.webp', left: 57.3, top: 24, width: 13.1, most: 100, time: 37 },
  { src: '/lake/cloud-3.webp', left: 76.8, top: 24.6, width: 19.6, most: 160, time: 67 },
];

type Flower = { x: number; y: number; w: number };
const LOTUSES: Flower[] = [
  { x: 90.3, y: 38.3, w: 7.1 },
  { x: 6.6, y: 40.4, w: 7.3 },
  { x: 10.6, y: 74.2, w: 12.1 },
  { x: 89.2, y: 75.2, w: 8.6 },
];

const GLINTS = [
  { x: 24, y: 20, w: 34, delay: 0 },
  { x: 62, y: 13, w: 26, delay: -1.3 },
  { x: 47, y: 38, w: 30, delay: -2.4 },
  { x: 7, y: 55, w: 40, delay: -0.7 },
  { x: 90, y: 60, w: 44, delay: -3.1 },
  { x: 30, y: 78, w: 46, delay: -1.9 },
  { x: 70, y: 83, w: 38, delay: -2.8 },
  { x: 48, y: 95, w: 50, delay: -0.4 },
  { x: 14, y: 93, w: 36, delay: -3.5 },
];

const STARS = [
  { x: 18, y: 32, size: 0.075, time: 1.6, delay: 0 },
  { x: 80, y: 24, size: 0.06, time: 1.3, delay: -0.9 },
  { x: 90, y: 58, size: 0.07, time: 1.9, delay: -0.4 },
  { x: 32, y: 84, size: 0.055, time: 1.4, delay: -1.1 },
  { x: 66, y: 88, size: 0.065, time: 2, delay: -1.5 },
];

export function Clouds({ paused }: { paused?: boolean }) {
  return (
    <span aria-hidden className={cn(styles.sky, paused && styles.still)}>
      {CLOUDS.map(({ src, left, top, width, most, time }) => (
        <span key={src} className={styles.drift} style={{
          top: top + '%', '--at': left + '%', '--w': width + '%', '--most': most + 'px', '--time': time + 's', '--from': (left + width) / (100 + width),
        } as CSSProperties}>
          <img src={src} alt="" draggable={false} className={styles.cloud} />
        </span>
      ))}
    </span>
  );
}

export function LakeBackdrop({ paused, className }: { paused?: boolean; className?: string }) {
  return (
    <span aria-hidden className={className}>
      <span className={styles.back} />
      <span className={cn(styles.glints, paused && styles.still)}>
        {GLINTS.map(({ x, y, w, delay }) => (
          <span key={x} className={styles.glint} style={{ left: x + '%', top: y + '%', width: w, height: w * 0.13, animationDelay: delay + 's' }} />
        ))}
      </span>
      <Clouds paused={paused} />
    </span>
  );
}

export function Lotuses({ at = LOTUSES, paused }: { at?: Flower[]; paused?: boolean }) {
  return at.map(({ x, y, w }, i) => (
    <span key={i} aria-hidden className={cn(styles.lotus, paused && styles.still)} style={{ left: x + '%', top: y + '%', width: w + '%' }}>
      <img src={LOTUS_SRC} alt="" draggable={false} style={{ animationDelay: i * -0.8 + 's' }} />
    </span>
  ));
}

export function LakePads({ pads = POND_PADS }: { pads?: Pad[] }) {
  return pads.map(({ leaf }) => (
    <span key={leaf.x} aria-hidden className={styles.leaf} style={{ left: leaf.x + '%', top: leaf.y + '%', width: leaf.w + '%' }}>
      <span className={styles.padShade} />
      <img src={PAD_SRC} alt="" draggable={false} className="relative block w-full max-w-none" />
    </span>
  ));
}

export function FrogShade({ landsAfter }: { landsAfter?: number }) {
  return (
    <span aria-hidden className={cn(styles.frogShade, landsAfter !== undefined && styles.landing)}
      style={landsAfter === undefined ? undefined : { animationDelay: landsAfter + 'ms' }} />
  );
}

export function LakeArt({ pads, paused }: { pads?: Pad[]; paused?: boolean }) {
  return (
    <span aria-hidden className="absolute inset-0 select-none" style={{ '--shore': SHORE * 100 + '%' } as CSSProperties}>
      <img src={LAKE_SRC} alt="" draggable={false} className="absolute inset-0 size-full max-w-none" />
      <Clouds paused={paused} />
      <Lotuses paused={paused} />
      <LakePads pads={pads} />
    </span>
  );
}

function GoldStars() {
  return STARS.map(({ x, y, size, time, delay }) => (
    <svg key={x} viewBox="-10 -10 20 20" fill="currentColor" className={styles.star}
      style={{ left: x + '%', top: y + '%', width: size * 100 + '%', animationDuration: time + 's', animationDelay: delay + 's' }}>
      <path d="M0-10Q1.4-1.4 10 0Q1.4 1.4 0 10Q-1.4 1.4-10 0Q-1.4-1.4 0-10" />
    </svg>
  ));
}

export function PadSeat({ pad, gold, paused, className, children }: { pad: Pad; gold?: boolean; paused?: boolean; className?: string; children?: ReactNode }) {
  const delay = { animationDelay: pad.delay + 's' };
  return (
    <div className={cn('pointer-events-none absolute', gold && styles.gold, paused && styles.still, className)} style={{
      '--x': pad.leaf.x + '%', '--y': pad.leaf.y + '%', '--sx': pad.spread.x + '%', '--sy': pad.spread.y + '%',
      '--leaf': `calc(var(--unit) * ${pad.leaf.w / 100})`, zIndex: Math.round(pad.y),
    } as CSSProperties}>
      <span aria-hidden className={styles.ring} style={{ ...delay, width: 'var(--leaf)', height: 'calc(var(--leaf) * .356)' }} />
      <span aria-hidden className={styles.leaf} style={{ width: 'var(--leaf)' }}>
        <span className={styles.padShade} style={delay} />
      </span>
      <div className={styles.bob} style={delay}>
        <span aria-hidden className={styles.pad} style={{ width: 'var(--leaf)' }}>
          <img src={gold ? PAD_GOLD_SRC : PAD_SRC} alt="" draggable={false} className="block w-full max-w-none" />
          {gold && <GoldStars />}
        </span>
        {children}
      </div>
    </div>
  );
}
