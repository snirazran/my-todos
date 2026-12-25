'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { QuestDialog } from '@/components/quests/QuestDialog';
import {
  Check,
  Copy,
  Sparkles,
  TriangleAlert,
  Trophy,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { hasRewardQuantityBadge } from '@/lib/quests/rewardQuantity';
import { metricObjectiveLabel } from '@/lib/quests/metricLabels';
import type { ItemDef } from '@/lib/skins/catalog';
import type {
  MacroCategoryDefinition,
  QuestPlacement,
  QuestReward,
  ResolvedQuestLogicBlock,
} from '@/lib/quests/types';
import Fly from './fly';
import { FlyMark } from './FlyAmount';
import Frog from './frog';
import { FrogSnapshot } from './FrogSnapshot';
import { ItemArt, hasItemArt } from '@/components/ui/skins/ItemArt';
import { Icon } from './Icon';
import { PackArt } from '@/components/ui/packs/PackArt';
import { packTierForColor } from '@/lib/packs/tiers';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { openPrizePeek, peekEntries } from '@/components/ui/win/prizePeek';
import type { BonusReward } from '@/lib/leap/types';
import { QUEST_CARD, QUEST_CARD_READY, QUEST_CLAIM, QUEST_TEXT_BUTTON } from '@/components/quests/page/kit';
import { QuestHeading } from '@/components/quests/page/QuestHeading';
import styles from '@/components/quests/page/QuestPage.module.css';

export type QuestRewardCatalogItem = Pick<
  ItemDef,
  'id' | 'name' | 'rarity' | 'riveIndex'
> & {
  slot: ItemDef['slot'] | 'background';
  imageUrl?: string;
};

export type QuestTagChip = {
  id: string;
  name: string;
  color: string;
};

export type QuestCardLogicBlock = Pick<
  ResolvedQuestLogicBlock,
  | 'id'
  | 'type'
  | 'subject'
  | 'action'
  | 'target'
  | 'progress'
  | 'tagMode'
  | 'metricKey'
  | 'helpText'
  | 'resolvedTagName'
  | 'resolvedTagNames'
  | 'rewards'
  | 'sessionMinutes'
  | 'requiresFollowThrough'
  | 'beforeHour'
  | 'seasonId'
  | 'seasonTier'
  | 'seasonRewards'
  | 'seasonReady'
  | 'seasonClaimed'
  | 'promptId'
  | 'promptKind'
  | 'promptQuestion'
  | 'promptPlaceholder'
  | 'promptOptions'
  | 'promptAnswered'
> & {
  targetLabel?: string;
  previewTagLabel?: string;
};

export type QuestCardData = {
  id: string;
  placement: QuestPlacement;
  categoryId?: MacroCategoryDefinition['id'];
  title: string;
  description: string;
  coverImageUrl?: string;
  expiresAt?: string;
  lastProgressAt?: string;
  logic: QuestCardLogicBlock[];
  completed: boolean;
  claimable: boolean;
  claimed: boolean;
  claimedObjectiveIds?: string[];
  carriedTiers?: number;
  rerollsLeft?: number;
};

const REWARD_TILE_TONE: Record<
  ItemDef['rarity'] | 'flies' | 'default',
  { border: string; bg: string; shadow: string }
> = {
  common: {
    border: 'border-slate-300 dark:border-slate-600',
    bg: 'bg-gradient-to-br from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-900',
    shadow: 'shadow-slate-900/10',
  },
  uncommon: {
    border: 'border-emerald-400',
    bg: 'bg-gradient-to-br from-emerald-100 to-emerald-50 dark:from-emerald-900 dark:to-emerald-950',
    shadow: 'shadow-emerald-900/10',
  },
  rare: {
    border: 'border-sky-400',
    bg: 'bg-gradient-to-br from-sky-100 to-sky-50 dark:from-sky-900 dark:to-sky-950',
    shadow: 'shadow-sky-900/10',
  },
  epic: {
    border: 'border-violet-400',
    bg: 'bg-gradient-to-br from-violet-100 to-violet-50 dark:from-violet-900 dark:to-violet-950',
    shadow: 'shadow-violet-900/20',
  },
  legendary: {
    border: 'border-amber-400',
    bg: 'bg-gradient-to-br from-amber-100 to-amber-50 dark:from-amber-900 dark:to-amber-950',
    shadow: 'shadow-amber-900/30',
  },
  flies: {
    border: 'border-emerald-500',
    bg: 'bg-gradient-to-br from-emerald-100 to-emerald-50 dark:from-emerald-900 dark:to-emerald-950',
    shadow: 'shadow-emerald-900/10',
  },
  default: {
    border: 'border-border/40',
    bg: 'bg-muted',
    shadow: 'shadow-sm',
  },
};


function lightTileTone(tone: { border: string; bg: string; shadow: string }) {
  const light = (classes: string) =>
    classes
      .split(' ')
      .filter((name) => !name.startsWith('dark:'))
      .join(' ')
      .replace('bg-muted', 'bg-white')
      .replace('border-border/40', 'border-white/70');
  return { border: light(tone.border), bg: light(tone.bg), shadow: light(tone.shadow) };
}

// "worth 🪰 190" — the fly with its total.
export function FlyWorth({
  amount,
  flySize = 28,
  numberClassName,
  iconClassName,
}: {
  amount: number;
  flySize?: number;
  numberClassName?: string;
  iconClassName?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <FlyMark size={Math.round(flySize * 0.86)} className={iconClassName} />
      <span
        className={cn(
          'text-[13px] font-black tabular-nums text-foreground',
          numberClassName,
        )}
      >
        {amount}
      </span>
    </span>
  );
}

// Compact objective phrasing for one-line contexts (area rows).
export function BareRewardIcon({
  reward,
  rewardCatalog,
  isPremium,
  numberClassName,
  iconClassName,
  compact = false,
}: {
  reward: QuestReward;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  numberClassName?: string;
  iconClassName?: string;
  compact?: boolean;
}) {
  const lookupId = reward.itemId ?? reward.backgroundId;
  const item = lookupId ? rewardCatalog[lookupId] : null;
  const quantity = Math.max(1, reward.amount ?? 1);

  if (item?.slot === 'container') {
    return (
      <span className="inline-flex items-center gap-1">
        <PackArt
          tier={packTierForColor(item.riveIndex)}
          lively
          className={cn('-my-1.5', compact ? 'h-7 w-[19px]' : 'h-9 w-6', iconClassName)}
        />
        <span
          className={cn(
            'text-[13px] font-black tabular-nums text-foreground',
            numberClassName,
          )}
        >
          {quantity}
        </span>
      </span>
    );
  }

  if (item?.slot === 'background' && item.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.imageUrl}
        alt={item.name}
        className="h-8 w-8 rounded-lg object-cover"
      />
    );
  }

  return (
    <RewardTile
      reward={reward}
      rewardCatalog={rewardCatalog}
      isPremium={isPremium}
      paused={true}
      hideBadge={quantity <= 1}
      className="h-8 w-8 rounded-lg"
    />
  );
}

