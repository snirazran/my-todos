import type { CSSProperties, ReactNode, Ref } from 'react';
import { LotusFlower } from '@/components/ui/lotus-bonus/LotusFlower';
import { PondLotus } from '@/components/ui/PondLotus';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import styles from './TradePond.module.css';

const LOTUS_VIEW = '-170 -190 340 260';

const WAVES = [
  { left: 5, top: 30, width: 34 },
  { left: 14, top: 58, width: 20 },
  { left: 80, top: 26, width: 24 },
  { left: 87, top: 52, width: 36 },
  { left: 72, top: 66, width: 16 },
  { left: 24, top: 40, width: 14 },
];

export function PondBackdrop({ rarity, rarities }: { rarity: Rarity; rarities: Rarity[] }) {
  return (
    <span aria-hidden className={styles.backdrop}>
      {rarities.map((name) => (
        <span key={name} data-rarity={name} data-on={name === rarity || undefined} className={styles.water} />
      ))}
      {WAVES.map((wave, index) => (
        <i
          key={index}
          className={styles.wave}
          style={{
            left: `${wave.left}%`,
            top: `${wave.top}%`,
            width: wave.width,
            animationDelay: `${index * -1.3}s`,
          }}
        />
      ))}
    </span>
  );
}

export function PondDecor({ open, className, style }: { open: boolean; className?: string; style?: CSSProperties }) {
  return (
    <span aria-hidden className={cn(styles.decor, className)} style={style}>
      <svg viewBox="-70 -66 140 88" stroke="#224735" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cy="3" rx="68" ry="17" className={styles.puddle} stroke="none" />
        <path fill="#5a9d42" d="M-56 0C-56 18-24 20 4 19L8 12L18 18C44 16 57 12 57 0Z" />
        <path fill="#88ce5c" d="M-13 12C-77 9-68-17-4-16C68-16 76 11 5 13L-3 6Z" />
        <g className={styles.decorFlower}>
          <PondLotus open={open} />
        </g>
      </svg>
    </span>
  );
}

export function TradeLotus({
  open,
  mood = 'rest',
  children,
  className,
  style,
  ref,
}: {
  open: number;
  mood?: 'rest' | 'eager' | 'brew' | 'bloom';
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLSpanElement>;
}) {
  return (
    <span ref={ref} aria-hidden data-mood={mood} className={cn(styles.lotus, className)} style={style}>
      <svg viewBox={LOTUS_VIEW} className={styles.lotusArt}>
        <g className={styles.rings}>
          <ellipse cy="32" rx="146" ry="40" />
          <ellipse cy="32" rx="146" ry="40" />
        </g>
        <ellipse cy="38" rx="156" ry="42" className={styles.puddle} />
        <g className={styles.pad} strokeLinecap="round" strokeLinejoin="round">
          <path className={styles.padEdge} d="M-134 22V32C-134 58-60 70 22 69L46 52L70 64C112 57 134 46 134 32V22Z" />
          <path className={styles.padTop} d="M26 58C-72 62-134 46-134 22C-134-14 134-14 134 22C134 38 110 49 72 54L42 38Z" />
          <path className={styles.padVein} d="M0 20L-92 34M0 20L-46 48M0 20L94 32M0 20L-98 12M0 20L96 10" />
          <path className={styles.padShine} d="M-116 15q8-10 34-15M104 6l10 5" />
          <ellipse cx="0" cy="20" rx="66" ry="15" className={styles.padShade} />
        </g>
        <g transform="translate(0 18)">
          <g className={styles.flower}>
            <LotusFlower open={open} part="behind" />
          </g>
        </g>
      </svg>
      {children}
      <svg viewBox={LOTUS_VIEW} className={cn(styles.lotusArt, styles.lotusFront)}>
        <g transform="translate(0 18)">
          <g className={styles.flower}>
            <LotusFlower open={open} part="ahead" />
          </g>
        </g>
      </svg>
    </span>
  );
}

export function SlotPad({ flipped = false }: { flipped?: boolean }) {
  return (
    <svg viewBox="0 0 100 46" aria-hidden className={cn(styles.slotPad, flipped && styles.slotPadFlipped)} strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="50" cy="26" rx="49" ry="18" className={styles.puddle} />
      <path className={styles.padEdge} d="M5 20V25C5 36 28 42 56 41L65 34L74 39C88 36 95 31 95 25V20Z" />
      <path className={styles.padTop} d="M58 36C28 38 5 31 5 20C5 4 95 4 95 20C95 27 87 32 75 34L64 27Z" />
      <path className={styles.padVein} d="M50 19L18 24M50 19L34 31M50 19L82 24M50 19L22 13M50 19L79 13" />
      <path className={styles.padShine} d="M12 17q4-5 13-7" />
    </svg>
  );
}
