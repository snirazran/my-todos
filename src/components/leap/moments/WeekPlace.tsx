'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FlyPriceChip, RewardFly } from '@/components/ui/FlyAmount';
import { FlyCounter } from '@/components/ui/FlyCounter';
import type { FrogHandle } from '@/components/ui/frog';
import { useInventory } from '@/hooks/useInventory';
import { playFlyLand, playLeapLand, playPop } from '@/lib/catchSounds';
import { flyFliesToCounter, parkFlies } from '@/lib/flyFlight';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import type { LeapPlace } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { burstConfetti, MomentButton, useBeats, useEachStep, useOnBeat } from './LeapMoment';
import styles from './Moments.module.css';

const START = 1000;
const STEP = 190;
const STEPS = 4;
const LAST = 10;
const SETTLE_MS = 1350;

export function useWeekPlace({ active, place, frog, onCollected }: {
  active: boolean;
  place: LeapPlace | null;
  frog: RefObject<FrogHandle | null>;
  onCollected: () => void;
}) {
  const reduce = useReducedMotion();
  const bubble = useRef<HTMLSpanElement>(null);
  const purse = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'waiting' | 'flying' | 'landed'>('waiting');
  const rank = place?.rank ?? 0;
  const steps = place ? Math.max(0, Math.min(STEPS, LAST - rank)) : 0;
  const counted = START + steps * STEP;
  const { beat, done, skip } = useBeats(active, [
    ...Array.from({ length: steps }, (_, i) => START + i * STEP),
    counted + 160,
    counted + 760,
    counted + 1300,
  ]);
  const step = Math.min(beat, steps);
  const ranked = beat > steps;
  const paid = beat > steps + 1;

  useEffect(() => {
    if (!active) setPhase('waiting');
  }, [active]);
  useEachStep(active && !reduce ? step : 0, (at) => {
    playFlyLand(at);
    hapticTick();
  });
  useOnBeat(active && ranked, () => {
    playLeapLand();
    hapticCelebrate();
    burstConfetti();
    if (!reduce) frog.current?.fireEmote(rank === 1 ? 'flip' : rank <= 3 ? 'tada' : 'celebrate');
  });
  const collected = useRef(onCollected);
  collected.current = onCollected;
  useEffect(() => {
    if (phase !== 'landed') return;
    const timer = window.setTimeout(() => collected.current(), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const collect = () => {
    if (phase !== 'waiting' || !bubble.current) return;
    const flies = Array.from(bubble.current.querySelectorAll('[data-fly]')).map((fly) => fly.getBoundingClientRect());
    const from = bubble.current.getBoundingClientRect();
    const parked = parkFlies(flies);
    setPhase('flying');
    playPop(3);
    hapticImpact();
    flyFliesToCounter({
      from, parked, count: flies.length, to: purse.current?.querySelector('.fly-purse-pad'),
      onFirstLand: () => setPhase('landed'),
    });
  };

  return {
    beat, skip, ranked, paid, phase, collect, bubble, purse,
    done: done || phase !== 'waiting',
    ready: done && phase === 'waiting',
    shown: rank + steps - step,
  };
}

type WeekPlace = ReturnType<typeof useWeekPlace>;

export function PlaceTag({ state }: { state: WeekPlace }) {
  return <span className={cn(styles.rank, styles.placeRank)} data-done={state.ranked || undefined}>#{state.shown}</span>;
}

export function PlacePrize({ state, flies, stillWrapped }: { state: WeekPlace; flies: number; stillWrapped: number }) {
  const { data } = useInventory(true, true);
  const flown = data?.wardrobe?.flies;
  const balance = typeof flown === 'number' ? Math.max(0, flown - stillWrapped) : null;
  return (
    <>
      <div className={styles.placePrize}>
        {state.paid && (
          <span ref={state.bubble} aria-hidden className={cn(styles.bubble, styles.flyBubble)}
            data-popped={state.phase !== 'waiting' || undefined}>
            <span>
              {[60, 48, 48].map((size, i) => <i key={i} data-fly><RewardFly size={size} className="!size-full" /></i>)}
            </span>
            <span className={styles.bubbleSkin} />
          </span>
        )}
      </div>
      {balance !== null && (
        <motion.div ref={state.purse} className={styles.purse} initial={false} animate={{ opacity: state.paid ? 1 : 0 }}>
          <FlyCounter variant="mobile"
            balance={state.phase === 'landed' ? balance : Math.max(0, balance - flies)} />
        </motion.div>
      )}
    </>
  );
}

export function CollectButton({ state, flies }: { state: WeekPlace; flies: number }) {
  return (
    <MomentButton onClick={state.collect}>
      <span className="inline-flex items-center justify-center gap-2.5">
        Collect
        <FlyPriceChip inset amount={flies} size={17} className="!bg-[#e2f0dc] !shadow-none" />
      </span>
    </MomentButton>
  );
}