// Total unclaimed loot in a quest, for "worth" teasers.
export function questLoot(quest: {
  logic: QuestCardLogicBlock[];
  claimedObjectiveIds?: string[];
}) {
  const claimed = quest.claimedObjectiveIds ?? [];
  const rewards = quest.logic
    .filter(
      (block) =>
        !claimed.includes(block.id) && (block.rewards?.length ?? 0) > 0,
    )
    .flatMap((block) => block.rewards ?? []);
  return {
    flies: rewards
      .filter((reward) => reward.type === 'FLIES')
      .reduce(
        (sum, reward) =>
          sum +
          Math.max(
            0,
            reward.amount ?? reward.maxAmount ?? reward.minAmount ?? 0,
          ),
        0,
      ),
    items: rewards.filter((reward) => reward.type !== 'FLIES'),
  };
}

export function formatQuestObjective(block: QuestCardLogicBlock) {
  const targetLabel =
    block.targetLabel ?? String(Math.max(0, block.target ?? 0));

  if (block.type === 'season_step') {
    return block.seasonTier ? `Climb to Tier ${block.seasonTier}` : 'Climb the season';
  }

  if (block.type === 'prompt') {
    return block.promptQuestion ?? 'Answer today’s question';
  }

  if (block.type === 'metric_count') {
    return metricObjectiveLabel(block.metricKey, Math.max(1, block.target ?? 1));
  }

  if (block.type === 'focus_minutes') {
    return `Focus ${targetLabel} minutes`;
  }

  if (block.type === 'distinct_days') {
    const days = Math.max(1, block.target ?? 1) === 1 ? 'day' : 'days';
    return `Show up ${targetLabel} ${days}`;
  }

  if (block.type === 'deep_session') {
    const minutes = block.sessionMinutes ?? 25;
    return Math.max(1, block.target ?? 1) === 1
      ? `Focus ${minutes} min in one sitting`
      : `${targetLabel} focus sessions of ${minutes} min`;
  }

  if (block.type === 'day_parts') {
    const parts = Math.min(3, Math.max(1, block.target ?? 1));
    if (parts === 1) return 'Finish a task today';
    if (parts >= 3) return 'Finish tasks morning, noon and night';
    return 'Finish tasks in 2 parts of the day';
  }

  const numericTarget = Math.max(0, block.target ?? 0);
  const subjectLabel =
    block.subject === 'any'
      ? 'tasks'
      : numericTarget === 1 && !targetLabel.includes('-')
        ? 'task'
        : 'tasks';

  const scopeLabel = subjectLabel;
  if (block.action === 'add') {
    const addTarget =
      block.targetLabel ?? (numericTarget === 1 ? 'a' : String(numericTarget));
    return block.requiresFollowThrough
      ? `Plan and finish ${targetLabel} ${scopeLabel}`
      : `Add ${addTarget} ${scopeLabel} of your own`;
  }
  if (typeof block.beforeHour === 'number') {
    return `Finish ${targetLabel} ${scopeLabel} ${questHourCutoffLabel(block.beforeHour)}`;
  }
  return `Finish ${targetLabel} ${scopeLabel}`;
}

