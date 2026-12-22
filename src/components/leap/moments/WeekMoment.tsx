'use client';

import { useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { FrogHandle } from '@/components/ui/frog';
import { enqueueQuestRewardReveal, type RevealCatalog } from '@/components/ui/questRewardReveal';
import { hapticCelebrate, hapticImpact } from '@/lib/haptics';
import { playLeapLand, playPop, playThwip } from '@/lib/catchSounds';
import type { LeapView, LeapWeekResult } from '@/lib/leap/types';
import { leagueArt } from '../leapCopy';
import { leapMood } from '../world/LeapWorld';
import { burstConfetti, LeapMoment, MomentButton, MomentFooter, MomentTitle, useBeats, useOnBeat } from './LeapMoment';
import { LilyPlace, Loot, MomentFrog, Splash } from './pieces';
import styles from './Moments.module.css';

const CROUCH = 750;
const JUMP = 970;
const AIR_MS = 760;
const LAND = JUMP + AIR_MS;
const GIFTS = LAND + 850;
const BEATS = [CROUCH, JUMP, LAND, GIFTS];
const GAP = 92;
const POSES = ['rest', 'crouch', 'air', 'land', 'land'];

export function weekResultPrizes(result: LeapWeekResult) {
  return (result.newItemIds?.length ?? 0) + (result.newBackgroundIds?.length ?? 0) + Math.max(0, result.newFlies ?? 0);
}

export function weekResultWorthShowing(result: LeapWeekResult) {
  return result.outcome === 'up' || weekResultPrizes(result) > 0;
}

export function revealWeekPrizes(result: LeapWeekResult, view: LeapView) {
  enqueueQuestRewardReveal(
    {
      fliesGranted: Math.max(0, result.newFlies ?? 0),
      grantedItemIds: result.newItemIds ?? [],
      grantedBackgroundIds: result.newBackgroundIds ?? [],
    },
    { catalog: view.rewardCatalog as RevealCatalog, isPremium: false },
  );
}

export function WeekMoment({ result, view, open, onClose, onPlus }: {
  result: LeapWeekResult;
  view: LeapView;
  open: boolean;
  onClose: (openPrize: boolean) => void;
  onPlus: () => void;
}) {
  const reduce = useReducedMotion();
  const frog = useRef<FrogHandle>(null);
  const { beat, done, skip } = useBeats(open, BEATS);
  const up = result.outcome === 'up';
  const prizes = weekResultPrizes(result) > 0;
  const jumped = up && beat >= 2;
  const landed = beat >= 3;
  const league = view.leagues[result.leagueAfter];
  const plusRewards = league?.plusWeekRewards ?? [];

  useOnBeat(open && up && beat >= 2, () => {
    playThwip({ duration: 0.26, reach: 1 });
    hapticImpact();
  });
  useOnBeat(open && landed, () => {
    if (!up) {
      playPop(3);
      if (!reduce) frog.current?.fireEmote('love');
      return;
    }
    playLeapLand();
    hapticCelebrate();
    burstConfetti();
    if (!reduce) frog.current?.fireEmote('tada');
  });

  const places = up ? [result.leagueBefore, result.leagueAfter] : [result.leagueAfter];
  return (
    <LeapMoment open={open} label={up ? `Welcome to ${league?.label}` : 'Last week’s gift'}
      mood={leapMood(jumped ? result.leagueAfter : up ? result.leagueBefore : result.leagueAfter)}
      onClose={() => onClose(false)} onSkip={done ? undefined : skip}>
      {up ? (
        <MomentTitle id={landed ? 'after' : 'before'}
          title={landed ? `${league?.label} League!` : 'You made it…'}
          body={landed ? 'A new corner of the pond, with better gifts.' : `${result.hops} tasks last week`} />
      ) : (
        <MomentTitle id="kept" title="We kept your gift safe"
          body="You reached last week’s goal and it’s still waiting for you." />
      )}
      <div className={styles.stage}>
        <div className={styles.track} data-jumped={jumped || undefined}>
          {places.map((place, i) => (
            <span key={place} className={styles.place} style={{ left: `${i * GAP}%` }}>
              <LilyPlace league={place} src={leagueArt(place)} dip={landed && i === places.length - 1} crouch={i === 0 && up && beat === 1}>
                <Splash on={landed && up && i === places.length - 1} />
              </LilyPlace>
            </span>
          ))}
        </div>
        <span className={styles.leaper} data-pose={up ? POSES[beat] : undefined}>
          <MomentFrog ref={frog} />
        </span>
      </div>
      <MomentFooter show={done}>
        {up && league && (
          <>
            <Loot view={view} rewards={league.weekRewards} label="Your weekly gift now" />
            {plusRewards.length > 0 && (
              <Loot view={view} rewards={plusRewards} plus label={view.isPremium ? 'Plus adds' : 'Plus adds every week'}
                onClick={view.isPremium ? undefined : onPlus} />
            )}
          </>
        )}
        <MomentButton onClick={() => onClose(prizes)}>
          {prizes ? 'Open last week’s gift' : 'Start the new week'}
        </MomentButton>
      </MomentFooter>
    </LeapMoment>
  );
}
