'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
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
import { warmPacks } from '@/lib/packs/packRenderer';
import type { PackTier } from '@/lib/packs/tiers';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import styles from './Bonus.module.css';

const BURST_AT = 620;
const READY_AT = 1700;
const LEAVE_MS = 200;
const MOST_FLIES = 8;
const PACK_NAMES: Record<PackTier, string> = { simple: 'Common pack', fancy: 'Rare pack', amazing: 'Legendary pack' };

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
  onOpen,
}: {
  bonus: Bonus;
  packTier: PackTier;
  onCollect: (flies: DOMRect[]) => void;
  onOpen: (pack: DOMRect, hidePack: () => void) => void;
}) {
  const still = !!useReducedMotion();
  const [burst, setBurst] = useState(still);
  const [ready, setReady] = useState(still);
  const [leaving, setLeaving] = useState(false);
  const [opening, setOpening] = useState(false);
  const [gone, setGone] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const hero = useRef<HTMLDivElement | null>(null);
  const fly = useRef<HTMLSpanElement | null>(null);
  const pack = useRef<HTMLSpanElement | null>(null);
  const taken = useRef(false);
  const streak = bonus.kind === 'streak';
  const day = bonus.day ?? 0;
  const { title, detail } = words(bonus);
  const shields = bonus.shields ?? 0;
  const gift = !!bonus.giftItemId;
  const next = bonus.stops?.find((stop) => stop.day > day);
  const busy = leaving || opening;

  useRegisterOpenSheet(!leaving);

  useLayoutEffect(() => {
    const before = document.activeElement;
    box.current?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (gift) warmPacks();
  }, [gift]);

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
      window.setTimeout(() => setReady(true), still ? 0 : READY_AT),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [still]);

  const collect = () => {
    if (taken.current || !ready) return;
    taken.current = true;
    hapticTick();
    if (gift) {
      setOpening(true);
      onOpen(pack.current?.getBoundingClientRect() ?? new DOMRect(), () => setGone(true));
      return;
    }
    const spot = fly.current?.getBoundingClientRect();
    const spots = spot ? Array.from({ length: Math.min(MOST_FLIES, bonus.flies) }, () => spot) : [];
    setLeaving(true);
    window.setTimeout(() => onCollect(spots), still ? 0 : LEAVE_MS);
  };
  const collectRef = useRef(collect);
  collectRef.current = collect;

  useEffect(() => {
    if (busy) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        collectRef.current();
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        box.current?.querySelector('button')?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [busy]);

  const packArt = (className: string) => (
    <span ref={pack} className="block" data-gone={gone || undefined}>
      <PackArt tier={packTier} lively={burst && !opening} className={className} />
    </span>
  );
  const prizes = streak
    ? [
        bonus.flies > 0 && {
          key: 'flies',
          art: <span ref={fly}><FlyMark size={62} alwaysPlay /></span>,
          name: `+${bonus.flies} ${bonus.flies === 1 ? 'fly' : 'flies'}`,
        },
        gift && { key: 'pack', art: packArt(styles.prizePack), name: PACK_NAMES[packTier] },
        shields > 0 && {
          key: 'pad',
          art: <Icon name="lilyPad" className="size-[70px]" />,
          name: shields > 1 ? `${shields} lily pads` : 'Lily pad',
        },
      ].filter((prize) => !!prize)
    : [];

  return createPortal(
    <div
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={styles.moment}
      data-burst={burst || undefined}
      data-ready={ready || undefined}
      data-leaving={leaving || undefined}
      data-opening={opening || undefined}
      style={winVars('legendary')}
    >
      <span aria-hidden className={styles.rays} />
      <div className={styles.column}>
        <div ref={hero} className={styles.hero}>
          {streak ? (
            <span className={styles.hug}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/streak/flame-hug.webp" alt="" draggable={false} className={styles.hugArt} />
              <span aria-hidden className={styles.days} data-long={day > 99 || undefined}>
                <span key={burst ? day : day - 1} className={styles.digits}>{burst ? day : Math.max(1, day - 1)}</span>
              </span>
            </span>
          ) : packArt(styles.heroPack)}
        </div>
        <WinTitle text={title} rarity="legendary" shown={burst} className={styles.title} />
        {!streak && <p className={styles.detail}>{detail}</p>}
        {streak && bonus.taskText && (
          <div className={styles.goal}>
            <GoalArt text={bonus.taskText} />
            <bdi className="line-clamp-2 min-w-0 flex-1">{bonus.taskText}</bdi>
            <span aria-hidden className={styles.done}><Check className="size-5" strokeWidth={4} /></span>
          </div>
        )}
        {prizes.length > 0 && (
          <div className={styles.won}>
            <p className={styles.wonTitle}>You won</p>
            <ul className={styles.prizes} data-count={prizes.length}>
              {prizes.map((prize, index) => (
                <li key={prize.key} className={styles.prize} style={{ '--i': index } as CSSProperties}>
                  <span className={styles.prizeArt}>{prize.art}</span>
                  <span className={styles.prizeName}>{prize.name}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className={styles.action}>
          <WinPrimary look="gold" onClick={collect}>{gift ? 'Open my pack' : 'Collect'}</WinPrimary>
          {streak && next && (
            <p className={styles.nextUp}>
              Next prize in {next.day - day} {next.day - day === 1 ? 'day' : 'days'}
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
