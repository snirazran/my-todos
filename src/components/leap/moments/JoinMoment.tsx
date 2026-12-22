'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { FrogHandle } from '@/components/ui/frog';
import { enqueueQuestRewardReveal, type RevealCatalog } from '@/components/ui/questRewardReveal';
import { hapticCelebrate, hapticTick } from '@/lib/haptics';
import { playFlyLand, playLeapLand, playPop, playTick } from '@/lib/catchSounds';
import type { LeapJoin, LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { leagueArt, leapTarget } from '../leapCopy';
import { leapMood } from '../world/LeapWorld';
import { burstConfetti, LeapMoment, MomentButton, MomentFooter, MomentTitle, useBeats, useEachStep, useOnBeat } from './LeapMoment';
import { GiftImage, MomentFrog, Splash } from './pieces';
import styles from './Moments.module.css';

const LILY_FROM = 450;
const LILY_STEP = 170;
const PATH = [
  { x: 50, y: 66, size: 236 },
  { x: 77, y: 45, size: 132 },
  { x: 36, y: 33, size: 100 },
  { x: 63, y: 22, size: 80 },
  { x: 44, y: 12, size: 66 },
];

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
          body="Every week. Reach the goal, move up, and the gifts get better." />
      ) : (
        <MomentTitle id="path" title="Welcome to Weekly Leap" body="Every task you finish takes you further up the pond." />
      )}
      <div className={styles.path}>
        {view.leagues.slice(0, count).map((league, i) => {
          const spot = PATH[i];
          return (
            <motion.span key={league.index} className={styles.pathLily} data-first={!i || undefined}
              style={{ left: `${spot.x}%`, top: `${spot.y}%`, width: spot.size, zIndex: count - i }}
              initial={false}
              animate={lilies > i ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.3, y: 26 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.6, bounce: 0.42 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leagueArt(i)} alt="" draggable={false} className={!i && landed ? styles.padDip : undefined} />
              {!i && <Splash on={landed} />}
              {i > 0 && ruled && (
                <motion.span className={styles.pathGift} initial={reduce ? false : { opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', duration: 0.5, bounce: 0.45, delay: reduce ? 0 : 0.1 + i * 0.12 }}>
                  <GiftImage view={view} rewards={league.weekRewards} />
                </motion.span>
              )}
            </motion.span>
          );
        })}
        <span className={cn(styles.pathFrog, styles.faller)} data-fall={landed ? 'done' : falling ? 'on' : undefined}>
          <span className={cn(styles.giftBody, landed && styles.giftLand)}><MomentFrog ref={frog} /></span>
        </span>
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
