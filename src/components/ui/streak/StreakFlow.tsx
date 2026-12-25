'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { ChevronRight, X } from 'lucide-react';
import { AdPlayIcon } from '@/components/ui/AdPlayIcon';
import { EMOTE_MS } from '@/lib/frogEmotes';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { SkipAdsLink } from '@/components/ui/gift-box/RewardCard';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { mutateInventoryCaches } from '@/hooks/useInventory';
import { addDaysToKey, localDayKey, patchStreakView } from '@/hooks/useLoginStreak';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useRewardGate } from '@/hooks/useRewardGate';
import { openShieldSheet, useShields } from '@/hooks/useShields';
import { playMilestone, playPop, playStreak } from '@/lib/catchSounds';
import { markFlyEarn } from '@/lib/flyEarn';
import { hapticCelebrate, hapticImpact, hapticSelect } from '@/lib/haptics';
import { maybeRequestAppRating } from '@/lib/rateApp';
import { lilyPadPrompt } from '@/lib/shields/display';
import { streakRevealMessage } from '@/lib/streak/revealMessage';
import { PLEDGE_DAYS } from '@/lib/streak/types';
import type {
  CheckInResult,
  LoginStreakGoalTierView,
  LoginStreakRescue,
  LoginStreakView,
} from '@/lib/streak/types';
import { cn } from '@/lib/utils';
import { announcePledgeMade } from '@/lib/widget/prompt';
import { LilyPadCard } from './LilyPadCard';
import {
  BOARD_HEIGHT,
  CorkBoard,
  InkStamp,
  PromiseCard,
  PromiseStage,
  STAGE_CLOSE,
  STAGE_EASE,
  STAGE_PRIMARY,
  STAGE_QUIET,
  STAGE_SECONDARY,
  StageCopy,
  StageSwap,
  TrailCard,
  dayCount,
  formatDayFromToday,
  numberWord,
  promiseSlots,
  stageFrogSize,
  viewRun,
  weekSlots,
  weekStartKey,
} from './PromiseCard';
import { PrizeShelf } from './PrizeShelf';
import { openPrizePeek, prizeWord } from '@/components/ui/win/prizePeek';
import { peekOf, shelfSlots, summaryPrizes, tierPrizes, type PrizeKind, type ShelfSlot } from './prizes';

export type StreakStep = 'reveal' | 'gifts' | 'commit' | 'made' | 'home';
export type FrogIndices = Partial<Record<'skin' | 'hat' | 'body' | 'hand_item', number>>;

const TAP_GUARD_MS = 450;

export function pledgeTiers(view: LoginStreakView): LoginStreakGoalTierView[] {
  return view.goalTiers.filter((tier) =>
    (PLEDGE_DAYS as readonly number[]).includes(tier.days),
  );
}

function onlyFlies(view: LoginStreakView, days: number) {
  const tier = view.goalTiers.find((entry) => entry.days === days);
  return !!tier && (tier.itemsWithheld || tier.rewards.every((reward) => reward.type === 'FLIES'));
}

function revealCopy(
  celebration: CheckInResult,
  view: LoginStreakView,
): { title: string; sub?: string } {
  const kept = celebration.goalEvent;
  if (kept) {
    return {
      title: 'Promise kept!',
      sub: `${numberWord(kept.days)} days, just like you said.`,
    };
  }
  if (celebration.shieldConsumedDays.length > 0) {
    return {
      title: 'A Lily Pad covered yesterday.',
      sub:
        view.shields > 0
          ? `Your streak is safe. ${numberWord(view.shields)} Lily ${view.shields === 1 ? 'Pad' : 'Pads'} left.`
          : 'Your streak is safe. That was your last Lily Pad.',
    };
  }
  if (view.count <= 1) {
    return view.longestStreak > 1
      ? {
          title: 'Day one of a new card.',
          sub: `Your best is ${view.longestStreak} days. One task a day adds a stamp.`,
        }
      : {
          title: 'Day one is on the card.',
          sub: 'Come back tomorrow to add another stamp.',
        };
  }
  const goal = view.goal;
  if (goal && goal.progress < goal.days) {
    const left = goal.days - goal.progress;
    return {
      title: `Day ${view.count}. ${left === 1 ? 'One stamp' : `${numberWord(left)} stamps`} to your gifts.`,
    };
  }
  const [title, sub] = streakRevealMessage({
    count: view.count,
    longestStreak: view.longestStreak,
    nextTierDays: null,
    dayOfWeek: new Date().getDay(),
  }).split('\n');
  return { title, sub };
}

