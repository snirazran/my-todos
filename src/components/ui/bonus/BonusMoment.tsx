'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'framer-motion';
import { FlyMark } from '@/components/ui/FlyAmount';
import { Icon } from '@/components/ui/Icon';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { PackArt } from '@/components/ui/packs/PackArt';
import { WinPrimary } from '@/components/ui/win/WinButtons';
import { WinTitle } from '@/components/ui/win/WinTitle';
import { throwWinConfetti } from '@/components/ui/win/winBurst';
import { winVars } from '@/components/ui/win/winLooks';
import type { Bonus } from '@/lib/bonus/types';
import { playMilestone } from '@/lib/catchSounds';
import { hapticCelebrate, hapticTick } from '@/lib/haptics';
import type { PackTier } from '@/lib/packs/tiers';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { StreakFlame } from './StreakFlame';
import { StreakTrail } from './StreakTrail';
import styles from './Bonus.module.css';

const BURST_AT = 620;
const READY_AT = 1500;
const LEAVE_MS = 200;
const MOST_FLIES = 8;
const FLIES_WITH_PACK = 4;

function words({ kind, day = 0 }: Bonus) {
  switch (kind) {
    case 'duo':
      return { title: 'Great duo!', detail: 'You and your friend finished goals together all week.' };
    case 'pond':
      return { title: 'Good friend!', detail: `You visited your friends ${day} days this week.` };
    default:
      return { title: `${day} in a row!`, detail: '' };
  }
}

export function BonusMoment({
  bonus,
  packTier,
  onCollect,
}: {
  bonus: Bonus;
  packTier: PackTier;
  onCollect: (flies: DOMRect[]) => void;
}) {
  const still = !!useReducedMotion();
  const [burst, setBurst] = useState(still);
  const [ready, setReady] = useState(still);
  const [leaving, setLeaving] = useState(false);
  const hero = useRef<HTMLDivElement | null>(null);
  const perch = useRef<HTMLDivElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const taken = useRef(false);
  const streak = bonus.kind === 'streak';
  const day = bonus.day ?? 0;
  const { title, detail } = words(bonus);
  const shields = bonus.shields ?? 0;
  const flies = Math.min(streak && bonus.giftItemId ? FLIES_WITH_PACK : MOST_FLIES, bonus.flies);

  useRegisterOpenSheet(!leaving);

  useLayoutEffect(() => {
    const before = document.activeElement;
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const pop = () => {
      setBurst(true);
      hapticCelebrate();
      playMilestone();
      const rect = hero.current?.getBoundingClientRect();
      if (rect && !still) throwWinConfetti('legendary', rect);
    };
    const timers = [
      window.setTimeout(pop, still ? 0 : BURST_AT),
      window.setTimeout(() => {
        setReady(true);
        button.current?.focus({ preventScroll: true });
      }, still ? 0 : READY_AT),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [still]);

  const collect = () => {
    if (taken.current || !ready) return;
    taken.current = true;
    hapticTick();
    const spots = Array.from(perch.current?.querySelectorAll('[data-bonus-fly]') ?? [], (fly) => fly.getBoundingClientRect());
    setLeaving(true);
    window.setTimeout(() => onCollect(spots), still ? 0 : LEAVE_MS);
  };
  const collectRef = useRef(collect);
  collectRef.current = collect;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        collectRef.current();
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        button.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={styles.moment}
      data-burst={burst || undefined}
      data-ready={ready || undefined}
      data-leaving={leaving || undefined}
      data-still={still || undefined}
      style={winVars('legendary')}
    >
      <span aria-hidden className={styles.rays} />
      <div className={styles.column}>
        <div ref={hero} className={styles.hero}>
          {streak ? (
            <StreakFlame days={burst ? day : Math.max(1, day - 1)} />
          ) : (
            <PackArt tier={packTier} lively={burst} className={styles.heroPack} />
          )}
        </div>
        <WinTitle text={title} rarity="legendary" shown={burst} className={styles.title} />
        {streak ? (
          bonus.taskText && (
            <p className={styles.goal}>
              <GoalArt text={bonus.taskText} />
              <bdi className="line-clamp-2 min-w-0">{bonus.taskText}</bdi>
            </p>
          )
        ) : (
          <p className={styles.detail}>{detail}</p>
        )}
        {streak && !!bonus.stops?.length && <StreakTrail stops={bonus.stops} day={day} />}
        {(flies > 0 || shields > 0 || (streak && bonus.giftItemId)) && (
          <div ref={perch} className={styles.perch} data-crowd={flies > 5 || undefined}>
            {Array.from({ length: flies }, (_, index) => (
              <span key={index} data-bonus-fly className={styles.perchFly} style={{ '--i': index } as CSSProperties}>
                <FlyMark size={34} alwaysPlay />
              </span>
            ))}
            {streak && bonus.giftItemId && (
              <span className={styles.perchPrize} style={{ '--i': flies } as CSSProperties}>
                <PackArt tier={packTier} className="h-14" />
              </span>
            )}
            {shields > 0 && (
              <span className={styles.perchPrize} style={{ '--i': flies + 1 } as CSSProperties}>
                <Icon name="lilyPad" className="size-12" />
              </span>
            )}
          </div>
        )}
        <div className={styles.action}>
          <WinPrimary ref={button} look="gold" onClick={collect}>
            {bonus.flies > 0 ? `Collect +${bonus.flies}` : 'Open my pack'}
          </WinPrimary>
        </div>
      </div>
    </div>,
    document.body,
  );
}
