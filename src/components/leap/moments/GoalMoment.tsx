'use client';

import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { FrogHandle } from '@/components/ui/frog';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import { playBoxShake, playFlyLand, playLeapLand, playPop, playThwip } from '@/lib/catchSounds';
import type { LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { leagueArt, leagueProgress, leapChestState, nextLeagueName, tasksWord } from '../leapCopy';
import { leapMood } from '../world/LeapWorld';
import { burstConfetti, LeapMoment, MomentButton, MomentFooter, MomentTitle, useBeats, useEachStep, useOnBeat } from './LeapMoment';
import { GiftImage, Loot, MomentFrog, Pad, PlusBubble, Splash, WeekStamps } from './pieces';
import styles from './Moments.module.css';

export type GoalChoice = 'open' | 'plus' | 'later';

const COUNT_FROM = 380;
const COUNT_STEP = 78;
const COUNT_STEPS = 10;
const TOP_NOTE = 7;
const COUNTED = COUNT_FROM + COUNT_STEPS * COUNT_STEP;
const GIFT_FALL = COUNTED + 160;
const GIFT_LAND = GIFT_FALL + 420;
const EXTRA = GIFT_LAND + 720;
const READY = EXTRA + 520;
const BEATS = [
  ...Array.from({ length: COUNT_STEPS }, (_, i) => COUNT_FROM + (i + 1) * COUNT_STEP),
  GIFT_FALL, GIFT_LAND, EXTRA, READY,
];
const FALL_BEAT = COUNT_STEPS + 1;
const LAND_BEAT = COUNT_STEPS + 2;
const EXTRA_BEAT = COUNT_STEPS + 3;
const READY_BEAT = COUNT_STEPS + 4;

export function GoalMoment({ view, open, onChoice }: {
  view: LeapView;
  open: boolean;
  onChoice: (choice: GoalChoice) => Promise<void> | void;
}) {
  const reduce = useReducedMotion();
  const frog = useRef<FrogHandle>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { beat, skip } = useBeats(open, BEATS);
  const { chest, leap, hops } = view.week;
  const target = leap.target;
  const plusOnly = leapChestState(view) === 'plusReady';
  const extra = chest.plusRewards.length > 0 && !chest.plusClaimed && !plusOnly;
  const counted = Math.min(beat, COUNT_STEPS);
  const count = Math.round((target * counted) / COUNT_STEPS);
  const landed = beat >= LAND_BEAT;
  const { earned, required, promotes } = leagueProgress(view);
  const next = nextLeagueName(view);
  const main = plusOnly ? chest.plusRewards : chest.rewards;

  useEachStep(open && !reduce ? counted : 0, (step) => {
    playFlyLand(((step - 1) / (COUNT_STEPS - 1)) * TOP_NOTE, step === COUNT_STEPS);
    if (step === COUNT_STEPS) hapticImpact();
    else hapticTick();
  });
  useOnBeat(open && beat >= FALL_BEAT && !landed, () => playThwip({ duration: 0.24 }));
  useOnBeat(open && landed, () => {
    playLeapLand();
    hapticCelebrate();
    burstConfetti();
    if (!reduce) frog.current?.fireEmote('tada');
  });
  useOnBeat(open && extra && beat >= EXTRA_BEAT, () => playPop(4));

  const choose = (choice: GoalChoice) => {
    if (busy) return;
    setError('');
    if (choice !== 'open') {
      void onChoice(choice);
      return;
    }
    setBusy(true);
    playBoxShake();
    void Promise.resolve(onChoice('open'))
      .catch(() => setError('Couldn’t open your gift. Try again.'))
      .finally(() => setBusy(false));
  };

  const both = view.isPremium && extra;
  return (
    <LeapMoment open={open} label="Weekly goal reached" mood={leapMood(view.league)}
      onClose={() => choose('later')} onSkip={beat < READY_BEAT ? skip : undefined}>
      {landed ? (
        <MomentTitle id="done" title="You did it!"
          body={plusOnly ? 'Your Plus gift is ready to open.' : `${tasksWord(Math.max(hops, target))} this week. Your gift just landed.`} />
      ) : (
        <MomentTitle id="count" title={<span className={styles.count}>{count}<small>/{target}</small></span>} body="tasks this week" />
      )}
      <div className={styles.stage}>
        <Pad className={landed ? styles.padDip : undefined}>
          <Splash on={landed} />
          <span className={styles.goalFrog}><MomentFrog ref={frog} /></span>
          <button type="button" aria-label="Open your gift" className={cn(styles.goalGift, styles.faller)}
            data-fall={landed ? 'done' : beat >= FALL_BEAT ? 'on' : undefined}
            disabled={beat < READY_BEAT || busy} onClick={(event) => { event.stopPropagation(); choose('open'); }}>
            <span className={cn(styles.giftBody, landed && styles.giftLand, beat >= READY_BEAT && !busy && styles.giftWiggle, busy && styles.giftBusy)}><GiftImage view={view} rewards={main} /></span>
          </button>
          {extra && (
            <motion.span className={styles.goalBubble} initial={false}
              animate={beat >= EXTRA_BEAT ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: -90, scale: 0.4 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.8, bounce: 0.38 }}>
              <PlusBubble view={view} rewards={chest.plusRewards} popped={view.isPremium}
                onClick={() => (view.isPremium ? choose('open') : choose('plus'))} />
            </motion.span>
          )}
        </Pad>
      </div>
      <MomentFooter show={beat >= READY_BEAT}>
        <Loot view={view} rewards={main} label={plusOnly ? 'Your Plus gift' : 'Your weekly gift'} plus={plusOnly} />
        {both && <Loot view={view} rewards={chest.plusRewards} label="Plus adds" plus />}
        {next && required > 0 && !plusOnly && (
          <p className={styles.league}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={leagueArt(view.league + 1)} alt="" />
            {promotes ? `You move up to ${next} next week` : (
              <><WeekStamps earned={earned} required={required} fresh={beat >= READY_BEAT} />{`${earned} of ${required} weeks to ${next}`}</>
            )}
          </p>
        )}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <MomentButton disabled={busy} onClick={() => choose('open')}>
          {busy ? 'Opening…' : both ? 'Open both gifts' : 'Open your gift'}
        </MomentButton>
      </MomentFooter>
    </LeapMoment>
  );
}
