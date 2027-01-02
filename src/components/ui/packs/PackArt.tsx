'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { useReducedMotion } from 'framer-motion';
import { packSrc, type PackTier } from '@/lib/packs/tiers';
import { cn } from '@/lib/utils';
import { invitePack } from './packInvite';
import styles from './PackArt.module.css';

export function PackArt({
  tier,
  lively = false,
  eager = false,
  className,
  style,
  alt = '',
}: {
  tier: PackTier;
  lively?: boolean;
  eager?: boolean;
  className?: string;
  style?: CSSProperties;
  alt?: string;
}) {
  const src = packSrc(tier);
  const still = useReducedMotion();
  const pack = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!lively || still || !pack.current) return;
    return invitePack(pack.current, eager ? 'eager' : 'calm');
  }, [lively, eager, still]);

  return (
    <span
      ref={pack}
      className={cn(styles.pack, className)}
      data-pack-art=""
      style={{ '--art': `url(${src})`, ...style } as CSSProperties}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} draggable={false} className={styles.art} />
    </span>
  );
}
