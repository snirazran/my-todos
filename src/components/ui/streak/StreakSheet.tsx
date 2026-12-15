'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Flame, Trophy, X, ChevronRight } from 'lucide-react';
import { PLEDGE_DAYS } from '@/lib/streak/types';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { cn } from '@/lib/utils';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { hapticCelebrate, hapticImpact, hapticSelect } from '@/lib/haptics';
import { playCelebrate } from '@/lib/catchSounds';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { SheetEnteredContext } from '@/lib/sheetEntered';
import {
  useLoginStreak,
  openStreakSheet,
  patchStreakView,
  addDaysToKey,
  localDayKey,
} from '@/hooks/useLoginStreak';
import { useInventory } from '@/hooks/useInventory';
import { Icon } from '@/components/ui/Icon';
import {
  RewardTile,
  rewardLabel,
  type QuestRewardCatalogItem,
} from '@/components/ui/QuestCards';
import { rewardStackTileStyle } from '@/lib/questClaims';
import { CATALOG } from '@/lib/skins/catalog';
import { warmFrogStamps, type FrogStampIndices } from '@/lib/frogStampEngine';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import { announcePledgeMade } from '@/lib/widget/prompt';
import type { QuestReward } from '@/lib/quests/types';
import { openShieldSheet } from '@/hooks/useShields';
import { StreakCelebration } from './StreakCelebration';
import { maybeRequestAppRating } from '@/lib/rateApp';
import { streakRevealMessage } from '@/lib/streak/revealMessage';
import {
  CorkBoard,
  PromiseCard,
  PromiseStage,
  STAGE_CLOSE,
  STAGE_EASE,
  STAGE_PRIMARY,
  STAGE_QUIET,
  StageCopy,
  dayCount,
  formatDayFromToday,
  numberWord,
  promiseSlots,
  stageFrogSize,
  viewRun,
  weekSlots,
  weekStartKey,
} from './PromiseCard';
import type {
  CheckInResult,
  LoginStreakRescue,
  LoginStreakReward,
  LoginStreakView,
} from '@/lib/streak/types';

type Step = 'reveal' | 'rewards' | 'commit' | 'home';

// `STREAK_FREEZE` is what tiers authored before the shield merge still say.
const isShieldReward = (reward: LoginStreakReward) =>
  reward.type === 'SHIELD' || (reward.type as string) === 'STREAK_FREEZE';

const SKIN_ROLL_RARITY_LABEL: Record<string, string> = {
  common: 'New',
  uncommon: 'New',
  rare: 'Special',
  epic: 'Super special',
  legendary: 'Legendary',
};

const SKIN_ROLL_SAMPLE = 6;
const SKIN_ROLL_STAMP_CSS = 96;

/** Matches REWARD_TILE_TONE, so the chip reads as the tile it is promising. */
const SKIN_ROLL_RARITY_CHIP: Record<string, string> = {
  common: 'border-slate-300/60 bg-slate-500/10 text-slate-600 dark:text-slate-300',
  uncommon:
    'border-emerald-400/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
  rare: 'border-sky-400/50 bg-sky-500/12 text-sky-700 dark:text-sky-400',
  epic: 'border-violet-400/50 bg-violet-500/12 text-violet-700 dark:text-violet-400',
  legendary:
    'border-amber-400/50 bg-amber-500/12 text-amber-700 dark:text-amber-400',
};

function skinRollFloor(rewards: LoginStreakReward[]): string | null {
  const roll = rewards.find(
    (reward) => (reward as { type?: string }).type === 'SKIN_ROLL',
  ) as { minRarity?: string } | undefined;
  return roll?.minRarity ?? null;
}


const SKIN_ROLL_RARITY_ORDER = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
] as const;

const REWARD_TILE_FRAME =
  'relative flex h-11 w-11 items-center justify-center overflow-visible rounded-xl border-2 shadow-sm';

/** A Lily Pad in the same frame a reward tile uses — it is a prize, not a note. */
function LilyPadTile({ count, className }: { count: number; className?: string }) {
  return (
    <span
      className={cn(
        REWARD_TILE_FRAME,
        'border-emerald-400 bg-gradient-to-br from-emerald-100 to-emerald-50 shadow-emerald-900/10 dark:from-emerald-900 dark:to-emerald-950',
        className,
      )}
      title={`${count} Lily Pad${count === 1 ? '' : 's'}`}
    >
      <Icon name="lilyPad" label="Lily Pad" className="h-[62%] w-[62%]" />
      {count > 1 && (
        <span className="absolute -right-1.5 -top-1.5 z-30 flex min-w-5 items-center justify-center rounded-md border border-white/10 bg-black/55 px-1 text-[9px] font-bold leading-[16px] tracking-wide text-white shadow-sm backdrop-blur-sm">
          ×{count}
        </span>
      )}
    </span>
  );
}

/**
 * A guaranteed skin has no identity until it is drawn, so the tile shows what
 * the promise covers by cycling through the eligible wearables — the rarity is
 * fixed, the skin is not.
 */
