'use client';

import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { FrogHandle } from '@/components/ui/frog';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import { playBoxShake, playFlyLand, playLeapLand, playPop } from '@/lib/catchSounds';
import type { LeapView } from '@/lib/leap/types';
import { leagueArt, leagueProgress, leapChestState, nextLeagueName, tasksWord } from '../leapCopy';
import { leapMood } from '../world/LeapWorld';
import { burstConfetti, LeapMoment, MomentButton, MomentFooter, MomentTitle, useBeats, useEachStep, useOnBeat } from './LeapMoment';
import { GiftPads, padBeats, padGifts, padsEnd, usePadSounds } from './GiftPads';
import { MomentFrog, Perch, PlusBubble, WeekStamps } from './pieces';
import styles from './Moments.module.css';

export type GoalChoice = 'open' | 'plus' | 'later';

const COUNT_FROM = 380;
const COUNT_STEP = 78;
const COUNT_STEPS = 10;
const TOP_NOTE = 7;
const COUNTED = COUNT_FROM + COUNT_STEPS * COUNT_STEP;
const GIFTS = COUNTED + 160;
const COUNTS = Array.from({ length: COUNT_STEPS }, (_, i) => COUNT_FROM + (i + 1) * COUNT_STEP);

export function GoalMoment({ view, open, onChoice }: {
  view: LeapView;
  open: boolean;
  onChoice: (choice: GoalChoice) => Promise<void> | void;
}) {
  const reduce = useReducedMotion();
  const frog = useRef<FrogHandle>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { chest, leap, hops } = view.week;
  const target = leap.target;
  const plusOnly = leapChestState(view) === 'plusReady';
  const extra = chest.plusRewards.length > 0 && !chest.plusClaimed && !plusOnly;
  const { earned, required, promotes } = leagueProgress(view);
  const next = nextLeagueName(view);
  const both = view.isPremium && extra;
  const main = padGifts(view, plusOnly ? chest.plusRewards : chest.rewards);
  const added = both ? padGifts(view, chest.plusRewards) : [];
  const gifts = [...main, ...added];
  const last = padsEnd(GIFTS, gifts.length);
  const { beat, done, skip } = useBeats(open, [...COUNTS, ...padBeats(GIFTS, gifts.length), last + 520, last + 980]);
  const counted = Math.min(beat, COUNT_STEPS);
  const count = Math.round((target * counted) / COUNT_STEPS);
  const local = beat - COUNT_STEPS;
  const landed = local >= 2;
  const bubbled = local > gifts.length * 2;

  useEachStep(open && !reduce ? counted : 0, (step) => {
    playFlyLand(((step - 1) / (COUNT_STEPS - 1)) * TOP_NOTE, step === COUNT_STEPS);
    if (step === COUNT_STEPS) hapticImpact();
    else hapticTick();
  });
  usePadSounds(open, gifts, local);
  useOnBeat(open && landed, () => {
    playLeapLand();
    hapticCelebrate();
    burstConfetti();
    if (!reduce) frog.current?.fireEmote('tada');
  });
  useOnBeat(open && extra && !both && bubbled, () => playPop(4));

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

  const pads = { view, ready: done, busy, onTap: () => choose('open') };
  return (
    <LeapMoment open={open} label="Weekly goal reached" mood={leapMood(view.league)}
      onClose={() => choose('later')} onSkip={done ? undefined : skip}>
      {landed ? (
        <MomentTitle id="done" title="You did it!"
          body={plusOnly ? 'Your Plus gift is ready to open.' : `${tasksWord(Math.max(hops, target))} this week. Look what landed.`} />
      ) : (
        <MomentTitle id="count" title={<span className={styles.count}>{count}<small>/{target}</small></span>} body="tasks this week" />
      )}
      <div className={styles.stage}>
        <Perch league={view.league} className={styles.stagePerch}>
          <span className={styles.stageFrog}><MomentFrog ref={frog} /></span>
        </Perch>
      </div>
      <div className={styles.goalGifts}>
        <GiftPads {...pads} gifts={main} local={local} plus={plusOnly} small={both}>
          {extra && !both && (
            <motion.span className={styles.goalBubble} initial={false}
              animate={bubbled ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: -120, scale: 0.4 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.8, bounce: 0.38 }}>
              <PlusBubble view={view} rewards={chest.plusRewards} onClick={() => choose('plus')} />
            </motion.span>
          )}
        </GiftPads>
        {both && <GiftPads {...pads} gifts={added} local={local - main.length * 2} plus small />}
      </div>
      <MomentFooter show={done}>
        {next && required > 0 && !plusOnly && (
          <p className={styles.league}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={leagueArt(view.league + 1)} alt="" />
            {promotes ? `You move up to ${next} next week` : (
              <><WeekStamps earned={earned} required={required} fresh={done} />{`${earned} of ${required} weeks to ${next}`}</>
            )}
          </p>
        )}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <MomentButton disabled={busy} onClick={() => choose('open')}>
          {busy ? 'Opening…' : gifts.length > 1 ? 'Open your gifts' : 'Open your gift'}
        </MomentButton>
      </MomentFooter>
    </LeapMoment>
  );
}
