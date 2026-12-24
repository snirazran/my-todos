'use client';

import { useId, type CSSProperties } from 'react';
import { packSrc, type PackTier } from '@/lib/packs/tiers';
import { cn } from '@/lib/utils';
import styles from './PackArt.module.css';

const scatter = (id: string) =>
  Array.from(id).reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 2600, 7);

export function PackArt({
  tier,
  lively = false,
  delay,
  className,
  style,
  alt = '',
}: {
  tier: PackTier;
  lively?: boolean;
  delay?: number;
  className?: string;
  style?: CSSProperties;
  alt?: string;
}) {
  const src = packSrc(tier);
  const id = useId();
  const wait = delay ?? scatter(id);
  return (
    <span
      className={cn(styles.pack, className)}
      data-lively={lively || undefined}
      style={{ '--art': `url(${src})`, '--wait': `${wait}ms`, ...style } as CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} draggable={false} className={styles.art} />
      {lively && (
        <span aria-hidden className={styles.foil}>
          <span className={styles.shine} />
        </span>
      )}
    </span>
  );
}