function streakCard(celebration: CheckInResult | null, view: LoginStreakView) {
  const kept = celebration?.goalEvent;
  const covered = celebration?.shieldConsumedDays ?? [];
  if (kept) {
    return {
      title: `${kept.days}-day promise`,
      foot: 'Kept today',
      slotsLabel: `All ${kept.days} days stamped`,
      slots: promiseSlots({
        days: kept.days,
        progress: kept.days,
        freshDay: kept.days,
        fliesOnly: onlyFlies(view, kept.days),
      }),
    };
  }
  const goal = view.goal;
  if (goal && goal.progress < goal.days) {
    return {
      title: `${goal.days}-day promise`,
      foot: `ends ${formatDayFromToday(goal.days - goal.progress)}`,
      slotsLabel: `${goal.progress} of ${goal.days} days stamped`,
      slots: promiseSlots({
        days: goal.days,
        progress: goal.progress,
        freshDay: celebration ? goal.progress : 0,
        fliesOnly: onlyFlies(view, goal.days),
        badge: covered.length
          ? { slot: Math.max(0, goal.progress - 1), kind: 'lily', fresh: true }
          : undefined,
      }),
    };
  }
  const newBest = view.count > 1 && view.count >= view.longestStreak;
  return {
    title: 'This week',
    foot: newBest
      ? 'New best'
      : view.longestStreak > 1
        ? `Best ${view.longestStreak}`
        : undefined,
    slotsLabel: `This week, ${view.count} day streak`,
    slots: weekSlots({
      start: weekStartKey(localDayKey()),
      ...viewRun(view),
      freshToday: !!celebration,
      freshCoverKey: covered.length ? covered[covered.length - 1] : null,
    }),
  };
}

function homeCopy(view: LoginStreakView): { title: string; sub?: string } {
  const goal = view.goal;
  if (goal) {
    const left = Math.max(0, goal.days - goal.progress);
    return {
      title: `${left === 1 ? 'One day' : `${numberWord(left)} days`} to your gifts`,
      sub: `Finish one goal a day until ${formatDayFromToday(left)}.`,
    };
  }
  const sub = 'Promise your next days and fill the shelf with gifts.';
  if (view.count <= 0) return { title: 'Finish a goal to start your card.', sub };
  if (view.count > 1 && view.count >= view.longestStreak) {
    return { title: 'This is your best run yet.', sub };
  }
  const toBeat = view.longestStreak - view.count + 1;
  return view.longestStreak > 1
    ? { title: `${toBeat} more ${toBeat === 1 ? 'day' : 'days'} to beat your best.`, sub }
    : { title: 'Your card has started.', sub };
}

