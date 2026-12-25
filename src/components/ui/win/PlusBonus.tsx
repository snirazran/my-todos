'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { Firefly } from '@/components/ui/companion/Firefly';
import { useCompanion } from '@/hooks/useCompanion';
import { playGolden } from '@/lib/catchSounds';
import { hapticCelebrate } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { SunRays } from './SunRays';
import { WinTitle } from './WinTitle';
import styles from './PlusBonus.module.css';

export const PLUS_ENTRANCE_S = 0.75;
const NIGHT_LEAVES_MS = 600;

const MOTES = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37 + 9) % 100,
  top: 34 + ((i * 53) % 66),
  size: 3 + (i % 4) * 1.6,
  drift: ((i * 29) % 44) - 22,
  time: 5.5 + (i % 5) * 1.3,
  delay: -((i * 1.7) % 9),
}));

export function PlusNight({ torn }: { torn: boolean }) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    playGolden();
    hapticCelebrate();
  }, []);
  useEffect(() => {
    if (!torn) return;
    const timer = window.setTimeout(() => setOver(true), NIGHT_LEAVES_MS);
    return () => window.clearTimeout(timer);
  }, [torn]);
  if (over) return null;
  return (
    <div aria-hidden className={styles.night} data-torn={torn || undefined}>
      <div className={styles.sky}>
        <SunRays color="#ffcf4d" beams={18} width={10} fade={[0.08, 0.88]} className={styles.rays} />
        <span className={styles.warmth} />
        {MOTES.map(({ left, top, size, drift, time, delay }, index) => (
          <i
            key={index}
            className={styles.mote}
            style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, '--drift': `${drift}px`, animationDuration: `${time}s`, animationDelay: `${delay}s` } as CSSProperties}
          />
        ))}
      </div>
      <span className={styles.ring} />
    </div>
  );
}

export function PlusBonusHeader() {
  const { name, named } = useCompanion();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), 320);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className={styles.header}>
      <WinTitle text="Plus bonus!" rarity="legendary" shown={shown} className={styles.title} />
      <p className={styles.line} data-shown={shown || undefined}>
        {named ? `${name} found you another pack` : 'Another pack, just for you'}
      </p>
    </div>
  );
}

export function PlusScout({ torn }: { torn: boolean }) {
  return (
    <span aria-hidden className={styles.scout} data-torn={torn || undefined}>
      <span className={styles.path}>
        <span className={styles.hover}>
          <Firefly mood={torn ? 'gasp' : 'grin'} halo waving={!torn} />
        </span>
      </span>
    </span>
  );
}

export function PlusBuddy({ shown, cheering }: { shown: boolean; cheering: boolean }) {
  return (
    <span aria-hidden className={cn(styles.buddy, cheering && styles.cheering)} data-shown={shown || undefined}>
      <Firefly mood={cheering ? 'grin' : 'happy'} flapping={cheering} halo />
    </span>
  );
}