function SkinRollTile({
  minRarity,
  rewardCatalog,
  isPremium,
  className = 'h-11 w-11 rounded-xl',
}: {
  minRarity: string;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const options = useMemo(
    () => skinRollOptions(rewardCatalog, minRarity),
    [rewardCatalog, minRarity],
  );

  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduceMotion || options.length <= 1) return;
    const timer = window.setInterval(() => {
      setShown((current) => {
        let next = current;
        while (next === current) {
          next = Math.floor(Math.random() * options.length);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [reduceMotion, options.length]);

  const itemId = options[shown % Math.max(1, options.length)];
  if (!itemId) return null;

  return (
    <RewardTile
      reward={{ type: 'ITEM', itemId }}
      rewardCatalog={rewardCatalog}
      isPremium={isPremium}
      compact
      hideBadge
      still
      className={className}
      frogClassName="h-[142%] w-[142%] -translate-y-[20%]"
    />
  );
}

function skinRollOptions(
  rewardCatalog: Record<string, QuestRewardCatalogItem>,
  minRarity: string,
): string[] {
  const floor = SKIN_ROLL_RARITY_ORDER.indexOf(
    minRarity as (typeof SKIN_ROLL_RARITY_ORDER)[number],
  );
  const ids = Object.values(rewardCatalog)
    .filter(
      (item) =>
        item.slot !== 'container' &&
        item.slot !== 'background' &&
        SKIN_ROLL_RARITY_ORDER.indexOf(
          item.rarity as (typeof SKIN_ROLL_RARITY_ORDER)[number],
        ) >= Math.max(0, floor),
    )
    .map((item) => item.id);
  const step = Math.max(1, Math.ceil(ids.length / SKIN_ROLL_SAMPLE));
  return ids.filter((_, index) => index % step === 0).slice(0, SKIN_ROLL_SAMPLE);
}

function skinRollStampIndices(item: QuestRewardCatalogItem): FrogStampIndices {
  return {
    skin: item.slot === 'skin' ? item.riveIndex : 0,
    mood: 0,
    hat: item.slot === 'hat' ? item.riveIndex : 0,
    body: item.slot === 'body' ? item.riveIndex : 0,
    hand_item: item.slot === 'hand_item' ? item.riveIndex : 0,
  };
}

function useWarmSkinRolls(
  tiers: { rewards: LoginStreakReward[] }[],
  rewardCatalog: Record<string, QuestRewardCatalogItem>,
) {
  const key = tiers.map((tier) => skinRollFloor(tier.rewards) ?? '').join('|');
  useEffect(() => {
    const floors = Array.from(
      new Set(
        tiers
          .map((tier) => skinRollFloor(tier.rewards))
          .filter((floor): floor is string => !!floor),
      ),
    );
    if (floors.length === 0) return;
    const indices = floors.flatMap((floor) =>
      skinRollOptions(rewardCatalog, floor).map((id) =>
        skinRollStampIndices(rewardCatalog[id]),
      ),
    );
    let cancel: (() => void) | null = null;
    const timer = window.setTimeout(() => {
      cancel = warmFrogStamps(
        indices,
        Math.round(SKIN_ROLL_STAMP_CSS * riveDevicePixelRatio()),
      );
    }, 450);
    return () => {
      window.clearTimeout(timer);
      cancel?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, rewardCatalog]);
}

/**
 * A pledge's prizes drawn the way an objective's are: one fanned stack of
 * reward tiles. Lily Pads and guaranteed skins are not catalog items, so they
 * get purpose-built tiles, but they join the same fan rather than sitting off
 * to the side. The rarity promise rides beside the stack, never over the art.
 */
export function PledgeRewardTiles({
  rewards,
  rewardCatalog,
  isPremium,
  hydrateDelayMs = 0,
  paused = false,
  still = false,
  flatLimit,
}: {
  rewards: LoginStreakReward[];
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  flatLimit?: number;
  /** Staggered so four tiers' worth of artwork never parses in one frame. */
  hydrateDelayMs?: number;
  /** Only the selected tier animates; the rest hold a still frame. */
  paused?: boolean;
  still?: boolean;
}) {
  const itemRewards = rewards.filter(
    (reward) =>
      !isShieldReward(reward) &&
      (reward as { type?: string }).type !== 'SKIN_ROLL',
  ) as QuestReward[];
  const shields = rewards.reduce(
    (sum, reward) =>
      isShieldReward(reward) ? sum + ((reward as any).amount ?? 1) : sum,
    0,
  );
  const skinFloor = skinRollFloor(rewards);

  const tiles: { key: string; node: React.ReactNode }[] = itemRewards
    .slice(0, 3)
    .map((reward, index) => ({
      key: `${index}-${reward.type}-${reward.itemId ?? ''}`,
      node: (
        <RewardTile
          reward={reward}
          rewardCatalog={rewardCatalog}
          isPremium={isPremium}
          compact
          className="h-11 w-11 rounded-xl"
          flySize={30}
          hydrateDelayMs={hydrateDelayMs + index * 90}
          paused={paused}
          still={still}
          giftAnimation={index === 0 ? 'box_shake' : undefined}
          flyOversample={flatLimit ? 2 : undefined}
        />
      ),
    }));
  if (shields > 0) {
    tiles.push({ key: 'shield', node: <LilyPadTile count={shields} /> });
  }
  if (skinFloor) {
    tiles.push({
      key: 'skin',
      node: (
        <SkinRollTile
          minRarity={skinFloor}
          rewardCatalog={rewardCatalog}
          isPremium={isPremium}
        />
      ),
    });
  }

  if (flatLimit) {
    const ordered = skinFloor ? [tiles[tiles.length - 1], ...tiles.slice(0, -1)] : tiles;
    const overflow = ordered.length > flatLimit;
    const shown = ordered.slice(0, overflow ? flatLimit - 1 : flatLimit);
    return (
      <span className="flex shrink-0 items-center gap-1.5">
        {shown.map((tile) => (
          <span key={tile.key} className="relative">
            {tile.node}
          </span>
        ))}
        {overflow && (
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-muted text-[13px] font-black tabular-nums text-muted-foreground">
            +{ordered.length - shown.length}
          </span>
        )}
      </span>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <span className="relative flex shrink-0 items-center">
        {tiles.map((tile, index) => (
          <span
            key={tile.key}
            className="relative"
            style={rewardStackTileStyle(index, tiles.length)}
          >
            {tile.node}
          </span>
        ))}
      </span>
      {skinFloor && (
        <span
          className={cn(
            'shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-black',
            SKIN_ROLL_RARITY_CHIP[skinFloor] ?? SKIN_ROLL_RARITY_CHIP.rare,
          )}
        >
          {SKIN_ROLL_RARITY_LABEL[skinFloor] ?? 'New'} outfit
        </span>
      )}
    </span>
  );
}

function WeekStrip({
  view,
  light = false,
}: {
  view: LoginStreakView;
  light?: boolean;
}) {
  const today = localDayKey();
  const days = useMemo(() => {
    const weekStart = addDaysToKey(
      today,
      -new Date(`${today}T12:00:00`).getDay(),
    );
    return Array.from({ length: 7 }, (_, i) => addDaysToKey(weekStart, i));
  }, [today]);
  const runStart = useMemo(() => {
    if (view.count <= 0 || !view.lastDayKey) return null;
    const frozen = new Set(view.shieldedDayKeys);
    let cursor = view.lastDayKey;
    let remaining = view.count;
    for (let i = view.count + frozen.size; i > 0; i--) {
      if (!frozen.has(cursor)) remaining -= 1;
      if (remaining <= 0) break;
      cursor = addDaysToKey(cursor, -1);
    }
    return cursor;
  }, [view.count, view.lastDayKey, view.shieldedDayKeys]);

  return (
    <ul
      aria-label="This week"
      className="mt-6 grid w-full max-w-sm grid-cols-7 gap-1.5 short-screen:mt-3 short-screen:gap-1 md:mt-7"
    >
      {days.map((dayKey, i) => {
        const frozen = view.shieldedDayKeys.includes(dayKey);
        const lit =
          !!runStart && dayKey >= runStart && dayKey <= view.lastDayKey;
        const isToday = dayKey === today;
        const future = dayKey > today;
        const pendingToday = isToday && !lit && !frozen;
        const date = new Date(`${dayKey}T12:00:00`);
        const label = date.toLocaleDateString('en-US', { weekday: 'narrow' });
        const longLabel = date.toLocaleDateString('en-US', { weekday: 'long' });
        const state = frozen
          ? 'covered by a Lily Pad'
          : lit
            ? 'streak kept'
            : pendingToday
              ? 'not done yet'
              : future
                ? 'upcoming'
                : 'no streak';
        return (
          <li
            key={dayKey}
            aria-label={`${longLabel}${isToday ? ', today' : ''}, ${state}`}
            className="flex flex-col items-center gap-1.5 short-screen:gap-1"
          >
            <span
              aria-hidden
              className={cn(
                'text-[12px] font-black',
                light
                  ? 'text-white drop-shadow-[0_1px_2px_rgba(124,45,18,0.6)]'
                  : isToday
                    ? 'text-foreground'
                    : 'text-muted-foreground',
              )}
            >
              {label}
            </span>
            <motion.div
              aria-hidden
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{
                delay: 0.05 * i,
                type: 'spring',
                stiffness: 400,
                damping: 22,
              }}
              className={cn(
                'grid h-10 w-10 place-items-center rounded-full short-screen:h-8 short-screen:w-8',
                frozen
                  ? light
                    ? 'bg-white'
                    : 'bg-emerald-100 dark:bg-emerald-500/15'
                  : lit
                    ? light
                      ? 'bg-white text-orange-500'
                      : 'bg-orange-100 text-orange-500 dark:bg-orange-500/15'
                    : pendingToday
                      ? light
                        ? 'border-2 border-dashed border-white text-white/80'
                        : 'border-2 border-dashed border-orange-400 text-orange-400'
                      : future
                        ? light
                          ? 'border-2 border-dashed border-white/40'
                          : 'border-2 border-dashed border-border'
                        : light
                          ? 'bg-orange-950/25 text-white/60'
                          : 'bg-muted text-muted-foreground',
                isToday &&
                  !pendingToday &&
                  (light
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-transparent'
                    : 'ring-2 ring-orange-400 ring-offset-2 ring-offset-background'),
              )}
            >
              {frozen ? (
                <Icon name="lilyPad" className="h-4 w-4" />
              ) : lit ? (
                <Flame className="w-4 h-4 fill-current" />
              ) : pendingToday ? (
                <Flame className="w-4 h-4" />
              ) : future ? null : (
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
              )}
            </motion.div>
          </li>
        );
      })}
    </ul>
  );
}

type FrogIndices = Partial<Record<'skin' | 'hat' | 'body' | 'hand_item', number>>;

const PROMISE_SNOOZE_KEY = 'streak.promiseSnoozeUntil';
const PROMISE_SNOOZE_DAYS = 3;

function promiseSnoozed() {
  try {
    const until = window.localStorage.getItem(PROMISE_SNOOZE_KEY);
    return !!until && localDayKey() < until;
  } catch {
    return false;
  }
}

function snoozePromiseAsk() {
  try {
    window.localStorage.setItem(
      PROMISE_SNOOZE_KEY,
      addDaysToKey(localDayKey(), PROMISE_SNOOZE_DAYS),
    );
  } catch {
    /* ignored */
  }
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
          sub: 'Finish one task a day to add a stamp.',
        };
  }
  const goal = view.goal;
  if (goal && goal.progress < goal.days) {
    const left = goal.days - goal.progress;
    return {
      title: `Day ${view.count}. ${left === 1 ? 'One stamp' : `${numberWord(left)} stamps`} to your gift.`,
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

function revealCard(celebration: CheckInResult, view: LoginStreakView) {
  const kept = celebration.goalEvent;
  const shieldUsed = celebration.shieldConsumedDays.length > 0;
  if (kept) {
    return {
      title: `${kept.days}-day promise`,
      foot: 'Kept today',
      slotsLabel: `All ${kept.days} days stamped`,
      slots: promiseSlots({
        days: kept.days,
        progress: kept.days,
        freshDay: kept.days,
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
        freshDay: goal.progress,
        badge: shieldUsed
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
      freshToday: true,
      freshCoverKey: shieldUsed
        ? celebration.shieldConsumedDays[celebration.shieldConsumedDays.length - 1]
        : null,
    }),
  };
}

export function RevealStep({
  celebration,
  view,
  indices,
  split,
  onContinue,
}: {
  celebration: CheckInResult;
  view: LoginStreakView;
  indices: FrogIndices;
  split: boolean;
  onContinue: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const frogRef = useRef<FrogHandle>(null);
  const [count, setCount] = useState(
    Math.min(celebration.previousCount, Math.max(0, view.count - 1)),
  );
  const [popped, setPopped] = useState(false);
  const [landed, setLanded] = useState(false);
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [capDone, setCapDone] = useState(false);
  const shortScreen = useMediaQuery('(max-height: 760px)');
  const frogSize = stageFrogSize(split, shortScreen);

  const kept = !!celebration.goalEvent;
  const newBest = view.count > 1 && view.count >= view.longestStreak;
  const copy = revealCopy(celebration, view);
  const card = useMemo(
    () => revealCard(celebration, view),
    [celebration, view],
  );

  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinDelayDone(true), 700);
    const capTimer = window.setTimeout(() => setCapDone(true), 2400);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(capTimer);
    };
  }, []);

  const readyToPop = minDelayDone && (landed || capDone);
  useEffect(() => {
    if (!readyToPop || popped) return;
    setPopped(true);
    frogRef.current?.fireEmote(kept || newBest ? 'tada' : 'celebrate');
    if (kept || newBest) {
      confetti({
        particleCount: 90,
        spread: 80,
        startVelocity: 38,
        origin: { y: 0.3 },
        zIndex: 99999,
        colors: ['#e9a52b', '#fde68a', '#93df6e', '#447d3f', '#fffaf0'],
        disableForReducedMotion: true,
      });
    }
    hapticCelebrate();
    playCelebrate();
  }, [readyToPop, popped, kept, newBest]);

  useEffect(() => {
    if (popped) setCount(view.count);
  }, [popped, view.count]);

  return (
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
          emote="love"
          arrive="drop"
          onArrived={() => setLanded(true)}
        />
      }
      board={
        <CorkBoard>
          <p className="sr-only" aria-live="polite">
            {view.count} day streak
          </p>
          <PromiseCard
            count={count}
            lilyPads={view.shields}
            title={card.title}
            foot={card.foot}
            slots={card.slots}
            slotsLabel={card.slotsLabel}
            play={popped}
            thud={popped ? 1 : 0}
          />
        </CorkBoard>
      }
      copy={
        <div className="min-h-[5.25rem] short-screen:min-h-[4.5rem]">
          {popped && <StageCopy title={copy.title} sub={copy.sub} />}
        </div>
      }
      actions={
        <motion.button
          type="button"
          onClick={onContinue}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={popped ? { opacity: 1, y: 0 } : undefined}
          transition={{ delay: 0.25, duration: 0.32, ease: STAGE_EASE }}
          className={STAGE_PRIMARY}
        >
          {kept ? 'Open your gift' : 'Continue'}
        </motion.button>
      }
    />
  );
}

type PrizeRow = { key: string; title: string };

function pledgePrizeRows(
  rewards: LoginStreakReward[],
  rewardCatalog: Record<string, QuestRewardCatalogItem>,
  isPremium: boolean,
): PrizeRow[] {
  const rows: PrizeRow[] = [];
  const skinFloor = skinRollFloor(rewards);
  if (skinFloor) {
    rows.push({
      key: 'skin',
      title: `${SKIN_ROLL_RARITY_LABEL[skinFloor] ?? 'New'} outfit`,
    });
  }
  const flyRows: PrizeRow[] = [];
  rewards.forEach((reward) => {
    if (isShieldReward(reward)) return;
    if ((reward as { type?: string }).type === 'SKIN_ROLL') return;
    const questReward = reward as QuestReward;
    const isFlies = questReward.type === 'FLIES';
    const copies =
      !isFlies && (questReward.amount ?? 1) > 1 ? `${questReward.amount}× ` : '';
    const row: PrizeRow = {
      key: `${questReward.type}-${questReward.itemId ?? ''}`,
      title: `${copies}${rewardLabel(questReward, rewardCatalog, isPremium)}`.replace(
        /^1 flies$/,
        '1 fly',
      ),
    };
    if (isFlies) flyRows.push(row);
    else rows.push(row);
  });
  const shields = rewards.reduce(
    (sum, reward) =>
      isShieldReward(reward) ? sum + ((reward as any).amount ?? 1) : sum,
    0,
  );
  if (shields > 0) {
    rows.push({
      key: 'shield',
      title: shields > 1 ? `${shields} Lily Pads` : 'Lily Pad',
    });
  }
  rows.push(...flyRows);
  return rows;
}

function pledgePrizeSummary(
  rewards: LoginStreakReward[],
  rewardCatalog: Record<string, QuestRewardCatalogItem>,
  isPremium: boolean,
) {
  const titles = pledgePrizeRows(rewards, rewardCatalog, isPremium).map(
    (row) => row.title,
  );
  if (titles.length <= 1) return titles[0] ?? '';
  return `${titles.slice(0, -1).join(', ')} and ${titles[titles.length - 1]}`;
}

export function CommitStep({
  view,
  indices,
  rewardCatalog,
  isPremium,
  split,
  onPicked,
  onSkip,
  preview = false,
  previewMade = false,
}: {
  view: LoginStreakView;
  indices: FrogIndices;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  split: boolean;
  onPicked: (view: LoginStreakView) => void;
  onSkip: () => void;
  preview?: boolean;
  previewMade?: boolean;
}) {
  const [busyDays, setBusyDays] = useState<number | null>(null);
  const [selectedDays, setSelectedDays] = useState<number | null>(null);
  const [madeView, setMadeView] = useState<LoginStreakView | null>(null);
  const [stamped, setStamped] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const frogRef = useRef<FrogHandle>(null);
  const shortScreen = useMediaQuery('(max-height: 760px)');
  const frogSize = stageFrogSize(split, shortScreen);

  const choices = view.goalTiers.filter((tier) =>
    (PLEDGE_DAYS as readonly number[]).includes(tier.days),
  );
  const lowestTierDays = choices.length
    ? Math.min(...choices.map((tier) => tier.days))
    : null;
  const longestTierDays = choices.length
    ? Math.max(...choices.map((tier) => tier.days))
    : null;
  const stepUpTier = choices.find((tier) => tier.days === view.nextTierDays);
  const steppingUpTo =
    stepUpTier &&
    stepUpTier.days !== lowestTierDays &&
    stepUpTier.repeatIndex === 0
      ? stepUpTier.days
      : null;
  useWarmSkinRolls(view.goalTiers, rewardCatalog);

  const recommendedDays = steppingUpTo ?? lowestTierDays;
  if (selectedDays === null && recommendedDays !== null) {
    setSelectedDays(recommendedDays);
  }
  const selectedTier =
    view.goalTiers.find((tier) => tier.days === selectedDays) ?? null;

  const choose = (days: number) => {
    setSelectedDays(days);
    setError(null);
    hapticSelect();
    frogRef.current?.fireEmote(
      days === longestTierDays
        ? 'celebrate'
        : days === lowestTierDays
          ? 'hop'
          : 'love',
    );
  };

  const markMade = (next: LoginStreakView) => {
    setMadeView(next);
    window.requestAnimationFrame(() => {
      setStamped(true);
      frogRef.current?.fireEmote('celebrate');
    });
  };

  const pickGoal = async (days: number) => {
    if (busyDays !== null) return;
    if (preview) {
      markMade({
        ...view,
        goal: {
          days,
          startCount: view.count,
          startDayKey: localDayKey(),
          progress: 0,
          stepCount: days + 1,
          stepsFilled: 1,
          payoutPercent: 100,
        },
      });
      return;
    }
    setBusyDays(days);
    setError(null);
    try {
      const res = await fetch('/api/streak/goal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          days,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        if (payload.view) {
          patchStreakView(payload.view);
          hapticImpact();
          announcePledgeMade();
          markMade(payload.view);
          return;
        }
      }
      setError('That didn’t go through. Try again.');
    } catch {
      setError('That didn’t go through. Try again.');
    } finally {
      setBusyDays(null);
    }
  };

  useEffect(() => {
    if (!previewMade || madeView || selectedDays === null) return;
    void pickGoal(selectedDays);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewMade, selectedDays]);

  const madeGoal = madeView?.goal ?? null;
  const cardDays = madeGoal?.days ?? selectedDays ?? lowestTierDays ?? 2;
  const cardFor = (days: number, hidden = false) => (
    <PromiseCard
      count={view.count}
      lilyPads={view.shields}
      title={`${days}-day promise`}
      foot={`ends ${formatDayFromToday(days - (madeGoal?.progress ?? 0))}`}
      slots={promiseSlots({
        days,
        progress: hidden ? 0 : (madeGoal?.progress ?? 0),
        promise: hidden || !madeGoal ? 'open' : 'fresh',
      })}
      slotsLabel={`${days}-day promise card, gift on day ${days}`}
      play={stamped}
      thud={stamped ? 1 : 0}
    />
  );

  const frog = (
    <Frog
      ref={frogRef}
      width={frogSize.width}
      height={frogSize.height}
      indices={indices}
      arrive="hop"
      greet="question"
    />
  );

  const board = (
    <CorkBoard>
      <div className="grid">
        {longestTierDays !== null && longestTierDays !== cardDays && (
          <div aria-hidden className="invisible col-start-1 row-start-1">
            {cardFor(longestTierDays, true)}
          </div>
        )}
        <div className="col-start-1 row-start-1">{cardFor(cardDays)}</div>
      </div>
    </CorkBoard>
  );

  if (madeGoal) {
    return (
      <PromiseStage
        split={split}
        frogWidth={frogSize.width}
        frogHeight={frogSize.height}
        frog={frog}
        board={board}
        copy={
          <StageCopy
            title="Promise made."
            sub={`${numberWord(madeGoal.days)} days, ends ${formatDayFromToday(madeGoal.days - madeGoal.progress)}.`}
          />
        }
        actions={
          <button
            type="button"
            onClick={() => madeView && onPicked(madeView)}
            className={STAGE_PRIMARY}
          >
            Continue
          </button>
        }
      />
    );
  }

  return (
    <PromiseStage
      split={split}
      frogWidth={frogSize.width}
      frogHeight={frogSize.height}
      frog={frog}
      board={board}
      copy={
        <StageCopy
          titleId="streak-goal-heading"
          title={steppingUpTo ? 'Ready for a bigger gift?' : 'Put a gift on your card?'}
        >
          <fieldset
            className="mt-3.5 w-full short-screen:mt-2.5"
            aria-labelledby="streak-goal-heading"
            aria-describedby={error ? 'streak-goal-error' : undefined}
            disabled={busyDays !== null}
          >
            <legend className="sr-only">Promise length</legend>
            <div
              className="grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${Math.max(1, choices.length)}, minmax(0, 1fr))`,
              }}
            >
              {choices.map((tier) => {
                const selected = selectedDays === tier.days;
                return (
                  <label
                    key={tier.days}
                    className={cn(
                      'flex h-[52px] cursor-pointer items-baseline justify-center gap-1 rounded-2xl pt-[13px] text-[19px] short-screen:h-12 short-screen:pt-[11px] font-black leading-none tabular-nums transition-[transform,background-color,color,box-shadow] duration-150 ease-out active:scale-95 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-[#1f3d1c] has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-[#fdf1d8] has-[:disabled]:cursor-wait',
                      selected
                        ? 'bg-[#447d3f] text-white shadow-[0_3px_0_0_#2c511a]'
                        : 'bg-[#fffaf0] text-[#2c511a] shadow-[0_3px_0_0_#e6d6ae]',
                    )}
                  >
                    <input
                      type="radio"
                      name="streak-goal"
                      value={tier.days}
                      checked={selected}
                      onChange={() => choose(tier.days)}
                      className="sr-only"
                    />
                    {tier.days}
                    <span className="text-[11px] font-extrabold">days</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          {selectedTier && (
            <div
              aria-live="polite"
              className="mt-3.5 flex min-h-11 items-center justify-center gap-3 text-left short-screen:mt-2.5"
            >
              <PledgeRewardTiles
                key={selectedTier.days}
                rewards={selectedTier.rewards}
                rewardCatalog={rewardCatalog}
                isPremium={isPremium}
                flatLimit={3}
                still
              />
              <p className="min-w-0 text-[13px] font-bold leading-snug text-[#4d6a4a] dark:text-[#cfe2c8]">
                {pledgePrizeSummary(selectedTier.rewards, rewardCatalog, isPremium)}
                {selectedTier.payoutPercent < 100 &&
                  `. Kept before, so flies pay ${selectedTier.payoutPercent}%`}
              </p>
            </div>
          )}
        </StageCopy>
      }
      actions={
        <>
          {error && (
            <p
              id="streak-goal-error"
              role="alert"
              className="rounded-xl bg-[#fffaf0] px-3 py-1.5 text-center text-[13px] font-bold text-[#a3341f]"
            >
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={busyDays !== null || selectedDays === null}
            onClick={() => {
              if (selectedDays !== null) void pickGoal(selectedDays);
            }}
            className={STAGE_PRIMARY}
          >
            {busyDays !== null
              ? 'Stamping…'
              : selectedDays !== null
                ? `I promise ${selectedDays} days`
                : 'Pick a promise'}
          </button>
          <button
            type="button"
            onClick={onSkip}
            disabled={busyDays !== null}
            className={STAGE_QUIET}
          >
            Not now
          </button>
        </>
      }
    />
  );
}

function HomeStep({
  view,
  indices,
  rewardCatalog,
  isPremium,
  rescue,
  onPatch,
  onGetLilyPad,
  onCommit,
  onDone,
}: {
  view: LoginStreakView;
  indices: FrogIndices;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  rescue: LoginStreakRescue | null;
  onPatch: () => void;
  onGetLilyPad: () => void;
  onCommit: () => void;
  onDone: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const toBeat = view.longestStreak - view.count + 1;
  const goal = view.goal;
  const goalPct = goal
    ? Math.min(100, Math.max(4, (goal.stepsFilled / Math.max(1, goal.stepCount)) * 100))
    : 0;
  const daysLeft = goal ? Math.max(0, goal.days - goal.progress) : 0;

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-background">
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-[calc(env(safe-area-inset-top)+2.25rem)] short-screen:pt-[calc(env(safe-area-inset-top)+1rem)] md:px-8 md:pt-8">
        <div className="flex flex-col items-center w-full max-w-sm mx-auto md:max-w-xl">
          <h2 className="flex flex-col items-center">
            <span className="flex items-center gap-1.5">
              <Flame
                aria-hidden
                className={cn(
                  'h-9 w-9',
                  view.count > 0
                    ? 'fill-orange-400 text-orange-500'
                    : 'text-muted-foreground/60',
                )}
              />
              <span className="text-5xl font-black tabular-nums leading-none text-foreground">
                {view.count}
              </span>
            </span>
            <span className="mt-1 text-sm font-bold text-muted-foreground">
              day streak
              {view.longestStreak > 1 && (
                <span className="font-medium"> · best {view.longestStreak}</span>
              )}
            </span>
          </h2>
          {view.count > 1 && view.count >= view.longestStreak ? (
            <p className="mt-1 text-xs font-black text-orange-600 dark:text-orange-400">
              Personal best — keep going!
            </p>
          ) : view.longestStreak > 1 && toBeat > 0 ? (
            <p className="mt-1 text-xs font-bold text-muted-foreground">
              {toBeat} more {toBeat === 1 ? 'day' : 'days'} to beat your best
            </p>
          ) : null}

          <div
            aria-hidden
            className="relative mb-1 -mt-14 h-[196px] w-[196px] motion-safe:animate-[streak-frog-bob_3.2s_ease-in-out_infinite] short-screen:-mt-16"
          >
            <Frog width={196} height={196} indices={indices} emote="love" arrive="rise" />
          </div>

          <WeekStrip view={view} />

          {rescue && (
            <button
              type="button"
              onClick={onPatch}
              className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-orange-300/70 bg-orange-50 px-3.5 py-3 text-left transition-transform duration-150 ease-out active:scale-[0.98] dark:border-orange-400/30 dark:bg-orange-500/10"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-dashed border-orange-400 bg-white dark:bg-transparent">
                <Icon name="lilyPad" className="h-5 w-5 opacity-60" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black text-foreground">
                  Patch yesterday
                </span>
                <span className="block text-xs font-medium text-muted-foreground">
                  {rescue.previousCount > 0
                    ? `Keeps your ${dayCount(rescue.previousCount)} streak. Today only.`
                    : 'Keeps your habit streaks. Today only.'}
                </span>
              </span>
              <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
            </button>
          )}

          <div className={cn('grid w-full gap-2.5 md:grid-cols-2', rescue ? 'mt-2.5' : 'mt-5')}>
            <div className="flex w-full items-center gap-3 rounded-2xl border border-border/60 bg-card px-3.5 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 dark:bg-emerald-500/15">
                <Icon name="lilyPad" className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-black text-foreground">
                  Lily Pads
                  <span
                    className="flex items-center gap-1"
                    role="img"
                    aria-label={`${view.shields} of ${view.shieldCap}`}
                  >
                    {Array.from({ length: view.shieldCap }, (_, i) => (
                      <span
                        key={i}
                        className={cn(
                          'h-2 w-2 rounded-full',
                          i < view.shields
                            ? 'bg-emerald-500'
                            : 'border border-muted-foreground/50',
                        )}
                      />
                    ))}
                  </span>
                </p>
                <p className="text-xs font-medium leading-snug text-muted-foreground">
                  Saves your streak on a day you miss.
                </p>
              </div>
              {view.shields < view.shieldCap && (
                <button
                  type="button"
                  onClick={onGetLilyPad}
                  className="flex min-h-10 shrink-0 items-center gap-0.5 rounded-xl px-2.5 text-[13px] font-black text-emerald-700 transition-colors hover:bg-emerald-500/10 active:scale-95 dark:text-emerald-400"
                >
                  Get more
                  <ChevronRight aria-hidden className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="w-full rounded-2xl border border-border/60 bg-card px-3.5 py-3">
              {goal ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-black text-foreground">
                      <Trophy aria-hidden className="w-4 h-4 text-amber-500" />
                      {goal.days}-day promise
                    </p>
                    <p className="text-xs font-black tabular-nums text-muted-foreground">
                      {goal.progress} / {goal.days}
                    </p>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${goal.days}-day promise`}
                    aria-valuemin={0}
                    aria-valuemax={goal.days}
                    aria-valuenow={goal.progress}
                    aria-valuetext={`${goal.progress} of ${goal.days} days`}
                    className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-muted"
                  >
                    <motion.div
                      initial={reduceMotion ? false : { width: 0 }}
                      animate={{ width: `${goalPct}%` }}
                      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400"
                    />
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-muted-foreground">
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Promise made
                    </span>
                    {' · '}
                    {daysLeft} {daysLeft === 1 ? 'day' : 'days'} to go
                    {goal.payoutPercent < 100
                      ? ` · ${goal.payoutPercent}% flies (repeat)`
                      : ''}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2.5 border-t border-border/50 pt-2.5">
                    <span className="shrink-0 text-xs font-black text-muted-foreground">
                      Your gift
                    </span>
                    <PledgeRewardTiles
                      rewards={
                        view.goalTiers.find((t) => t.days === goal.days)
                          ?.rewards ?? []
                      }
                      rewardCatalog={rewardCatalog}
                      isPremium={isPremium}
                      hydrateDelayMs={650}
                      still
                    />
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onCommit}
                  className="flex items-center w-full gap-3 text-left"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 dark:bg-amber-500/15">
                    <Trophy aria-hidden className="w-5 h-5 text-amber-500" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-black text-foreground">
                      Make a promise
                    </span>
                    <span className="block text-xs font-medium text-muted-foreground">
                      Pick your days and put a gift at the end.
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="w-5 h-5 shrink-0 text-muted-foreground" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="shrink-0 border-t border-border/60 bg-background px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 short-screen:pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-8 md:pb-6">
        <button
          type="button"
          onClick={onDone}
          className="mx-auto flex w-full max-w-sm items-center justify-center gap-1.5 rounded-2xl bg-primary py-3.5 text-sm font-black tracking-wide text-primary-foreground shadow-[0_5px_0_0_rgba(0,0,0,0.15)] transition-all active:translate-y-1 active:shadow-none"
        >
          Done
        </button>
      </div>
    </div>
  );
}

export function StreakSheet({
  open,
  onOpenChange,
  celebration,
  commitIntent = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  celebration: CheckInResult | null;
  commitIntent?: boolean;
}) {
  const { view: liveView, rescue: liveRescue } = useLoginStreak(open);
  // Full catalog, not the owned-items summary: reward tiles resolve art by id,
  // so gift boxes rendered as blank tiles and the guaranteed-skin pool came up
  // empty for any rarity the user happened not to own yet.
  const { data: inventoryData } = useInventory(open);
  const isPremium = inventoryData?.isPremium ?? false;
  // Reward tiles resolve item art by id, and the inventory payload already
  // carries the catalog, so the pledge prizes need no second fetch.
  const rewardCatalog = useMemo<Record<string, QuestRewardCatalogItem>>(
    () =>
      Object.fromEntries(
        (inventoryData?.catalog?.length ? inventoryData.catalog : CATALOG).map(
          (item) => [item.id, item],
        ),
      ),
    [inventoryData?.catalog],
  );
  const { indices } = useWardrobeIndices(open);
  const split = useMediaQuery('(min-width: 768px)');

  const view = liveView ?? celebration?.view ?? null;
  const hasRewardEvents = !!celebration?.goalEvent;

  const [step, setStep] = useState<Step>('home');
  const onStage = step === 'reveal' || step === 'commit';
  const pendingRescue =
    liveRescue &&
    liveRescue.adEligible &&
    liveRescue.adsWatched < Math.max(1, liveRescue.adsRequired)
      ? liveRescue
      : null;
  const [buyOpen, setBuyOpen] = useState(false);
  const [enteredStep, setEnteredStep] = useState<Step | null>(null);
  const [openSeen, setOpenSeen] = useState(open);
  if (open !== openSeen) {
    setOpenSeen(open);
    if (open) {
      setStep(
        commitIntent && !liveView?.goal
          ? 'commit'
          : celebration?.extended
            ? 'reveal'
            : 'home',
      );
      setEnteredStep(null);
    }
  }

  useRegisterOpenSheet(open);

  useEffect(() => {
    if (!open) return;
    setStep(
      commitIntent && !liveView?.goal
        ? 'commit'
        : celebration?.extended
          ? 'reveal'
          : 'home',
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebration, commitIntent]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const close = () => onOpenChange(false);

  // Celebration flows (reveal → rewards → commit) end by closing the sheet;
  // the detail page only shows when the user opens their streak directly.
  const advanceFromReveal = () => {
    if (hasRewardEvents) setStep('rewards');
    else if (view && !view.goal && !promiseSnoozed()) setStep('commit');
    else close();
  };

  const advanceFromRewards = () => {
    if (view && !view.goal) {
      setStep('commit');
      return;
    }
    close();
    maybeRequestAppRating('streak_goal');
  };

  const finishCommit = () => {
    if (celebration || commitIntent) close();
    else setStep('home');
  };

  const skipCommit = () => {
    if (celebration) snoozePromiseAsk();
    finishCommit();
  };

  const handleBackdropClick = () => {
    if (buyOpen) return;
    close();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || buyOpen) return;
      event.stopPropagation();
      onOpenChange(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, buyOpen, onOpenChange]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && view && (
        <motion.div
          key="streak-overlay"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setEnteredStep(step);
          }}
          className="sheet-backdrop-in pointer-events-auto fixed inset-0 z-[1400] overflow-hidden"
        >
          <div className="absolute inset-0 bg-background md:bg-black/60" />

          <div
            className="absolute inset-0 md:flex md:items-center md:justify-center md:p-6"
            onClick={handleBackdropClick}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={step}
                role="dialog"
                aria-modal="true"
                aria-label="Daily streak"
                initial={{ opacity: 0, x: 60 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -60 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                onAnimationComplete={(definition) => {
                  if ((definition as { opacity?: number }).opacity === 1) {
                    setEnteredStep(step);
                  }
                }}
                onClick={(event) => event.stopPropagation()}
                className={cn(
                  'relative mx-auto flex h-full w-full transform-gpu flex-col overflow-hidden will-change-transform [backface-visibility:hidden] md:h-auto md:max-h-[min(40rem,calc(100dvh-3rem))] md:rounded-[32px] md:shadow-2xl',
                  onStage ? 'md:w-[min(100%,54rem)]' : 'md:w-[min(100%,40rem)]',
                )}
              >
                <SheetEnteredContext.Provider value={enteredStep === step}>
                {(step === 'home' || step === 'commit') && (
                  <button
                    type="button"
                    aria-label="Close streak"
                    onClick={() =>
                      step === 'commit' ? skipCommit() : onOpenChange(false)
                    }
                    className={cn(
                      'absolute right-4 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 md:top-4',
                      step === 'commit'
                        ? STAGE_CLOSE
                        : 'grid h-11 w-11 place-items-center rounded-full bg-muted/70 text-muted-foreground backdrop-blur transition-colors hover:bg-muted active:scale-95',
                    )}
                  >
                    <X className="h-5 w-5" strokeWidth={step === 'commit' ? 3 : 2} />
                  </button>
                )}

                {step === 'reveal' && celebration && (
                  <RevealStep
                    celebration={celebration}
                    view={view}
                    indices={indices}
                    split={split}
                    onContinue={advanceFromReveal}
                  />
                )}
                {step === 'commit' && (
                  <CommitStep
                    view={view}
                    indices={indices}
                    rewardCatalog={rewardCatalog}
                    isPremium={isPremium}
                    split={split}
                    onPicked={finishCommit}
                    onSkip={skipCommit}
                  />
                )}
                {step === 'home' && (
                  <HomeStep
                    view={view}
                    indices={indices}
                    rewardCatalog={rewardCatalog}
                    isPremium={isPremium}
                    rescue={pendingRescue}
                    onPatch={() => {
                      if (!pendingRescue) return;
                      onOpenChange(false);
                      openStreakSheet({ rescue: pendingRescue });
                    }}
                    onGetLilyPad={() => openShieldSheet()}
                    onCommit={() => setStep('commit')}
                    onDone={() => onOpenChange(false)}
                  />
                )}
                </SheetEnteredContext.Provider>
              </motion.div>
            </AnimatePresence>
          </div>

          {step === 'rewards' && celebration && (
            <StreakCelebration
              open
              onClose={advanceFromRewards}
              result={celebration}
            />
          )}


        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
