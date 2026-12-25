'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { FrogHandle } from '@/components/ui/frog';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { openPrizePeek } from '@/components/ui/win/prizePeek';
import { enqueueQuestRewardReveal, type RevealCatalog } from '@/components/ui/questRewardReveal';
import { hapticCelebrate, hapticImpact } from '@/lib/haptics';
import { playLeapLand, playPop, playThwip, playTick } from '@/lib/catchSounds';
import type { BonusReward, LeapView, LeapWeekResult } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { leagueTitle, tasksWord } from '../leapCopy';
import { leapPeek } from '../leapPeek';
import { flowerSeat, LeapThrone } from '../world/LeapThrone';
import { leapMood } from '../world/LeapWorld';
import { burstConfetti, LeapMoment, MomentButton, MomentFooter, MomentTitle, useBeats, useOnBeat } from './LeapMoment';
import { GiftPads, padBeats, padGifts, padsEnd, padTurns, usePadSounds } from './GiftPads';
import { MomentFrog, Splash } from './pieces';
import { CollectButton, PlacePrize, PlaceTag, useWeekPlace } from './WeekPlace';
import styles from './Moments.module.css';

const CROUCH = 750;
const JUMP = 970;
const AIR_MS = 760;
const LAND = JUMP + AIR_MS;
const READY = LAND + 700;
const BEATS = [CROUCH, JUMP, LAND, READY];
const GIFTS = 1000;
const GAP = 124;
const POSES = ['rest', 'crouch', 'air', 'land', 'land'];

export function weekResultPrizes(result: LeapWeekResult) {
  return (result.newItemIds?.length ?? 0) + (result.newBackgroundIds?.length ?? 0) + Math.max(0, result.newFlies ?? 0);
}

export function weekResultWorthShowing(result: LeapWeekResult) {
  return result.outcome === 'up' || !!result.place || weekResultPrizes(result) > 0;
}

