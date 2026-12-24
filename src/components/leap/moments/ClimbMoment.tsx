'use client';

import { useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { FrogHandle } from '@/components/ui/frog';
import { LeagueFrogFace } from '@/components/ui/BuddyBadge';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { hapticCelebrate, hapticTick } from '@/lib/haptics';
import { playFlyLand, playLeapLand } from '@/lib/catchSounds';
import type { LeapBoardView } from '@/lib/leap/board';
import type { LeapView } from '@/lib/leap/types';
import { leagueName, leagueTitle, tasksWord } from '../leapCopy';
import { LeapThrone } from '../world/LeapThrone';
import { leapMood } from '../world/LeapWorld';
import { burstConfetti, LeapMoment, MomentButton, MomentFooter, MomentTitle, useBeats, useEachStep, useOnBeat } from './LeapMoment';
import { MomentFrog } from './pieces';
import styles from './Moments.module.css';

const START = 700;
const STEP = 300;
const ROW = 56;
const ROOMY = '(min-height: 792px), (max-width: 767px) and (min-height: 760px)';
const TINY = '(max-height: 600px), (min-width: 768px) and (max-height: 690px)';

export type Climb = { board: LeapBoardView; from: number };

export function ClimbMoment({ view, climb, open, onClose }: {
  view: LeapView;
  climb: Climb;
  open: boolean;
  onClose: (toLeague: boolean) => void;
}) {
  const reduce = useReducedMotion();
  const frog = useRef<FrogHandle>(null);
  const { indices } = useWardrobeIndices(open);
  const { board, from } = climb;
  const rank = board.myRank;
  const near = board.near ?? [];
  const above = near.filter((entry) => entry.rank < rank).slice(-1);
  const roomy = useMediaQuery(ROOMY);
  const tiny = useMediaQuery(TINY);
  const passed = near.filter((entry) => entry.rank > rank).slice(0, Math.min(roomy ? 3 : tiny ? 1 : 2, from - rank));
  const steps = passed.length;
  const { beat, skip } = useBeats(open, [
    ...Array.from({ length: steps }, (_, i) => START + i * STEP),
    START + steps * STEP + 160,
    START + steps * STEP + 620,
  ]);
  const moved = Math.min(beat, steps);
  const arrived = beat > steps;
  const ready = beat > steps + 1;
  const shownRank = moved === 0 ? from : arrived || !steps ? rank : Math.round(from - ((from - rank) * moved) / steps);
  const slot = above.length + steps - moved;

  useEachStep(open && !reduce ? moved : 0, (step) => {
    playFlyLand(step + 1);
    hapticTick();
  });
  useOnBeat(open && arrived, () => {
    playLeapLand();
    hapticCelebrate();
    burstConfetti();
    if (!reduce) frog.current?.fireEmote(rank === 1 ? 'flip' : rank <= 3 ? 'tada' : 'celebrate');
  });

  const places = from - rank;
  const title = rank === 1 ? 'You’re in first place!' : rank <= 3 ? 'You’re in the top 3!' : `Up ${places} places!`;
  const spring = reduce ? { duration: 0 } : { type: 'spring' as const, duration: 0.42, bounce: 0.18 };
  return (
    <LeapMoment open={open} label={title} mood={leapMood(view.league)} className={styles.climbing}
      onClose={() => onClose(false)} onSkip={ready ? undefined : skip}>
      <MomentTitle id={arrived ? 'done' : 'go'} title={arrived ? title : 'Look at you go!'}
        body={arrived ? `You passed ${places} frogs in ${leagueName(view)} this week.` : leagueTitle(leagueName(view))} />
      <div className={styles.stage}>
        <LeapThrone league={view.league} className={styles.stageThrone} dip={arrived}>
          <span className={styles.seat}><MomentFrog ref={frog} /></span>
          <span className={styles.rank} data-done={arrived || undefined}>#{shownRank}</span>
        </LeapThrone>
      </div>
      <div className={styles.board} style={{ height: ROW * (above.length + steps + 1) + 12 }}>
        {above.map((entry) => (
          <BoardRow key={entry.rank} y={0} spring={spring} rank={entry.rank} name={entry.frogName}
            face={entry.indices} hops={entry.hops} />
        ))}
        {passed.map((entry, i) => {
          const isPassed = steps - i <= moved;
          return (
            <BoardRow key={entry.rank} y={(above.length + i + (isPassed ? 1 : 0)) * ROW} spring={spring}
              rank={isPassed ? entry.rank : entry.rank - 1} name={entry.frogName} face={entry.indices} hops={entry.hops} />
          );
        })}
        <BoardRow me y={slot * ROW} spring={spring} rank={shownRank} name="You" face={indices} hops={board.myHops} glow={arrived} />
      </div>
      <MomentFooter show={ready}>
        <MomentButton onClick={() => onClose(false)}>Keep hopping</MomentButton>
      </MomentFooter>
    </LeapMoment>
  );
}

function BoardRow({ y, spring, rank, name, face, hops, me = false, glow = false }: {
  y: number;
  spring: object;
  rank: number;
  name: string;
  face: LeapBoardView['faces'][number];
  hops: number;
  me?: boolean;
  glow?: boolean;
}) {
  return (
    <motion.div className={styles.row} data-me={me || undefined} data-glow={glow || undefined}
      initial={false} animate={{ y }} transition={spring}>
      <b>{rank}</b>
      <LeagueFrogFace indices={face} />
      <span>{name}</span>
      <em>{tasksWord(hops)}</em>
    </motion.div>
  );
}