export function questHourCutoffLabel(hour: number): string {
  if (hour === 12) return 'before noon';
  if (hour < 12) return `before ${hour}am`;
  return `before ${hour - 12}pm`;
}

export function useTimeLeft() {
  const [label, setLabel] = useState('');
  useEffect(() => {
    function calc() {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const diffMs = midnight.getTime() - now.getTime();
      const h = Math.floor(diffMs / 3_600_000);
      const m = Math.floor((diffMs % 3_600_000) / 60_000);
      if (h > 0) return `${h}h ${m}m`;
      return `${m}m`;
    }
    setLabel(calc());
    const id = setInterval(() => setLabel(calc()), 60_000);
    return () => clearInterval(id);
  }, []);
  return label;
}

function useDelayedHydration<T extends HTMLElement>(
  delayMs = 0,
  rootMargin = '360px',
) {
  const ref = useRef<T | null>(null);
  const [nearViewport, setNearViewport] = useState(false);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const isNear = entry.isIntersecting;
        setNearViewport(isNear);
      },
      { rootMargin, threshold: [0, 0.01] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  useEffect(() => {
    if (!nearViewport || hasHydrated) return;
    const timer = window.setTimeout(() => setHasHydrated(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs, hasHydrated, nearViewport]);

  useEffect(() => {
    if (!hasHydrated || nearViewport) return;
    const timer = window.setTimeout(() => setHasHydrated(false), 2400);
    return () => window.clearTimeout(timer);
  }, [hasHydrated, nearViewport]);

  return { ref, hasHydrated };
}

export type SweepRewardInfo =
  | QuestReward
  | { type: 'SHIELD'; amount?: number }
  | { type: 'RARITY_ITEM'; rarity: string; amount?: number; itemId?: string };

export type SweepRollEntryInfo = {
  id: string;
  chance: number;
  reward: SweepRewardInfo;
};

export type DailySweepInfo = {
  count: number;
  todayComplete: boolean;
  objectivesDone: number;
  objectivesTotal: number;
  cleanSweepFlies: number;
  cleanSweepPaidToday: boolean;
  pendingRolls: number;
  claimable: boolean;
  nextTier: 'standard' | 'golden';
  nextMega: boolean;
  nextRollDayKey?: string | null;
  sweepsToGolden: number;
  goldenEveryDays: number;
  megaEveryDays: number;
  standardRoll: SweepRollEntryInfo[];
  goldenRoll: SweepRollEntryInfo[];
  megaRewards: SweepRewardInfo[];
};

export type QuestRowState = 'open' | 'ready' | 'done';

export function dailyRowState(
  block: QuestCardLogicBlock,
  claimed: boolean,
): QuestRowState {
  const complete = block.progress >= Math.max(1, block.target);
  if (block.type === 'season_step') {
    if (block.seasonClaimed) return 'done';
    if (block.seasonReady) return 'ready';
    return complete ? 'done' : 'open';
  }
  if (block.type === 'prompt') {
    return claimed || block.promptAnswered ? 'done' : 'open';
  }
  const hasRewards = (block.rewards?.length ?? 0) > 0;
  return claimed || (complete && !hasRewards) ? 'done' : complete ? 'ready' : 'open';
}

export const QUEST_CLAIM_STYLE = 'bg-amber-300 text-amber-950 shadow-[0_3px_0_#cf8419] enabled:hover:bg-amber-200 active:shadow-none';
export const QUEST_CLAIM_MOTION = 'claim-wobble active:animate-none focus-visible:animate-none disabled:animate-none';

function BonusFly() {
  return (
    <span aria-hidden className="block size-24 shrink-0 bg-[url('/quest-bonus-fly.svg')] bg-contain bg-center bg-no-repeat" />
  );
}

export function dailyBonus(sweep: DailySweepInfo, premium: boolean) {
  const multiplier = premium ? 2 : 1;
  const guaranteed = sweep.cleanSweepFlies * multiplier;
  // The server grants the completion amount automatically, then draws once.
  const table = sweep.standardRoll
    .filter(({ chance, reward }) => chance > 0 && reward)
    .map(({ reward, ...entry }) => ({
      ...entry,
      reward: reward.type === 'FLIES'
        ? { ...reward, amount: Math.round((reward.amount ?? 0) * multiplier) }
        : reward,
    }));
  const flyOnly = table.every(({ reward }) => reward.type === 'FLIES');
  return { guaranteed, table, flyOnly };
}

const STREAK_PRIZE_RARITY_RANK: Record<string, number> = {
  legendary: 5,
  epic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

function streakPrizeRank(
  reward: QuestReward,
  rewardCatalog: Record<string, QuestRewardCatalogItem>,
) {
  // A Lily Pad costs 350 flies in the shop — between a Rare and a Legendary
  // gift, which is where it belongs when a lane fans two prizes.
  if (reward.type === 'SHIELD') return 2.5;
  const lookupId = reward.itemId ?? reward.backgroundId;
  const item = lookupId ? rewardCatalog[lookupId] : null;
  return item ? STREAK_PRIZE_RARITY_RANK[item.rarity] ?? 0 : 0;
}

export function sortStreakPrizes(
  rewards: QuestReward[],
  rewardCatalog: Record<string, QuestRewardCatalogItem>,
) {
  return [...rewards].sort(
    (a, b) =>
      streakPrizeRank(b, rewardCatalog) - streakPrizeRank(a, rewardCatalog),
  );
}

// Gradients rather than tints, and fully opaque in dark mode: an alpha fill
// lets the card show through and reads as a placeholder next to a real tile.
const SWEEP_RARITY_TONE: Record<string, string> = {
  legendary:
    'border-amber-400 bg-gradient-to-br from-amber-100 to-amber-50 text-amber-700 dark:from-amber-900 dark:to-amber-950 dark:text-amber-300',
  epic: 'border-violet-400 bg-gradient-to-br from-violet-100 to-violet-50 text-violet-700 dark:from-violet-900 dark:to-violet-950 dark:text-violet-300',
  rare: 'border-sky-400 bg-gradient-to-br from-sky-100 to-sky-50 text-sky-700 dark:from-sky-900 dark:to-sky-950 dark:text-sky-300',
  uncommon:
    'border-emerald-400 bg-gradient-to-br from-emerald-100 to-emerald-50 text-emerald-700 dark:from-emerald-900 dark:to-emerald-950 dark:text-emerald-300',
  common:
    'border-slate-300 bg-gradient-to-br from-slate-200 to-slate-100 text-slate-600 dark:border-slate-600 dark:from-slate-800 dark:to-slate-900 dark:text-slate-300',
};

function isCatalogReward(reward: SweepRewardInfo): reward is QuestReward {
  return (
    reward.type === 'FLIES' ||
    reward.type === 'ITEM' ||
    reward.type === 'BOX' ||
    reward.type === 'BACKGROUND'
  );
}

export function sweepRewardLabel(
  reward: SweepRewardInfo,
  rewardCatalog: Record<string, QuestRewardCatalogItem>,
  isPremium = false,
) {
  if (reward.type === 'SHIELD') {
    const amount = Math.max(1, (reward as { amount?: number }).amount ?? 1);
    return amount > 1 ? `${amount} Lily Pads` : 'Lily Pad';
  }
  if (reward.type === 'RARITY_ITEM') {
    const { rarity, itemId } = reward as { rarity: string; itemId?: string };
    const name = itemId ? rewardCatalog[itemId]?.name : undefined;
    return name ?? `Guaranteed ${rarity} outfit`;
  }
  return rewardLabel(reward, rewardCatalog, isPremium);
}

/** One outcome's art: catalog rewards reuse the shared tile, the two
 * catalog-less outcomes get their own. */
export function SweepRewardTile({
  reward,
  rewardCatalog,
  isPremium,
  paused = false,
  className,
  flySize,
  flyOversample,
  frogClassName,
  hideBadge,
  still,
}: {
  reward: SweepRewardInfo;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  paused?: boolean;
  className?: string;
  flySize?: number;
  flyOversample?: number;
  frogClassName?: string;
  hideBadge?: boolean;
  still?: boolean;
}) {
  const pinnedItemId =
    reward.type === 'RARITY_ITEM'
      ? (reward as { itemId?: string }).itemId
      : undefined;
  // RewardTile's default sits the frog 8% low, which crops its feet in a row
  // this size. Lifted and scaled up a little so the outfit is what you see.
  const frogPreviewClass = frogClassName ?? 'h-[132%] w-[132%] -translate-y-[14%]';
  if (isCatalogReward(reward) || pinnedItemId) {
    return (
      <RewardTile
        reward={
          pinnedItemId
            ? { type: 'ITEM', itemId: pinnedItemId }
            : (reward as QuestReward)
        }
        rewardCatalog={rewardCatalog}
        isPremium={isPremium}
        paused={paused}
        still={still}
        hideBadge={hideBadge ?? reward.type !== 'FLIES'}
        flySize={flySize}
        flyOversample={flyOversample}
        frogClassName={frogPreviewClass}
        className={className}
      />
    );
  }

  if (reward.type === 'SHIELD') {
    return (
      <div
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-xl border-2 border-emerald-400 bg-gradient-to-br from-emerald-100 to-emerald-50 text-emerald-600 shadow-sm dark:from-emerald-900 dark:to-emerald-950 dark:text-emerald-300',
          className,
        )}
      >
        <Icon name="lilyPad" label="Lily Pad" className="h-6 w-6" />
      </div>
    );
  }

  const rarity = (reward as { rarity: string }).rarity;
  return (
    <div
      className={cn(
        'flex h-12 w-12 flex-col items-center justify-center rounded-xl border-2 shadow-sm',
        SWEEP_RARITY_TONE[rarity] ?? SWEEP_RARITY_TONE.common,
        className,
      )}
    >
      <Sparkles className="h-4 w-4" strokeWidth={2.75} />
      <span className="mt-0.5 text-[10px] font-black leading-none tracking-wide">
        {rarity.slice(0, 4)}
      </span>
    </div>
  );
}

function sweepPeekReward(reward: SweepRewardInfo): BonusReward {
  const { itemId } = reward as { itemId?: string };
  return reward.type === 'RARITY_ITEM' && itemId ? { type: 'ITEM', itemId } : (reward as BonusReward);
}

export function SweepOddsPopup({
  open,
  sweep,
  rewardCatalog,
  isPremium,
  onClose,
  onClaim,
  claiming,
  paused = false,
}: {
  open: boolean;
  sweep: DailySweepInfo;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  onClose: () => void;
  onClaim?: () => void;
  claiming: boolean;
  paused?: boolean;
}) {
  if (!open) return null;
  const { guaranteed, table, flyOnly } = dailyBonus(sweep, isPremium);
  const total = table.reduce((sum, entry) => sum + entry.chance, 0);
  const amount = `${guaranteed} ${guaranteed === 1 ? 'fly' : 'flies'}`;
  const compact = flyOnly && table.length <= 3;
  return (
    <QuestDialog open={open} onClose={onClose} title="Daily bonus">
      <div className="flex flex-col items-center bg-[#eff8e9] px-6 pb-5 pt-4 text-center dark:bg-primary/10">
        <BonusFly />
        <h2 className="mt-2 text-[22px] font-black leading-tight">Daily bonus</h2>
        <p className="mt-1.5 max-w-[34ch] text-balance text-sm font-semibold leading-snug text-foreground/80">
          {sweep.todayComplete && !onClaim
            ? 'You collected today’s bonus. Come back tomorrow!'
            : guaranteed > 0
              ? sweep.cleanSweepPaidToday
                ? `You’ve already earned ${amount} for finishing today’s quests.`
                : `Finish all daily quests to earn ${amount} automatically.`
              : 'Finish all daily quests to unlock your bonus.'}
        </p>
      </div>
      {table.length > 0 && (
        <div className="p-5 text-center">
          <h3 className="mb-3 text-[15px] font-black">
            {flyOnly ? 'Extra flies' : 'Bonus rewards'}
          </h3>
          <ul className={compact ? 'flex justify-center gap-2' : 'divide-y divide-border/60'}>
            {table.map(({ id, reward, chance }, index) => {
              const pct = (100 * chance) / total;
              const odds = `${pct < 0.1 ? '<0.1' : Number(pct.toFixed(1))}%`;
              return (
                <li key={id || index} className={compact
                  ? 'flex min-w-0 max-w-32 flex-1 flex-col items-center gap-1 rounded-2xl bg-muted px-1 py-3'
                  : 'flex items-center gap-3 py-2.5 text-left'}>
                  {!compact && (
                    <button
                      type="button"
                      aria-label={`See ${sweepRewardLabel(reward, rewardCatalog, isPremium)}`}
                      onClick={(event) => openPrizePeek({
                        from: event.currentTarget,
                        entries: peekEntries([sweepPeekReward(reward)], rewardCatalog, (_, word) => ({
                          status: 'win',
                          how: onClaim
                            ? `Quests done! You have a ${odds} chance to win ${word}`
                            : sweep.todayComplete
                              ? `Finish tomorrow’s quests for a ${odds} chance to win ${word}`
                              : `Finish all daily quests for a ${odds} chance to win ${word}`,
                          progress: sweep.todayComplete ? undefined : { have: sweep.objectivesDone ?? 0, total: sweep.objectivesTotal ?? 0 },
                        })),
                      })}
                      className="shrink-0 rounded-xl transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <SweepRewardTile reward={reward} rewardCatalog={rewardCatalog} isPremium={isPremium}
                        paused={paused} still hideBadge flySize={30} className="size-12 rounded-xl" />
                    </button>
                  )}
                  <span className="min-w-0 flex-1 break-words text-sm font-black leading-snug">
                    {reward.type === 'FLIES' && '+'}{sweepRewardLabel(reward, rewardCatalog, isPremium)}
                  </span>
                  <span className="shrink-0 text-[13px] font-bold tabular-nums text-primary">
                    {odds} chance
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[13px] font-semibold text-muted-foreground">
            {guaranteed > 0 ? `You get one of these on top of your ${amount}.` : 'You get one of these rewards.'}
          </p>
        </div>
      )}
      {onClaim && (
        <div className="px-5 pb-5">
          <button type="button" disabled={claiming} onClick={onClaim}
            className={cn(QUEST_CLAIM, 'min-h-12 w-full text-[15px]')}>
            {claiming ? 'Claiming…' : 'Claim bonus'}
          </button>
        </div>
      )}
    </QuestDialog>
  );
}

export type MoveToWebInfo = {
  complete: boolean;
  claimable: boolean;
  reward: QuestReward;
  webUrl: string;
};

export function MoveToWebCard({
  moveToWeb,
  rewardCatalog,
  isPremium,
  claiming = false,
  onClaim,
  paused = false,
}: {
  moveToWeb: MoveToWebInfo;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  claiming?: boolean;
  onClaim?: () => void;
  paused?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const host = moveToWeb.webUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(moveToWeb.webUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the URL is still shown */
    }
  };

  return (
    <section aria-label="Frogress on your computer">
      <QuestHeading title="Special quest" />
      <div
        data-reward-waiting={moveToWeb.claimable ? 1 : undefined}
        className={cn('p-3', moveToWeb.claimable ? QUEST_CARD_READY : QUEST_CARD)}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={(event) => openPrizePeek({
              from: event.currentTarget,
              entries: peekEntries([moveToWeb.reward], rewardCatalog, (_, word) => moveToWeb.claimable
                ? { status: 'ready', how: 'You visited on your computer', action: onClaim && { label: 'Claim', run: onClaim } }
                : { status: 'win', how: `Log in on your computer once to win ${word}` }),
            })}
            aria-label="See quest reward"
            className={cn('grid size-[54px] shrink-0 touch-manipulation place-items-center rounded-[16px] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', styles.burst)}
          >
            <RewardTile
              reward={moveToWeb.reward}
              rewardCatalog={rewardCatalog}
              isPremium={isPremium}
              paused={paused}
              hideBadge={moveToWeb.reward.type !== 'FLIES'}
              flySize={40}
              className="size-12 border-0 bg-transparent bg-none shadow-none"
            />
          </button>
          <div className="min-w-0 flex-1">
            <h3 className="text-[16px] font-bold leading-[1.25] text-foreground">
              {moveToWeb.claimable ? 'Your reward is ready!' : 'Visit on your computer'}
            </h3>
            <p className="mt-0.5 text-[14px] font-medium leading-snug text-muted-foreground">
              {moveToWeb.claimable ? 'Thanks for hopping onto the web' : 'Log in there once to win this prize'}
            </p>
          </div>
          {moveToWeb.claimable && onClaim && (
            <button
              type="button"
              onClick={onClaim}
              disabled={claiming}
              className={cn(QUEST_CLAIM, !claiming && QUEST_CLAIM_MOTION)}
            >
              {claiming ? 'Claiming' : 'Claim!'}
            </button>
          )}
        </div>
        {!moveToWeb.claimable && (
          <button
            type="button"
            onClick={() => void copyUrl()}
            aria-label={`Copy ${host}`}
            className={cn(QUEST_TEXT_BUTTON, 'mt-3 w-full gap-2')}
          >
            <span className="min-w-0 truncate">{copied ? 'Link copied' : host}</span>
            {copied
              ? <Check aria-hidden className="size-4 shrink-0" strokeWidth={3} />
              : <Copy aria-hidden className="size-4 shrink-0" strokeWidth={2.75} />}
          </button>
        )}
      </div>
    </section>
  );
}

export function RemoveTagConfirm({
  open,
  mode = 'remove',
  categoryName,
  onConfirm,
  onClose,
}: {
  open: boolean;
  mode?: 'remove' | 'switch';
  categoryName?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const switching = mode === 'switch';
  return (
    <BaseSheet
      open={open}
      onOpenChange={(v) => !v && onClose()}
      zIndex={1610}
      className="sm:max-w-[400px] max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-3rem)]"
    >
      {({ bindScroll }) => (
        <div
          ref={bindScroll}
          className="relative overflow-y-auto overscroll-none px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-1 text-card-foreground sm:px-6 sm:pb-6 sm:pt-3"
        >
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-500">
            <TriangleAlert className="h-7 w-7" strokeWidth={2.5} />
          </div>
          <h3 className="text-center text-xl font-black text-foreground">
            {switching
              ? 'Switch this quest’s tag?'
              : 'Remove this quest’s tag?'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-[20rem] text-center text-[14px] leading-snug text-muted-foreground">
            {switching ? (
              <>
                The{' '}
                <span className="font-bold text-foreground">
                  {categoryName ?? 'area'}
                </span>{' '}
                quest recounts from the new tag. Claimed rewards stay yours.
              </>
            ) : (
              <>
                The{' '}
                <span className="font-bold text-foreground">
                  {categoryName ?? 'area'}
                </span>{' '}
                quest pauses until you link a tag again. Claimed rewards stay
                yours.
              </>
            )}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onConfirm}
              className="h-12 rounded-2xl bg-muted text-[14px] font-black text-foreground transition hover:bg-muted/80"
            >
              {switching ? 'Switch tag' : 'Remove tag'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-2xl bg-primary text-[14px] font-black tracking-wide text-primary-foreground transition active:translate-y-[2px]"
            >
              {switching ? 'Keep current' : 'Keep tag'}
            </button>
          </div>
        </div>
      )}
    </BaseSheet>
  );
}

export const RewardTile = memo(function RewardTile({
  reward,
  rewardCatalog,
  isPremium,
  compact = false,
  className,
  onClick,
  hydrateDelayMs = 0,
  paused = false,
  hideBadge = false,
  frogClassName,
  flySize,
  flyOversample,
  still = false,
  lightTone = false,
  chunky = false,
}: {
  reward: QuestReward;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  compact?: boolean;
  chunky?: boolean;
  className?: string;
  onClick?: () => void;
  hydrateDelayMs?: number;
  paused?: boolean;
  hideBadge?: boolean;
  /** Optional class override for the frog cosmetic preview (e.g. a translate). */
  frogClassName?: string;
  /** Optional size override for the fly reward icon. */
  flySize?: number;
  /** Backing-resolution headroom for flies shown inside scale animations. */
  flyOversample?: number;
  /** Draw outfits as a one-frame snapshot instead of a live Rive frog. */
  still?: boolean;
  lightTone?: boolean;
}) {
  const { ref, hasHydrated } = useDelayedHydration<HTMLDivElement>(
    hydrateDelayMs,
  );
  const lookupId = reward.itemId ?? reward.backgroundId;
  const item = lookupId ? rewardCatalog[lookupId] : null;
  const isShield = reward.type === 'SHIELD';
  const baseTone = item
    ? REWARD_TILE_TONE[item.rarity]
    : reward.type === 'FLIES'
      ? REWARD_TILE_TONE.flies
      : isShield
        ? REWARD_TILE_TONE.uncommon
        : REWARD_TILE_TONE.default;
  const tone = lightTone ? lightTileTone(baseTone) : baseTone;
  const quantityLabel = getRewardQuantityLabel(reward, isPremium);
  const previewIndices = item
    ? {
        skin: item.slot === 'skin' ? item.riveIndex : 0,
        mood: 0,
        hat: item.slot === 'hat' ? item.riveIndex : 0,
        body: item.slot === 'body' ? item.riveIndex : 0,
        hand_item: item.slot === 'hand_item' ? item.riveIndex : 0,
      }
    : null;

  return (
    <div
      ref={ref}
      className={cn(
        'group relative flex items-center justify-center overflow-visible border-2',
        chunky
          ? 'border-[#bcd9a9] bg-gradient-to-b from-[#f3faee] to-[#dcedcf] shadow-[0_3px_0_#a9cb93] dark:border-white/15 dark:from-white/[0.09] dark:to-white/[0.04] dark:shadow-[0_3px_0_rgba(0,0,0,0.4)]'
          : cn('shadow-sm', tone.border, tone.bg, tone.shadow),
        chunky && reward.type === 'FLIES' && 'dark:border-[#8eb386] dark:from-[#d6eaca] dark:to-[#b5d4ac]',
        compact ? 'h-16 w-16 rounded-[20px]' : 'h-12 w-12 rounded-xl',
        onClick &&
          'cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        className,
      )}
      title={rewardLabel(reward, rewardCatalog, isPremium)}
      data-fly-source={reward.type === 'FLIES' ? '' : undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(event) => {
        if (!onClick) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
    >
      {reward.type === 'FLIES' ? (
        <div className="relative flex items-center justify-center w-full h-full">
          <Fly
            size={flySize ?? (compact ? 30 : 22)}
            y={-1}
            paused={paused}
            interactive={false}
            oversample={flyOversample}
          />
        </div>
      ) : isShield ? (
        <Icon
          name="lilyPad"
          label="Lily Pad"
          className={cn('relative z-10', compact ? 'h-9 w-9' : 'h-7 w-7')}
        />
      ) : item?.slot === 'background' ? (
        <div className="absolute inset-0 z-10 overflow-hidden rounded-[inherit]">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.imageUrl}
              alt={item.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <RewardTileGloss />
          )}
        </div>
      ) : item?.slot === 'container' && hasHydrated ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          <PackArt
            tier={packTierForColor(item.riveIndex)}
            lively
            className={cn('h-[92%]', compact && 'drop-shadow-lg')}
          />
        </div>
      ) : item && hasItemArt(item) ? (
        <div className={cn('absolute z-10', compact ? 'inset-[10%]' : 'inset-[8%]')}>
          <ItemArt item={item} />
        </div>
      ) : previewIndices && hasHydrated ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          {still ? (
            <FrogSnapshot
              className={cn(
                'object-contain',
                compact
                  ? 'h-[118%] w-[118%] -translate-y-[18%]'
                  : 'h-[120%] w-[120%] translate-y-[8%]',
                frogClassName,
              )}
              indices={previewIndices}
              width={compact ? 96 : 64}
              height={compact ? 96 : 64}
            />
          ) : (
            <Frog
              className={cn(
                'object-contain',
                compact
                  ? 'h-[118%] w-[118%] -translate-y-[18%]'
                  : 'h-[120%] w-[120%] translate-y-[8%]',
                frogClassName,
              )}
              indices={previewIndices}
              width={compact ? 96 : 64}
              height={compact ? 96 : 64}
              paused={paused}
            />
          )}
        </div>
      ) : item || reward.type === 'BOX' ? (
        <RewardTileGloss />
      ) : (
        <Trophy
          className={cn(
            'relative text-primary',
            compact ? 'h-5 w-5' : 'h-4 w-4',
          )}
        />
      )}

      {!hideBadge && hasRewardQuantityBadge(reward) && (
        <div
          className={cn(
            'absolute z-30 flex justify-center',
            compact ? '-right-1.5 -top-1.5' : '-right-1 -top-1',
          )}
        >
          <span
            className={cn(
              'flex items-center justify-center rounded-md border border-white/10 bg-black/50 font-bold tracking-wide text-white shadow-sm backdrop-blur-sm',
              compact
                ? 'min-w-5 px-1 py-0 text-[9px] leading-[16px]'
                : 'min-w-4 px-1 py-0.5 text-[8px]',
            )}
          >
            {quantityLabel}
          </span>
        </div>
      )}
    </div>
  );
});

function RewardTileGloss() {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
      <div className="absolute inset-y-[-24%] left-0 w-1/3 bg-gradient-to-r from-transparent via-white/65 to-transparent opacity-90 animate-[shine_1.35s_ease-in-out_2_both] dark:via-current dark:opacity-20" />
    </div>
  );
}

export function rewardLabel(
  reward: QuestReward,
  rewardCatalog: Record<string, QuestRewardCatalogItem>,
  isPremium = false,
) {
  if (reward.type === 'FLIES') {
    const amount = getRewardQuantityLabel(reward, isPremium);
    return `${amount} ${amount === '1' ? 'fly' : 'flies'}`;
  }
  if (reward.type === 'SHIELD') {
    const amount = Math.max(1, reward.amount ?? 1);
    return amount > 1 ? `${amount} Lily Pads` : 'Lily Pad';
  }
  const id = reward.itemId ?? reward.backgroundId;
  if (id) {
    return rewardCatalog[id]?.name ?? id;
  }
  return 'Reward';
}

export function getRewardQuantityLabel(reward: QuestReward, _isPremium: boolean) {
  if (reward.type === 'FLIES') {
    if (reward.amountMode === 'random') {
      const min = Math.max(1, reward.minAmount ?? 1);
      const max = Math.max(min, reward.maxAmount ?? min);
      return min === max ? String(max) : `${min}-${max}`;
    }

    return String(Math.max(0, reward.amount ?? 0));
  }

  const base = reward.amount && reward.amount > 1 ? reward.amount : 1;
  // Multiplication sign, not a lowercase x, to match the Lily Pad badge.
  return `\u00d7${base}`;
}