export function revealWeekPrizes(result: LeapWeekResult, view: LeapView, flyBalance?: number) {
  enqueueQuestRewardReveal(
    {
      fliesGranted: Math.max(0, result.newFlies ?? 0),
      flyBalanceAfter: flyBalance,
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
  const place = result.place ?? null;
  const firstPage = place ? 'place' : 'leap';
  const [page, setPage] = useState<'place' | 'leap' | 'gifts'>(firstPage);
  const placing = page === 'place' && !!place;
  const { beat, done, skip } = useBeats(open && !placing, BEATS);
  const up = result.outcome === 'up';
  const prizes = weekResultPrizes(result) > 0;
  const placed = useWeekPlace({
    active: open && placing, place, frog,
    onCollected: () => (up || prizes ? setPage('leap') : onClose(false)),
  });
  const jumped = up && beat >= 2;
  const landed = beat >= 3;
  const league = view.leagues[result.leagueAfter];
  const before = view.leagues[result.leagueBefore];
  const free = padGifts(view, league?.weekRewards ?? [], before?.weekRewards);
  const plus = padGifts(view, league?.plusWeekRewards ?? []);
  const gifting = page === 'gifts';
  const turns = padTurns(free);
  const freeEnd = padsEnd(GIFTS, turns) + 760;
  const gifts = useBeats(open && gifting, [
    ...padBeats(GIFTS, turns),
    freeEnd,
    ...padBeats(freeEnd + 260, plus.length),
    padsEnd(freeEnd + 260, plus.length) + 380,
  ]);
  const plusLocal = gifts.beat - turns * 2 - 1;
  const peek = (pick: BonusReward, from: Element) => openPrizePeek({
    from,
    pick,
    entries: [
      ...leapPeek(view, result.leagueAfter, 'free', free.map((gift) => gift.reward)),
      ...leapPeek(view, result.leagueAfter, 'plus', plus.map((gift) => gift.reward), { onUpgrade: onPlus }),
    ],
  });
  const target = league?.taskGoal;

  useEffect(() => {
    if (!open) setPage(firstPage);
  }, [open, firstPage]);
  usePadSounds(open && gifting, free, gifts.beat);
  usePadSounds(open && gifting, plus, plusLocal, !view.isPremium);
  useOnBeat(open && up && beat >= 2, () => {
    playThwip({ duration: 0.26, reach: 1 });
    hapticImpact();
  });
  useOnBeat(open && !placing && landed, () => {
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

  const places = placing ? [result.leagueBefore] : up ? [result.leagueBefore, result.leagueAfter] : [result.leagueAfter];
  const track = (layer: 'back' | 'front') => (
    <div className={styles.track} data-jumped={jumped || undefined} data-layer={layer}>
      {places.map((place, i) => (
        <span key={place} className={styles.place} style={{ left: `${i * GAP}%` }}>
          <LeapThrone league={place} layer={layer} className={styles.stageThrone}
            dip={landed && i === places.length - 1} crouch={i === 0 && up && beat === 1} />
          {layer === 'back' && <Splash on={landed && up && i === places.length - 1} />}
        </span>
      ))}
    </div>
  );
  const finish = (
    <MomentButton onClick={() => onClose(prizes)}>
      {prizes ? 'Open last week’s gift' : 'Start the new week'}
    </MomentButton>
  );
  const flow = placing ? placed : gifting ? gifts : { done, skip };
  return (
    <LeapMoment open={open} label={placing ? `You finished #${place.rank}` : up ? `Welcome to ${league?.label}` : 'Last week’s gift'}
      mood={leapMood(placing ? result.leagueBefore : jumped ? result.leagueAfter : up ? result.leagueBefore : result.leagueAfter)}
      className={cn(gifting && styles.gifting)}
      onClose={() => onClose(false)} onSkip={flow.done ? undefined : flow.skip}>
      {placing ? (
        <MomentTitle id={placed.ranked ? 'ranked' : 'ranking'}
          title={placed.ranked ? `You finished #${place.rank} in ${before?.label}` : 'Last week’s results'}
          body={placed.ranked ? `You won ${place.flies} flies.` : leagueTitle(before?.label)} />
      ) : gifting ? (
        <MomentTitle id="gifts" title="Your gifts got better"
          body={target ? `Finish ${tasksWord(target)} a week to win these.` : 'Reach your weekly goal to win these.'} />
      ) : up ? (
        <MomentTitle id={landed ? 'after' : 'before'}
          title={landed ? `Welcome to ${league?.label}!` : 'You’re moving up!'}
          body={landed ? 'You’re in a higher league, so your weekly gifts are better too.' : `You finished ${tasksWord(result.hops)} last week.`} />
      ) : (
        <MomentTitle id="kept" title="We kept your gift safe"
          body="You reached last week’s goal but didn’t open your gift. It’s still yours." />
      )}
      {!gifting && (
        <div className={styles.stage}>
          {track('back')}
          <span className={styles.leaper} data-flower={flowerSeat(jumped || !up ? result.leagueAfter : result.leagueBefore) || undefined}
            data-pose={up ? POSES[beat] : undefined}>
            <MomentFrog ref={frog} />
            {placing && <PlaceTag state={placed} />}
          </span>
          {track('front')}
        </div>
      )}
      {placing && <PlacePrize state={placed} flies={place.flies} stillWrapped={Math.max(0, result.newFlies ?? 0)} />}
      {gifting && (
        <div className={styles.weekGifts}>
          <GiftPads view={view} gifts={free} local={gifts.beat} ready={gifts.done} onPeek={peek} />
          {plus.length > 0 && (
            <motion.div className={styles.plusOffer} initial={false} inert={plusLocal < 0}
              animate={{ opacity: plusLocal >= 0 ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.24 }}>
              <strong><Icon name="frogPlus" />{view.isPremium ? 'Plus adds these too' : 'Plus adds these every week'}</strong>
              <GiftPads view={view} gifts={plus} local={plusLocal} plus small sealed={!view.isPremium}
                ready={gifts.done} onPeek={peek} />
              {!view.isPremium && (
                <PlusButton title="Get them with Plus" onClick={(event) => { event.stopPropagation(); onPlus(); }} />
              )}
            </motion.div>
          )}
        </div>
      )}
      <MomentFooter show={placing ? placed.ready : flow.done}>
        {placing
          ? <CollectButton state={placed} flies={place.flies} />
          : up && league && !gifting
          ? <MomentButton onClick={() => { playTick(); setPage('gifts'); }}>See your new gifts</MomentButton>
          : finish}
      </MomentFooter>
    </LeapMoment>
  );
}
