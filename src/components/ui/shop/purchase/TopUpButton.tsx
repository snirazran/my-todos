'use client';

import React from 'react';
import { ChevronRight, Loader2 } from 'lucide-react';
import { FlyPriceChip } from '@/components/ui/FlyAmount';
import { BundleArt } from '@/components/ui/shop/BundleArt';
import { FLY_PACKS } from '@/lib/flyPacks';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';
import styles from './TopUpButton.module.css';

const NEARLY_THERE = 0.6;
const IMAGE = 512;
const SLOT = { width: 64, height: 72 };
const ART_BOUNDS = [
  [100, 76, 391, 483],
  [101, 59, 396, 485],
  [88, 59, 405, 492],
  [91, 80, 402, 486],
  [55, 68, 448, 479],
  [55, 68, 448, 479],
];

function artFit(bundle: number) {
  const [left, top, right, bottom] = ART_BOUNDS[bundle - 1];
  const scale = Math.min(SLOT.width / (right - left), SLOT.height / (bottom - top));
  return {
    '--art': `${IMAGE * scale}px`,
    '--art-left': `${left * scale}px`,
    '--art-right': `${(IMAGE - right) * scale}px`,
    '--art-bottom': `${(IMAGE - bottom) * scale}px`,
  } as React.CSSProperties;
}

function packFor(amount: number) {
  const index = FLY_PACKS.findIndex((pack) => pack.amount >= amount);
  return index < 0 ? FLY_PACKS.length : index + 1;
}

export function TopUpButton({ amount, price, reward, onClick, busy, disabled, variant = 'hero', className }: {
  amount: number;
  price?: number;
  reward?: React.ReactNode;
  onClick: () => void;
  busy?: boolean;
  disabled?: boolean;
  variant?: 'hero' | 'quiet' | 'compact';
  className?: string;
}) {
  const shopOpen = useUIStore((s) => s.isFlyShopOpen);
  const bundle = packFor(amount);
  const close = !!price && (price - amount) / price >= NEARLY_THERE;

  if (variant !== 'hero') {
    return (
      <button type="button" onClick={onClick} disabled={busy || disabled}
        style={artFit(bundle)}
        className={cn(styles.small, variant === 'compact' ? styles.compact : styles.quiet, className)}>
        {busy ? <Loader2 className="size-5 animate-spin" /> : (
          <>
            <BundleArt bundle={bundle} animate={false} className={styles.smallArt} />
            {variant === 'compact'
              ? <span className="flex items-center gap-1.5">Get <FlyPriceChip inset amount={amount} size={14} /><span className="sr-only">flies</span></span>
              : <span>Get {amount.toLocaleString()} more {amount === 1 ? 'fly' : 'flies'}</span>}
          </>
        )}
      </button>
    );
  }

  return (
    <button type="button" onClick={onClick} disabled={busy || disabled} style={artFit(bundle)} className={cn(styles.hero, 'mt-3 short:mt-2', className)}>
      <span aria-hidden className={styles.face}><i className={styles.glow} /><i className={styles.shine} /></span>
      <BundleArt bundle={bundle} animate={!shopOpen} className={styles.art} />
      <span className={styles.copy}>
        <span className={styles.title}>
          {close ? 'Just' : 'Get'} <FlyPriceChip inset amount={amount} size={17} /> {close ? 'to go!' : 'more'}
          <span className="sr-only"> flies</span>
        </span>
        {reward && <span className={styles.reward}>{reward}</span>}
      </span>
      <span aria-hidden className={styles.go}>
        {busy ? <Loader2 className="size-5 animate-spin" /> : <ChevronRight className="size-5" strokeWidth={3.5} />}
      </span>
    </button>
  );
}
