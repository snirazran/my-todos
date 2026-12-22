'use client';

import type { ReactNode } from 'react';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import styles from './Studio.module.css';

const GLINTS = [
  { left: '12%', top: '24%', size: 22, delay: 0 },
  { left: '84%', top: '20%', size: 28, delay: 0.8 },
  { left: '7%', top: '56%', size: 16, delay: 1.5 },
  { left: '90%', top: '50%', size: 18, delay: 2.1 },
];

function LilyPad() {
  return (
    <svg viewBox="70 68 360 114" className={styles.pad} aria-hidden strokeLinecap="round" strokeLinejoin="round">
      <g stroke="#203b26" strokeWidth="4.5">
        <path fill="#65ae47" d="M76 121H424V131C424 148 393 164 345 171L284 150L309 175C202 188 76 163 76 131Z" />
        <path fill="#b1e764" d="M309 165C199 178 76 154 76 121C76 89 167 75 250 75C338 75 424 93 424 121Q424 145 345 161L284 140Z" />
      </g>
      <path fill="#87ca50" d="M250 118L117 144L123 147ZM250 118L179 160L190 162ZM250 118L383 148L393 144Z" />
      <ellipse cx="250" cy="127" rx="121" ry="22" fill="#528a30" opacity=".34" />
      <path fill="none" stroke="#efffa8" strokeWidth="6" d="M90 118Q95 110 116 105M354 150Q381 145 396 136" />
    </svg>
  );
}

export function Glints({ gold = false }: { gold?: boolean }) {
  return (
    <>
      {GLINTS.map((glint) => (
        <svg key={glint.left} viewBox="0 0 24 24" aria-hidden data-gold={gold} className={styles.glint}
          style={{ left: glint.left, top: glint.top, width: glint.size, height: glint.size, animationDelay: `${glint.delay}s` }}>
          <path d="M12 1Q13.6 10.4 23 12 13.6 13.6 12 23 10.4 13.6 1 12 10.4 10.4 12 1Z" />
        </svg>
      ))}
    </>
  );
}

export function Studio({ rarity, plus = false, pad = false, className, children }: {
  rarity: Rarity;
  plus?: boolean;
  pad?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const grand = plus || rarity === 'epic' || rarity === 'legendary';
  return (
    <div className={cn(styles.studio, className)} data-rarity={rarity} data-plus={plus}>
      {grand && <div aria-hidden className={styles.rays} />}
      <Glints gold={plus} />
      {pad ? (
        <>
          <LilyPad />
          <div className={styles.actor}>{children}</div>
        </>
      ) : (
        <div className="absolute inset-x-[8%] bottom-[14%] top-[14%] grid place-items-center">
          <div className="relative grid h-full max-w-full place-items-center" style={{ aspectRatio: '1' }}>{children}</div>
        </div>
      )}
    </div>
  );
}
