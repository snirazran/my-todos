'use client';

import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { FrogHandle } from '@/components/ui/frog';
import { enqueueQuestRewardReveal, type RevealCatalog } from '@/components/ui/questRewardReveal';
import { hapticCelebrate, hapticTick } from '@/lib/haptics';
import { playFlyLand, playLeapLand, playPop, playTick } from '@/lib/catchSounds';
import type { LeapJoin, LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { leapTarget } from '../leapCopy';
import { LeapThrone } from '../world/LeapThrone';
import { leapMood } from '../world/LeapWorld';
import { burstConfetti, LeapMoment, MomentButton, MomentFooter, MomentTitle, useBeats, useEachStep, useOnBeat } from './LeapMoment';
import { GiftImage, MomentFrog, Splash } from './pieces';
import styles from './Moments.module.css';

const LILY_FROM = 450;
const LILY_STEP = 170;
const PATH = [
  { x: 38, y: 84, size: 268 },
  { x: 67, y: 58, size: 200 },
  { x: 29, y: 39, size: 160 },
  { x: 64, y: 21, size: 128 },
  { x: 35, y: 6, size: 104 },
];
const HOPS = [0.2, 0.32, 0.44, 0.56, 0.68, 0.8];

function hopDots(index: number) {
  const from = PATH[index - 1];
  const to = PATH[index];
  return HOPS.map((t) => ({
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t - 4 * t * (1 - t) * 9,
    size: (from.size + (to.size - from.size) * t) / 260 + 0.25,
  }));
}

export function openJoinGifts(giftIds: string[], view: LeapView) {
  if (!giftIds.length) return;
  enqueueQuestRewardReveal(
    { fliesGranted: 0, grantedItemIds: giftIds },
    { catalog: view.rewardCatalog as RevealCatalog, isPremium: view.isPremium, showFlyGainPill: false },
  );
}

export function JoinMoment({ join, view, open, onClose }: {
  join: LeapJoin;
  view: LeapView;
  open: boolean;
  onClose: (openGift: boolean) => Promise<void> | void;
}) {
  const reduce = useReducedMotion();
  const frog = useRef<FrogHandle>(null);
  const [page, setPage] = useState<'path' | 'rule'>('path');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const count = Math.min(PATH.length, view.leagues.length);
  const path = useBeats(open, [
    ...Array.from({ length: count }, (_, i) => LILY_FROM + i * LILY_STEP),
    LILY_FROM + count * LILY_STEP + 160,
    LILY_FROM + count * LILY_STEP + 580,
    LILY_FROM + count * LILY_STEP + 1250,
  ]);
  const rule = useBeats(open && page === 'rule', [500, 1500, 1750, 2350]);
  const lilies = Math.min(path.beat, count);
  const falling = path.beat > count;
  const landed = path.beat > count + 1;
  const gift = join.giftIds[0];
  const target = leapTarget(view) || view.leagues[0]?.taskGoal;
  const ruled = page === 'rule';

  useEffect(() => {
    if (!open) setPage('path');
  }, [open]);
  useEachStep(open && !reduce ? lilies : 0, (step) => {
    playFlyLand(step + 1);
    hapticTick();
  });
  useOnBeat(open && landed, () => {
    playLeapLand();
    hapticCelebrate();
    if (!reduce) frog.current?.fireEmote('celebrate');
  });
  useOnBeat(open && ruled && rule.beat >= 2, () => {
    playPop(5);
    burstConfetti();
    if (!reduce) frog.current?.fireEmote('tada');
  });

  const close = (openGift: boolean) => {
    if (busy) return;
    setError('');
    if (!openGift) {
      void onClose(false);
      return;
    }
    setBusy(true);
    void Promise.resolve(onClose(true))
      .catch(() => setError('Couldn’t open your gift. Try again.'))
      .finally(() => setBusy(false));
  };

  return (
    <LeapMoment open={open} label="Welcome to Weekly Leap" mood={leapMood(view.league)} className={styles.joining}
      onClose={() => close(false)}
      onSkip={ruled ? (rule.done ? undefined : rule.skip) : path.done ? undefined : path.skip}>
      {ruled ? (
        <MomentTitle id="rule" title={`${target} tasks = a gift`}
          body="Reach the goal each week to win. The higher your league, the better the gift." />
      ) : (
        <MomentTitle id="path" title="Welcome to Weekly Leap" body="Finish tasks, win a gift every week and climb to better leagues." />
      )}
      <div className={styles.path}>
        {view.leagues.slice(0, count).map((league, i) => {
          const spot = PATH[i];
          return (
            <Fragment key={league.index}>
              {i > 0 && hopDots(i).map((dot, d) => (
                <span key={d} className={styles.hop} data-on={landed || undefined}
                  style={{
                    left: `${dot.x}%`, top: `${dot.y}%`, '--dot': dot.size,
                    transitionDelay: `${((i - 1) * HOPS.length + d) * 34}ms`,
                  } as CSSProperties} />
              ))}
              <motion.span className={styles.spot}
                style={{ left: `${spot.x}%`, top: `${spot.y}%`, width: spot.size, zIndex: count - i }}
                initial={false}
                animate={lilies > i ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.3, y: 26 }}
                transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.6, bounce: 0.42 }}>
                <LeapThrone league={i} className={styles.pathThrone} dip={!i && landed}>
                  {!i && <Splash on={landed} />}
                  {!i && (
                    <span className={cn(styles.seat, styles.faller)} data-fall={landed ? 'done' : falling ? 'on' : undefined}>
                      <span className={cn(styles.giftBody, landed && styles.giftLand)}><MomentFrog ref={frog} /></span>
                    </span>
                  )}
                  {i > 0 && ruled && (
                    <span className={styles.pathGift} style={{ animationDelay: `${i * 130}ms` }}>
                      <GiftImage view={view} rewards={league.weekRewards} />
                    </span>
                  )}
                </LeapThrone>
              </motion.span>
            </Fragment>
          );
        })}
      </div>
      <MomentFooter show={ruled || path.done}>
        {ruled && (
          <motion.div className={styles.rule} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', duration: 0.5, bounce: 0.2 }}>
            <span><motion.i initial={false} animate={{ scaleX: rule.beat >= 1 ? 1 : 0.1 }}
              transition={{ duration: reduce ? 0 : 0.95, ease: [0.4, 0, 0.3, 1] }} /></span>
            <motion.b initial={false} animate={rule.beat >= 2 ? { scale: 1.12, rotate: 0 } : { scale: 0.9, rotate: -5 }}
              transition={{ type: 'spring', duration: 0.6, bounce: 0.55 }}>
              <GiftImage view={view} rewards={view.leagues[0]?.weekRewards ?? []} />
            </motion.b>
          </motion.div>
        )}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {ruled ? (
          <MomentButton disabled={busy} onClick={() => close(!!gift)}>
            {busy ? 'Opening…' : gift ? 'Open welcome gift' : 'Let’s hop'}
          </MomentButton>
        ) : (
          <MomentButton onClick={() => { playTick(); setPage('rule'); }}>How does it work?</MomentButton>
        )}
      </MomentFooter>
    </LeapMoment>
  );
}
