'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { WinPrimary } from '@/components/ui/win/WinButtons';
import { WinTitle } from '@/components/ui/win/WinTitle';
import { useCandy, useJarCount } from '@/lib/bonus/candy';
import { playMilestone } from '@/lib/catchSounds';
import { hapticCelebrate } from '@/lib/haptics';
import type { PackTier } from '@/lib/packs/tiers';
import { useUIStore } from '@/lib/uiStore';
import { Candy } from './Candy';
import { CandyJar } from './CandyJar';
import { CandyStage } from './CandyStage';
import { JarMeter } from './JarMeter';
import styles from './Candy.module.css';

const LAND_AT = 420;
const LEAVE_MS = 200;
const RAIN = Array.from({ length: 12 }, (_, index) => ({
  side: index % 2 ? 'right' : 'left',
  lane: ((index * 37 + 6) % 100) / 100,
  size: 34 + ((index * 13) % 30),
  wait: -((index * 1.7) % 9),
  time: 7 + ((index * 5) % 4),
}));

export function CandyTime({ tier, celebrate, onDone }: { tier: PackTier; celebrate: boolean; onDone: () => void }) {
  const [landed, setLanded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const flies = useCandy((state) => state.fliesToday);
  const plus = useCandy((state) => state.morePlusFlies);
  const jar = useJarCount();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLanded(true);
      if (!celebrate) return;
      playMilestone();
      hapticCelebrate();
    }, LAND_AT);
    return () => window.clearTimeout(timer);
  }, [celebrate]);

  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(onDone, LEAVE_MS);
  };

  return (
    <CandyStage label="Candy time" leaving={leaving} onEscape={leave} data-phase={landed ? 'ready' : 'in'}>
      <span aria-hidden className={styles.rain}>
        {RAIN.map(({ side, lane, size, wait, time }, index) => (
          <span key={index} data-side={side} style={{ '--lane': lane, animationDelay: `${wait}s`, animationDuration: `${time}s` } as CSSProperties}>
            <Candy index={index} size={size} />
          </span>
        ))}
      </span>
      <div className={styles.column}>
        <div className={styles.dropIn}>
          <CandyJar have={landed ? jar.have : 0} need={jar.need} pour gulp={landed ? 1 : 0} className={styles.heroJar} />
        </div>
        <WinTitle text="Candy time!" rarity="legendary" shown={landed} className={styles.title} />
        <p className={styles.detail}>
          {flies > 0 ? `You caught all ${flies} flies for today.` : 'You caught all of today’s flies.'} Now every goal you finish drops a candy in your jar.
        </p>
        <div className={styles.meterCard}>
          <JarMeter {...jar} tier={tier} />
        </div>
        <div className={styles.action}>
          <WinPrimary look="gold" onClick={leave}>Yum, let’s go!</WinPrimary>
          {plus && (
            <button
              type="button"
              className="mt-2 min-h-11 w-full rounded-xl text-[15px] font-bold underline underline-offset-4"
              onClick={() => {
                leave();
                useUIStore.getState().setPremiumModalOpen(true, 'daily_fly_limit');
              }}
            >
              Catch more flies with Plus
            </button>
          )}
        </div>
      </div>
    </CandyStage>
  );
}