function BoardSwap({ id, children }: { id: string; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  return (
    <div className={cn('grid', BOARD_HEIGHT)}>
      <AnimatePresence initial={false}>
        <motion.div
          key={id}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
          animate={{
            opacity: 1,
            y: 0,
            transition: { duration: 0.32, delay: 0.1, ease: STAGE_EASE },
          }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeOut' } }}
          className="col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function DayPicker({
  tiers,
  selected,
  disabled,
  invalid,
  onChoose,
}: {
  tiers: LoginStreakGoalTierView[];
  selected: number | null;
  disabled: boolean;
  invalid: boolean;
  onChoose: (days: number) => void;
}) {
  return (
    <fieldset
      className="mt-3.5 w-full short-screen:mt-2.5"
      aria-labelledby="streak-goal-heading"
      aria-describedby={invalid ? 'streak-goal-error' : undefined}
      disabled={disabled}
    >
      <legend className="sr-only">Promise length</legend>
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, tiers.length)}, minmax(0, 1fr))` }}
      >
        {tiers.map((tier) => (
          <label
            key={tier.days}
            className={cn(
              'flex h-[52px] cursor-pointer items-center justify-center rounded-2xl text-[22px] font-black leading-none tabular-nums transition-[transform,background-color,color,box-shadow] duration-150 ease-out active:scale-95 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-[#1f3d1c] has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-[#fdf1d8] has-[:disabled]:cursor-wait short-screen:h-12',
              selected === tier.days
                ? 'bg-[#447d3f] text-white shadow-[0_3px_0_0_#2c511a]'
                : 'bg-[#fffaf0] text-[#2c511a] shadow-[0_3px_0_0_#e6d6ae]',
            )}
          >
            <input
              type="radio"
              name="streak-goal"
              value={tier.days}
              checked={selected === tier.days}
              onChange={() => onChoose(tier.days)}
              className="sr-only"
            />
            {tier.days}
            <span className="sr-only"> days</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function RescueRow({ rescue, onPatch }: { rescue: LoginStreakRescue; onPatch: () => void }) {
  return (
    <button
      type="button"
      onClick={onPatch}
      className="flex w-full items-center gap-2.5 rounded-2xl bg-[#fff1df] px-3 py-3 text-left text-[#5a2f0c] ring-2 ring-inset ring-[#e98a3c] transition-transform duration-150 ease-out active:scale-[0.98]"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full border-[3px] border-dashed border-[#e98a3c]">
        <Icon name="lilyPad" className="size-6 opacity-60" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-black">Patch yesterday</span>
        <span className="block text-xs font-semibold leading-snug">
          {rescue.previousCount > 0
            ? `Keeps your ${dayCount(rescue.previousCount)} streak. Today only.`
            : 'Keeps your habit streaks. Today only.'}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" strokeWidth={3} />
    </button>
  );
}

export function StreakFlow({
  entry,
  celebration,
  view: liveView,
  indices,
  rewardCatalog,
  isPremium,
  split,
  rescue = null,
  offerCommitment = false,
  commitReturnsHome = false,
  onPatch,
  onSkipCommit,
  onClose,
  preview = false,
}: {
  entry: StreakStep;
  celebration: CheckInResult | null;
  view: LoginStreakView;
  indices: FrogIndices;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  split: boolean;
  rescue?: LoginStreakRescue | null;
  offerCommitment?: boolean;
  commitReturnsHome?: boolean;
  onPatch?: () => void;
  onSkipCommit?: () => void;
  onClose: () => void;
  preview?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const frogRef = useRef<FrogHandle>(null);
  const shortScreen = useMediaQuery('(max-height: 760px)');
  const frogSize = stageFrogSize(split, shortScreen);

  const [step, setStep] = useState<StreakStep>(entry);
  const steppedAt = useRef(0);
  const [madeView, setMadeView] = useState<LoginStreakView | null>(null);
  const view = madeView ?? liveView;

  const [spotlight, setSpotlight] = useState<PrizeKind | null>(null);

  const go = (next: StreakStep) => {
    steppedAt.current = Date.now();
    setSpotlight(null);
    setStep(next);
  };
  const guarded = (action: () => void) => () => {
    if (Date.now() - steppedAt.current < TAP_GUARD_MS) return;
    action();
  };

  const [count, setCount] = useState(
    celebration
      ? Math.min(celebration.previousCount, Math.max(0, view.count - 1))
      : view.count,
  );
  const [popped, setPopped] = useState(entry !== 'reveal');
  const [landed, setLanded] = useState(false);
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [capDone, setCapDone] = useState(false);
  const kept = celebration?.goalEvent ?? null;
  const newBest = view.count > 1 && view.count >= view.longestStreak;
  const bigDay = !!kept || newBest;

  useEffect(() => {
    if (entry !== 'reveal') return;
    const minTimer = window.setTimeout(() => setMinDelayDone(true), 700);
    const capTimer = window.setTimeout(() => setCapDone(true), 2400);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(capTimer);
    };
  }, [entry]);

  const readyToPop = minDelayDone && (landed || capDone);
  useEffect(() => {
    if (!readyToPop || popped) return;
    setPopped(true);
    setCount(view.count);
    frogRef.current?.fireEmote(kept ? 'flip' : bigDay ? 'tada' : 'celebrate');
    if (bigDay) {
      confetti({
        particleCount: 90,
        spread: 80,
        startVelocity: 38,
        origin: { y: 0.3 },
        zIndex: 99999,
        colors: ['#e9a52b', '#fde68a', '#93df6e', '#447d3f', '#fffaf0'],
        disableForReducedMotion: true,
      });
      playMilestone();
    } else {
      playStreak();
    }
    hapticCelebrate();
  }, [readyToPop, popped, kept, bigDay, view.count]);

  const [flipped, setFlipped] = useState(!kept);
  useEffect(() => {
    if (!popped || flipped) return;
    const timer = window.setTimeout(() => setFlipped(true), EMOTE_MS.flip);
    return () => window.clearTimeout(timer);
  }, [popped, flipped]);

  const claimId = kept?.rewardSummary.doubleClaimId;
  const [flies, setFlies] = useState(kept?.rewardSummary.fliesGranted ?? 0);
  const [doubled, setDoubled] = useState(false);
  const canDouble = !!claimId && !doubled && flies > 0;
  const {
    mode,
    run,
    busy: doubling,
    error: doubleError,
    plusModal,
    skipAds,
  } = useRewardGate('streak_commitment_double', { preload: canDouble });

  const grantDouble = async () => {
    const res = await fetch('/api/rewards/double', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claimId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.granted) {
      throw new Error('Could not double this reward. Try again later.');
    }
    setDoubled(true);
    setFlies((current) => current * 2);
    frogRef.current?.fireEmote('celebrate');
    playPop(2);
    markFlyEarn();
    mutateInventoryCaches();
  };

  const wonSlots = useMemo<ShelfSlot[]>(
    () =>
      kept
        ? summaryPrizes(kept.rewardSummary, flies, rewardCatalog).map((prize) => ({
            kind: prize.kind,
            prize,
            fromDays: null,
          }))
        : [],
    [kept, flies, rewardCatalog],
  );

  const tiers = pledgeTiers(view);
  const lowestDays = tiers.length ? Math.min(...tiers.map((tier) => tier.days)) : null;
  const longestDays = tiers.length ? Math.max(...tiers.map((tier) => tier.days)) : null;
  const stepUp = tiers.find(
    (tier) =>
      tier.days === view.nextTierDays && tier.days !== lowestDays && tier.repeatIndex === 0,
  );
  const [pickedDays, setPickedDays] = useState<number | null>(null);
  const selectedDays = pickedDays ?? stepUp?.days ?? lowestDays;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = (days: number) => {
    if (busy) return;
    setPickedDays(days);
    setError(null);
    const unlocked = shelfSlots(tiers, days, rewardCatalog, isPremium)
      .filter((slot) => slot.fromDays === null)
      .filter((slot) => slots.some((shown) => shown.kind === slot.kind && shown.fromDays !== null))
      .pop();
    setSpotlight(unlocked?.kind ?? null);
    hapticSelect();
    playPop(Math.max(0, tiers.findIndex((tier) => tier.days === days)));
    frogRef.current?.fireEmote(
      days === longestDays ? 'celebrate' : days === lowestDays ? 'hop' : 'love',
    );
  };

  const pickPrize = (slot: ShelfSlot, from: Element) => {
    if (slot.fromDays !== null && step === 'commit') {
      choose(slot.fromDays);
      return;
    }
    const prizes = slots.flatMap((entry) => {
      const prize = peekOf(entry.prize, rewardCatalog);
      return prize ? [{ slot: entry, prize }] : [];
    });
    openPrizePeek({
      from,
      pick: slot,
      entries: prizes.map(({ slot: source, prize }) => {
        const { fromDays } = source;
        const days = fromDays ?? shelfDays;
        const word = prizeWord(prize);
        if (step === 'gifts') return { prize, source, status: 'won', how: `You kept your streak for ${days} days` };
        return {
          prize,
          source,
          status: 'win',
          tag: fromDays === null ? undefined : `${fromDays} days`,
          how: `Keep your streak for ${days} days to win ${word}`,
          progress: goal && fromDays === null && step !== 'commit' ? { have: goal.progress, total: days } : undefined,
        };
      }),
    });
  };

  const enterCommit = () => {
    go('commit');
    frogRef.current?.fireEmote('question');
  };

  const markMade = (next: LoginStreakView) => {
    setMadeView(next);
    go('made');
    hapticImpact();
    playStreak();
    frogRef.current?.fireEmote('celebrate');
  };

  const makePromise = async () => {
    if (busy || selectedDays === null) return;
    if (preview) {
      markMade({
        ...view,
        goal: {
          days: selectedDays,
          startCount: view.count,
          startDayKey: localDayKey(),
          progress: 0,
          stepCount: selectedDays + 1,
          stepsFilled: 1,
          payoutPercent: 100,
        },
      });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/streak/goal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          days: selectedDays,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const payload = res.ok ? await res.json() : null;
      if (payload?.view) {
        patchStreakView(payload.view);
        announcePledgeMade();
        markMade(payload.view);
        return;
      }
      setError('That didn’t go through. Try again.');
    } catch {
      setError('That didn’t go through. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const leaveCommit = () => {
    if (commitReturnsHome) go('home');
    else onClose();
  };
  const skipCommit = () => {
    onSkipCommit?.();
    leaveCommit();
  };

  const advanceFromReveal = () => {
    if (kept) {
      go('gifts');
      frogRef.current?.fireEmote('love');
      wonSlots.forEach((_, index) => window.setTimeout(() => playPop(index), 180 + index * 170));
    } else if (offerCommitment) {
      enterCommit();
    } else {
      onClose();
    }
  };
  const advanceFromGifts = () => {
    if (!view.goal && tiers.length) {
      enterCommit();
      return;
    }
    onClose();
    maybeRequestAppRating('streak_goal');
  };

  const offerPad = step === 'reveal' && !kept && !celebration?.rescue && !view.shields && view.count > 1;
  const { shields } = useShields(offerPad);
  const padPrompt =
    offerPad &&
    lilyPadPrompt(shields, view.count, !!celebration?.shieldConsumedDays.length);

  const card = useMemo(() => streakCard(celebration, liveView), [celebration, liveView]);

  const goal = view.goal;
  const goalTier = goal ? view.goalTiers.find((tier) => tier.days === goal.days) : undefined;
  const homeSlots = useMemo<ShelfSlot[]>(
    () =>
      goalTier
        ? tierPrizes(goalTier, rewardCatalog, isPremium).map((prize) => ({
            kind: prize.kind,
            prize,
            fromDays: null,
          }))
        : [],
    [goalTier, rewardCatalog, isPremium],
  );
  const shelfOnHome = step === 'home' && !!goal && homeSlots.length > 0;
  const shelfDays =
    step === 'gifts' ? (kept?.days ?? 0) : step === 'commit' ? (selectedDays ?? 0) : (goal?.days ?? 0);
  const onShelf = step === 'gifts' || step === 'commit' || step === 'made' || shelfOnHome;
  const slots =
    step === 'gifts'
      ? wonSlots
      : step === 'home'
        ? homeSlots
        : shelfSlots(tiers, shelfDays, rewardCatalog, isPremium);

  const spotlightNote = slots.find(
    (slot) => slot.kind === spotlight && slot.fromDays === null,
  )?.prize.note;

  const board = (
    <CorkBoard>
      <BoardSwap id={onShelf ? 'shelf' : 'card'}>
        {onShelf ? (
          <>
            <TrailCard
              count={shelfOnHome ? view.count : shelfDays}
              label={shelfOnHome ? 'day streak' : step === 'gifts' ? 'days kept' : 'days'}
              foot={
                step === 'gifts' ? (
                  <InkStamp tone="gold">Kept</InkStamp>
                ) : step === 'made' ? (
                  <InkStamp>Promised</InkStamp>
                ) : shelfOnHome
                  ? `${goal?.progress ?? 0} of ${shelfDays} days`
                  : `until ${formatDayFromToday(shelfDays, false)}`
              }
              days={shelfDays}
              progress={step === 'gifts' ? shelfDays : step === 'commit' ? 0 : (goal?.progress ?? 0)}
              promised={step !== 'commit'}
              freshPromise={step === 'made'}
              thud={step === 'made' ? 1 : 0}
            />
            <PrizeShelf
              slots={slots}
              catalog={rewardCatalog}
              moment={step === 'gifts' ? 'won' : step === 'made' ? 'cheer' : 'show'}
              onPick={pickPrize}
            />
          </>
        ) : (
          <>
            <p className="sr-only" aria-live="polite">
              {view.count} day streak
            </p>
            <PromiseCard
              count={step === 'home' ? view.count : count}
              lilyPads={view.shields}
              title={card.title}
              foot={card.foot}
              slots={card.slots}
              slotsLabel={card.slotsLabel}
              play={popped}
              thud={step === 'reveal' && popped ? 1 : 0}
              className="min-h-0 flex-1"
            />
          </>
        )}
      </BoardSwap>
    </CorkBoard>
  );

  const selectedTier = tiers.find((tier) => tier.days === selectedDays);
  let copy: React.ReactNode;
  if (step === 'reveal') {
    const text = celebration ? revealCopy(celebration, view) : { title: '' };
    copy = popped && <StageCopy title={text.title} sub={text.sub} />;
  } else if (step === 'gifts') {
    copy = (
      <StageCopy
        title={wonSlots.length > 1 ? 'These are all yours.' : 'This is yours.'}
        sub={
          spotlightNote ??
          (kept?.itemsWithheld
            ? 'You kept this one before, so it paid flies.'
            : 'You said it, and you did it.')
        }
      >
        {canDouble &&
          (mode === 'ad' ? (
            <button
              type="button"
              onClick={() => void run(grantDouble)}
              disabled={doubling}
              className={cn(STAGE_SECONDARY, 'mt-3')}
            >
              {!doubling && <AdPlayIcon className="h-5 w-5" strokeWidth={2.5} />}
              {doubling ? 'Loading ad…' : 'Double the flies'}
            </button>
          ) : (
            <PlusButton
              className="mt-3"
              onClick={() => void run(grantDouble)}
              busy={doubling}
              title={doubling ? 'Doubling…' : 'Double the flies with Plus'}
            />
          ))}
        {doubleError && (
          <p role="alert" className="mt-1.5 text-[13px] font-bold text-[#a3341f] dark:text-[#ffb4a3]">
            {doubleError}
          </p>
        )}
      </StageCopy>
    );
  } else if (step === 'commit') {
    copy = (
      <StageCopy
        titleId="streak-goal-heading"
        title={stepUp ? 'Ready for bigger gifts?' : 'How many days in a row?'}
        sub={
          error ? (
            <span id="streak-goal-error" role="alert" className="font-bold text-[#a3341f] dark:text-[#ffb4a3]">
              {error}
            </span>
          ) : spotlightNote ? (
            spotlightNote
          ) : selectedTier && selectedTier.payoutPercent < 100 ? (
            selectedTier.itemsWithheld
              ? 'You kept this one before, so it pays flies only.'
              : `You kept this one before, so flies pay ${selectedTier.payoutPercent}%.`
          ) : (
            'Finish one goal a day and the gifts are yours.'
          )
        }
      >
        <DayPicker
          tiers={tiers}
          selected={selectedDays}
          disabled={busy}
          invalid={!!error}
          onChoose={choose}
        />
      </StageCopy>
    );
  } else if (step === 'made') {
    copy = (
      <StageCopy
        title="Promise made."
        sub={
          spotlightNote ?? (goal
            ? `Your gifts wait here until ${formatDayFromToday(goal.days - goal.progress)}.`
            : undefined)
        }
      />
    );
  } else {
    const text = homeCopy(view);
    copy = (
      <StageCopy title={text.title} sub={spotlightNote ?? text.sub}>
        <div className="mt-3.5 flex flex-col gap-2.5 text-left">
          {rescue && onPatch && <RescueRow rescue={rescue} onPatch={onPatch} />}
          <LilyPadCard source="streak" />
        </div>
      </StageCopy>
    );
  }

  const canPromise = step === 'home' && !goal && tiers.length > 0;
  const primary =
    step === 'reveal'
      ? {
          label: kept ? 'Get my gifts' : offerCommitment ? 'Choose my streak goal' : 'Continue',
          onClick: advanceFromReveal,
        }
      : step === 'gifts'
        ? {
            label: !view.goal && tiers.length ? 'Make my next promise' : 'Continue',
            onClick: advanceFromGifts,
          }
        : step === 'commit'
          ? {
              label: busy ? 'Stamping…' : `I promise ${selectedDays} days`,
              onClick: () => void makePromise(),
            }
          : step === 'made'
            ? { label: 'Continue', onClick: leaveCommit }
            : canPromise
              ? { label: 'Make a promise', onClick: enterCommit }
              : { label: 'Done', onClick: onClose };

  let quiet: React.ReactNode = null;
  if (step === 'reveal' && padPrompt) {
    quiet = (
      <button
        type="button"
        onClick={() => openShieldSheet(null, padPrompt)}
        className={cn(STAGE_QUIET, 'inline-flex items-center justify-center gap-1.5')}
      >
        <Icon name="lilyPad" className="size-6" />
        {padPrompt === 'refill' ? 'Restock Lily Pads' : 'Protect my streak'}
      </button>
    );
  } else if (step === 'gifts' && canDouble && mode === 'ad') {
    quiet = (
      <SkipAdsLink
        label="Double it with Plus"
        placement="streak_commitment_double"
        disabled={doubling}
        onClick={() => skipAds(grantDouble)}
        className="max-w-[260px]"
      />
    );
  } else if (step === 'commit') {
    quiet = (
      <button type="button" onClick={skipCommit} disabled={busy} className={STAGE_QUIET}>
        Not now
      </button>
    );
  }

  return (
    <>
      <PromiseStage
        split={split}
        frogWidth={frogSize.width}
        frogHeight={frogSize.height}
        frog={
          <Frog
            ref={frogRef}
            width={frogSize.width}
            height={frogSize.height}
            indices={indices}
            emote={(step === 'reveal' && flipped) || step === 'home' ? 'love' : null}
            arrive={entry === 'reveal' ? 'drop' : 'rise'}
            onArrived={() => setLanded(true)}
          />
        }
        board={board}
        copy={
          <StageSwap id={step} className="min-h-[8.5rem] short-screen:min-h-[7.75rem]">
            {copy}
          </StageSwap>
        }
        actions={
          <motion.div
            initial={false}
            animate={popped ? { opacity: 1, y: 0 } : { opacity: 0, y: reduceMotion ? 0 : 8 }}
            transition={{ delay: popped && step === 'reveal' ? 0.25 : 0, duration: 0.3, ease: STAGE_EASE }}
            className={cn('flex flex-col gap-1.5', !popped && 'pointer-events-none')}
          >
            <button
              type="button"
              onClick={guarded(primary.onClick)}
              disabled={busy || (step === 'commit' && selectedDays === null)}
              className={STAGE_PRIMARY}
            >
              <StageSwap id={step} className="text-center">
                {primary.label}
              </StageSwap>
            </button>
            <div className="flex min-h-11 flex-col items-center justify-center">{quiet}</div>
          </motion.div>
        }
      />
      {(step === 'home' || step === 'commit') && (
        <button
          type="button"
          aria-label="Close streak"
          onClick={step === 'commit' ? skipCommit : onClose}
          className={cn('absolute right-4 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 md:top-4', STAGE_CLOSE)}
        >
          <X className="h-5 w-5" strokeWidth={3} />
        </button>
      )}
      {plusModal}
    </>
  );
}

const PROMISE_SNOOZE_KEY = 'streak.promiseSnoozeUntil';
const PROMISE_SNOOZE_DAYS = 3;

export function promiseSnoozed(userId?: string) {
  if (!userId) return false;
  try {
    const until = window.localStorage.getItem(`${PROMISE_SNOOZE_KEY}:${userId}`);
    return !!until && localDayKey() < until;
  } catch {
    return false;
  }
}

export function snoozePromiseAsk(userId?: string) {
  if (!userId) return;
  try {
    window.localStorage.setItem(
      `${PROMISE_SNOOZE_KEY}:${userId}`,
      addDaysToKey(localDayKey(), PROMISE_SNOOZE_DAYS),
    );
  } catch {
    /* ignored */
  }
}
