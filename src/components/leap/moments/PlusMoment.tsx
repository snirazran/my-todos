'use client';

import { useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { FrogHandle } from '@/components/ui/frog';
import { FlyIcon } from '@/components/ui/FlyAmount';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import { playFlyLand, playPop, playPurchaseFanfare } from '@/lib/catchSounds';
import { plusWeeksTotal, upcomingPlusWeeks } from '@/lib/leap/plusWeeks';
import type { LeapView } from '@/lib/leap/types';
import { weekEndDay } from '../leapCopy';
import { LeapThrone } from '../world/LeapThrone';
import { leapMood } from '../world/LeapWorld';
import { LeapMoment, MomentButton, MomentFooter, MomentTitle, useBeats, useEachStep, useOnBeat } from './LeapMoment';
import { GiftImage, MomentFrog, PlusBubble } from './pieces';
import styles from './Moments.module.css';
import { PlusButton } from '@/components/ui/plus/PlusButton';

const WEEKS = 4;
const ARRIVE = 420;
const TITLE = ARRIVE + 620;
const FIRST_WEEK = TITLE + 620;
const WEEK_STEP = 210;
const TOTAL = FIRST_WEEK + WEEKS * WEEK_STEP + 180;
const BEATS = [ARRIVE, TITLE, ...Array.from({ length: WEEKS }, (_, i) => FIRST_WEEK + i * WEEK_STEP), TOTAL];
const WEEK_BEAT = 3;
const TOTAL_BEAT = BEATS.length;

export function PlusMoment({ view, open, onClose }: {
  view: LeapView;
  open: boolean;
  onClose: (unlock: boolean) => void;
}) {
  const reduce = useReducedMotion();
  const frog = useRef<FrogHandle>(null);
  const { beat, done, skip } = useBeats(open, BEATS);
  const weeks = upcomingPlusWeeks(view, WEEKS);
  const total = plusWeeksTotal(weeks);
  const shown = Math.max(0, Math.min(WEEKS, beat - WEEK_BEAT + 1));

  useOnBeat(open && beat >= 1, () => {
    playPop(3);
    hapticImpact();
    if (!reduce) frog.current?.fireEmote('surprised');
  });
  useEachStep(open && !reduce ? shown : 0, (step) => {
    playFlyLand((step - 1) * 2);
    hapticTick();
  });
  useOnBeat(open && beat >= TOTAL_BEAT, () => {
    playPurchaseFanfare(1);
    if (!reduce) frog.current?.fireEmote('loveHeartbeat');
  });

  const poke = () => {
    playPop(5);
    hapticTick();
    if (!reduce) frog.current?.fireEmote('hop');
  };
  return (
    <LeapMoment open={open} label="One more gift with Plus" mood={leapMood(view.league)} className={styles.pitching}
      onClose={() => onClose(false)} onSkip={done ? undefined : skip}>
      <MomentTitle id="plus" title="One more gift for you"
        body={beat >= 2 ? `You earned it with your weekly goal. Join Plus by ${weekEndDay(view.week.weekKey)} to open it.` : ' '} />
      <div className={styles.stage}>
        <LeapThrone league={view.league} className={styles.stageThrone}>
          <motion.span className={styles.plusHero} initial={false}
            animate={beat >= 1 ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: '-30dvh', scale: 0.5 }}
            transition={reduce ? { duration: 0 } : { type: 'spring', duration: 1, bounce: 0.3 }}>
            <PlusBubble view={view} rewards={view.week.chest.plusRewards} onClick={poke} />
          </motion.span>
          <span className={styles.seat}><MomentFrog ref={frog} /></span>
        </LeapThrone>
      </div>
      <MomentFooter show={beat >= WEEK_BEAT}>
        <div className={styles.weeks}>
          <strong>An extra gift for every weekly goal</strong>
          <ol>
            {weeks.map((week, i) => (
              <motion.li key={i} initial={false}
                animate={shown > i ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.4, y: 14 }}
                transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.5, bounce: 0.42 }}>
                <span><GiftImage view={view} rewards={week.rewards} /></span>
                {i ? `Week ${i + 1}` : 'This week'}
              </motion.li>
            ))}
          </ol>
          <motion.div className={styles.total} initial={false} animate={beat >= TOTAL_BEAT ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
            transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.5, bounce: 0.4 }}>
            <p>In {WEEKS} weeks you get</p>
            <span>
              <GiftImage view={view} rewards={weeks[weeks.length - 1]?.rewards ?? []} />
              <span><b>+{total.gifts}</b> {total.gifts === 1 ? 'gift' : 'gifts'}</span>
            </span>
            {total.flies > 0 && (
              <span>
                <FlyIcon textPx={26} alwaysPlay />
                <span><b>+{total.flies}</b> flies</span>
              </span>
            )}
          </motion.div>
        </div>
        <PlusButton title="Open it with Plus" onClick={(event) => { event.stopPropagation(); onClose(true); }} />
        <MomentButton quiet onClick={() => onClose(false)}>Not now</MomentButton>
      </MomentFooter>
    </LeapMoment>
  );
}
