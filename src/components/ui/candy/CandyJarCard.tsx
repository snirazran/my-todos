'use client';

import { explainCandy, useCandy, useCandyTime, useJarCount } from '@/lib/bonus/candy';
import { CandyJar } from './CandyJar';
import { JarMeter } from './JarMeter';
import styles from './Candy.module.css';

export function CandyJarCard() {
  const candyTime = useCandyTime();
  const lidUp = useCandy((state) => state.lids > 0);
  const jar = useJarCount();
  if (!candyTime) return null;
  return (
    <button type="button" onClick={explainCandy} aria-label="Candy time. See how the candy jar works" className={styles.card}>
      <span data-candy-jar className="shrink-0">
        <CandyJar have={jar.have} need={jar.need} colors={jar.colors} open={lidUp} className="w-[68px]" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="mb-1.5 block text-[16px] font-extrabold leading-tight">All flies caught. Candy time!</span>
        <JarMeter {...jar} />
      </span>
    </button>
  );
}
