'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { QuestDialog } from '@/components/quests/QuestDialog';
import {
  ChevronRight,
  Check,
  Copy,
  Gift,
  Lock,
  Monitor,
  RotateCw,
  Sparkles,
  TriangleAlert,
  Trophy,
  X,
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
import { GiftRive } from './gift-box/GiftBox';
import { ItemCard } from './skins/ItemCard';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { HOME_CARD_SURFACE } from './taskSurfaces';
import { QuestRewardTileBadge } from '@/lib/questClaims';
import { QuestTrack } from './QuestTrack';
import { guideContextForBlock, guideIdForBlock } from '@/lib/hints/guides';
import { useUIStore } from '@/lib/uiStore';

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

type QuestCardData = {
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

type BaseCardProps = {
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  claiming?: boolean;
  claimingObjectiveId?: string | null;
  onClaimObjective?: (objectiveId: string) => void;
  paused?: boolean;
};

type RewardPopupState = {
  eyebrow: string;
  title: string;
  rewards: QuestReward[];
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
        <span
          className={cn(
            '-my-1.5 shrink-0',
            compact ? 'h-8 w-8 -translate-y-[5px]' : 'h-11 w-11 -translate-y-[8px]',
            iconClassName,
          )}
        >
          <GiftRive
            className="h-full w-full"
            color={item.riveIndex}
            paused={false}
            animation="box_shake"
          />
        </span>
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

function useTimeLeft() {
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

export function dailyRowState(
  block: QuestCardLogicBlock,
  claimed: boolean,
): QuestPathNodeState {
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

const DAILY_BUTTON = 'h-11 min-w-20 shrink-0 rounded-[14px] px-3 text-sm font-black focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:translate-y-0.5 disabled:opacity-60';
export const QUEST_CLAIM_STYLE = 'bg-amber-300 text-amber-950 shadow-[0_3px_0_#cf8419] enabled:hover:bg-amber-200 active:shadow-none';
export const QUEST_CLAIM_MOTION = 'claim-wobble active:animate-none focus-visible:animate-none disabled:animate-none';
const DAILY_CLAIM = `${DAILY_BUTTON} ${QUEST_CLAIM_STYLE}`;

function BonusFly({ large = false }: { large?: boolean }) {
  return (
    <span aria-hidden className={cn(
      "block shrink-0 bg-[url('/quest-bonus-fly.svg')] bg-contain bg-center bg-no-repeat",
      large ? 'size-24' : '-mx-1.5 size-[60px]',
    )} />
  );
}

function dailyBonus(sweep: DailySweepInfo, premium: boolean) {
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

function DailyBonusStrip({
  done,
  total,
  sweep,
  claiming,
  onClaim,
  rewardCatalog,
  isPremium,
  paused,
}: {
  done: number;
  total: number;
  sweep: DailySweepInfo;
  claiming: boolean;
  onClaim?: () => void;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  paused: boolean;
}) {
  const [oddsOpen, setOddsOpen] = useState(false);
  const ready = sweep.claimable && !!onClaim;
  const resting = sweep.todayComplete && !ready;

  const { flyOnly } = dailyBonus(sweep, isPremium);
  const title = ready ? 'Bonus ready!' : resting ? 'Bonus collected' : flyOnly ? 'Bonus flies' : 'Daily bonus';
  const readyDetail = sweep.pendingRolls > 1
    ? `${sweep.pendingRolls} bonuses waiting`
    : flyOnly ? 'Claim your extra flies' : 'Claim your reward';
  const detail = ready ? readyDetail : resting ? 'New quests tomorrow' : 'Finish all daily quests';
  const claimBonus = ready ? () => {
    setOddsOpen(false);
    onClaim?.();
  } : undefined;

  return (
    <div className={cn('flex items-center gap-2 px-3', ready ? 'bg-amber-50 dark:bg-amber-400/10' : 'bg-primary/5')}>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOddsOpen(true)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-3.5 text-left focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary narrow:gap-2.5"
      >
        <BonusFly />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[15px] font-bold leading-tight">{title}</span>
          <span className="text-[13px] font-bold leading-snug text-foreground/75">{detail}</span>
          {!ready && !resting && total > 0 && (
            <span className="mt-1"><QuestTrack progress={done} target={total} /></span>
          )}
        </span>
        {!ready && <ChevronRight aria-hidden className="size-5 shrink-0 text-primary/70" strokeWidth={3} />}
      </button>
      {ready && (
        <button
          type="button"
          onClick={claimBonus}
          disabled={claiming}
          className={cn(DAILY_CLAIM, !claiming && QUEST_CLAIM_MOTION)}
        >
          {claiming ? 'Claiming…' : 'Claim'}
        </button>
      )}
      <SweepOddsPopup
        open={oddsOpen}
        sweep={sweep}
        rewardCatalog={rewardCatalog}
        isPremium={isPremium}
        onClose={() => setOddsOpen(false)}
        onClaim={claimBonus}
        claiming={claiming}
        paused={paused}
      />
    </div>
  );
}

function dailyRowLabel(block: QuestCardLogicBlock) {
  if (block.type === 'season_step') {
    const tasks = `${block.target} ${block.target === 1 ? 'task' : 'tasks'}`;
    return block.seasonTier ? `Finish ${tasks} toward Tier ${block.seasonTier}` : `Finish ${tasks} for the season`;
  }
  if (block.type === 'prompt') return undefined;
  const base = formatQuestObjective(block);
  const match = /^Finish (\d+) tasks?\b/.exec(base);
  if (!match) return undefined;
  const count = Number(match[1]);
  return `Complete ${count} ${count === 1 ? 'goal' : 'goals'}${base.slice(match[0].length)}`;
}

export function DailyChecklistCard({
  quests,
  rewardCatalog,
  isPremium,
  claimingObjectiveId,
  onClaimObjective,
  sweep,
  claimingSweep = false,
  onClaimSweep,
  paused = false,
  claimingSeason = false,
  onClaimSeasonStep,
  onAnswerPrompt,
  onOpenSeason,
}: Omit<BaseCardProps, 'onClaimObjective'> & {
  quests: Array<QuestCardData & { placement: 'daily' }>;
  onClaimObjective?: (questId: string, objectiveId: string) => void;
  sweep?: DailySweepInfo | null;
  claimingSweep?: boolean;
  onClaimSweep?: () => void;
  claimingSeason?: boolean;
  onClaimSeasonStep?: (seasonId: string, tier: number) => void;
  onAnswerPrompt?: (questId: string, block: QuestCardLogicBlock) => void;
  onOpenSeason?: () => void;
}) {
  const timeLeft = useTimeLeft();
  const [rewardPopup, setRewardPopup] = useState<RewardPopupState | null>(null);
  const rows = quests.flatMap((quest) =>
    quest.logic.map((block) => {
      const claimed = (quest.claimedObjectiveIds ?? []).includes(block.id);
      return { quest, block, claimed, state: dailyRowState(block, claimed) };
    }),
  );
  // Keep the configured order within each group, including quests with multiple goals.
  const priority = { ready: 0, open: 1, done: 2, locked: 3 };
  rows.sort((a, b) => priority[a.state] - priority[b.state]);
  const total = rows.length;
  const done = rows.filter((row) => row.state !== 'open').length;
  const openCount = total - done;

  return (
    <div>
      <QuestSectionHeader
        title="Daily quests"
        count={total > 0 ? openCount === 0 ? 'All done' : `${done}/${total} done` : undefined}
        right={
          timeLeft ? (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap pr-1 text-[13px] font-bold tabular-nums text-foreground/75">
              <RotateCw aria-hidden className="h-3.5 w-3.5 shrink-0" strokeWidth={2.75} />
              <span className="sr-only">Resets in </span>
              {timeLeft}
            </span>
          ) : null
        }
      />

      <div className={cn(QUEST_CARD_CLASS, 'divide-y divide-border/60')}>
        {rows.map((row) => (
          <QuestObjectiveRow
            key={`${row.quest.id}:${row.block.id}`}
            block={row.block}
            card
            grouped
            label={dailyRowLabel(row.block)}
            onGo={
              row.block.type === 'season_step'
                ? onOpenSeason ?? null
                : row.block.type === 'prompt'
                  ? undefined
                  : null
            }
            claimed={row.claimed}
            claiming={
              row.block.type === 'season_step'
                ? claimingSeason
                : claimingObjectiveId === row.block.id
            }
            isPremium={isPremium}
            rewardCatalog={rewardCatalog}
            onOpenRewards={(rewards) =>
              setRewardPopup({
                eyebrow: row.block.type === 'season_step' ? 'Season' : 'Quest',
                title:
                  row.block.type === 'season_step' && row.block.seasonTier
                    ? `Tier ${row.block.seasonTier} rewards`
                    : 'Rewards',
                rewards,
              })
            }
            onClaim={
              row.block.type === 'season_step'
                ? onClaimSeasonStep && row.block.seasonId && row.block.seasonTier
                  ? () => onClaimSeasonStep(row.block.seasonId!, row.block.seasonTier!)
                  : undefined
                : onClaimObjective
                  ? () => onClaimObjective(row.quest.id, row.block.id)
                  : undefined
            }
            onAnswer={
              row.block.type === 'prompt' && onAnswerPrompt
                ? () => onAnswerPrompt(row.quest.id, row.block)
                : undefined
            }
          />
        ))}
        {sweep ? (
          <DailyBonusStrip
            done={sweep.objectivesDone ?? done}
            total={sweep.objectivesTotal ?? total}
            sweep={sweep}
            claiming={claimingSweep}
            onClaim={onClaimSweep}
            rewardCatalog={rewardCatalog}
            isPremium={isPremium}
            paused={paused}
          />
        ) : null}
      </div>

      <RewardDetailsPopup
        open={!!rewardPopup}
        eyebrow={rewardPopup?.eyebrow ?? ''}
        title={rewardPopup?.title ?? ''}
        rewards={rewardPopup?.rewards ?? []}
        rewardCatalog={rewardCatalog}
        isPremium={isPremium}
        onClose={() => setRewardPopup(null)}
        paused={paused}
      />
    </div>
  );
}

export const QUEST_CARD_CLASS = `overflow-hidden ${HOME_CARD_SURFACE}`;

export const QUEST_ROW_CARD = HOME_CARD_SURFACE;

export function QuestGoButton({
  onPress,
  label = 'Show me how',
  className,
}: {
  onPress: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onPress();
      }}
      className={cn(
        '-mr-1 grid h-11 w-9 shrink-0 touch-manipulation place-items-center rounded-xl text-foreground/30 transition-[transform,color] duration-150 hover:text-foreground/60 active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        className,
      )}
    >
      <ChevronRight className="h-6 w-6" strokeWidth={3} />
    </button>
  );
}

export type QuestPathNodeState = 'open' | 'ready' | 'done' | 'locked';

function QuestPathNode({
  state,
  prize = false,
  icon,
}: {
  state: QuestPathNodeState;
  prize?: boolean;
  icon?: React.ReactNode;
}) {
  const size = prize ? 'h-8 w-8' : 'h-[26px] w-[26px]';
  if (state === 'done') {
    return (
      <span className={cn('grid place-items-center rounded-full bg-[#4f9149] text-white ring-4 ring-background', size)}>
        <Check className={prize ? 'h-4 w-4' : 'h-3.5 w-3.5'} strokeWidth={3.5} />
      </span>
    );
  }
  if (state === 'ready') {
    return (
      <span className={cn('grid place-items-center rounded-full bg-[var(--season-accent,#f59e0b)] text-white ring-4 ring-background', size)}>
        {prize ? <Gift className="h-4 w-4" strokeWidth={2.75} /> : <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
      </span>
    );
  }
  if (state === 'locked') {
    return (
      <span className={cn('grid place-items-center rounded-full bg-amber-100 text-amber-600 ring-4 ring-background dark:bg-amber-500/15', size)}>
        {icon ?? <Lock className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    );
  }
  if (prize) {
    return (
      <span className={cn('grid place-items-center rounded-full border-[2.5px] border-[var(--season-fill,rgba(251,191,36,0.7))] bg-[var(--season-tint,#fffbeb)] text-[var(--season-accent,#f59e0b)] ring-4 ring-background dark:bg-[var(--season-soft,rgba(245,158,11,0.1))]', size)}>
        <Gift className="h-4 w-4" strokeWidth={2.75} />
      </span>
    );
  }
  return (
    <span
      className={cn(
        'grid place-items-center rounded-full border-[2.5px] border-primary bg-card ring-4 ring-background',
        size,
      )}
    />
  );
}

export type QuestPathStop = {
  key: string;
  state: QuestPathNodeState;
  prize?: boolean;
  icon?: React.ReactNode;
  content: React.ReactNode;
};

export function QuestPath({ stops }: { stops: QuestPathStop[] }) {
  const reached = stops.map((stop) => stop.state === 'done' || stop.state === 'ready');
  return (
    <ol className="flex flex-col gap-2 lg:-ml-[38px]">
      {stops.map((stop, index) => {
        const first = index === 0;
        const last = index === stops.length - 1;
        const topReached = !first && reached[index - 1] && reached[index];
        const bottomReached = !last && reached[index] && reached[index + 1];
        return (
          <li key={stop.key} className="flex items-stretch gap-1.5">
            <span aria-hidden className="relative flex w-8 shrink-0 flex-col items-center">
              <span
                className={cn(
                  'flex-1',
                  first
                    ? 'opacity-0'
                    : topReached
                      ? 'w-[3px] bg-[#4f9149]'
                      : 'w-[2.5px] bg-[linear-gradient(currentColor_6px,transparent_6px)] bg-[length:100%_11px] bg-top text-muted-foreground/30',
                )}
              />
              <span className="relative z-10 py-1">
                <QuestPathNode state={stop.state} prize={stop.prize} icon={stop.icon} />
              </span>
              <span
                className={cn(
                  '-mb-2 flex-1',
                  last
                    ? 'opacity-0'
                    : bottomReached
                      ? 'w-[3px] bg-[#4f9149]'
                      : 'w-[2.5px] bg-[linear-gradient(currentColor_6px,transparent_6px)] bg-[length:100%_11px] bg-bottom text-muted-foreground/30',
                )}
              />
            </span>
            <div className="min-w-0 flex-1">{stop.content}</div>
          </li>
        );
      })}
    </ol>
  );
}

export function QuestSectionHeader({
  title,
  count,
  right,
  icon,
}: {
  title: string;
  count?: string;
  right?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-2 pb-1.5 pl-3.5 pr-1">
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        {icon && <span className="self-center">{icon}</span>}
        <span role="heading" aria-level={2} className="truncate text-[20px] font-black tracking-tight text-foreground narrow:text-lg">
          {title}
        </span>
        {count && (
          <span className="shrink-0 text-[13px] font-bold tabular-nums text-foreground/75 narrow:text-xs">
            {count}
          </span>
        )}
      </span>
      {right && <span className="flex shrink-0 items-center gap-1.5">{right}</span>}
    </div>
  );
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
  giftAnimation,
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
  giftAnimation?: string;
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
        giftAnimation={giftAnimation}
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

function SweepOddsPopup({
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
        <BonusFly large />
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
              return (
                <li key={id || index} className={compact
                  ? 'flex min-w-0 max-w-32 flex-1 flex-col items-center gap-1 rounded-2xl bg-muted px-1 py-3'
                  : 'flex items-center gap-3 py-2.5 text-left'}>
                  {!compact && (
                    <SweepRewardTile reward={reward} rewardCatalog={rewardCatalog} isPremium={isPremium}
                      paused={paused} still hideBadge flySize={30} className="size-12 shrink-0 rounded-xl" />
                  )}
                  <span className="min-w-0 flex-1 break-words text-sm font-black leading-snug">
                    {reward.type === 'FLIES' && '+'}{sweepRewardLabel(reward, rewardCatalog, isPremium)}
                  </span>
                  <span className="shrink-0 text-[13px] font-bold tabular-nums text-primary">
                    {pct < 0.1 ? '<0.1' : Number(pct.toFixed(1))}% chance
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
            className={cn(DAILY_CLAIM, 'min-h-12 w-full text-[15px]')}>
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
  const [rewardPopupOpen, setRewardPopupOpen] = useState(false);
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
    <div className={cn(QUEST_ROW_CARD, 'py-3 pl-3 pr-3')}>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setRewardPopupOpen(true)}
          aria-label="See quest reward"
          className="relative flex shrink-0 cursor-pointer items-center py-1"
        >
          <RewardTile
            reward={moveToWeb.reward}
            rewardCatalog={rewardCatalog}
            isPremium={isPremium}
            compact
            paused={paused}
            hideBadge={moveToWeb.reward.type !== 'FLIES'}
            flySize={22}
            giftAnimation="box_shake"
            className="h-11 w-11 rounded-xl min-[400px]:h-12 min-[400px]:w-12"
          />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold leading-tight text-foreground">
            {moveToWeb.claimable
              ? 'Your reward is ready!'
              : 'Plan your week on the big screen'}
          </p>
          <p className="mt-1 text-[12.5px] font-semibold leading-tight text-muted-foreground">
            {moveToWeb.claimable
              ? 'Thanks for hopping onto the web'
              : 'Log in on your computer once to unlock this prize'}
          </p>
        </div>
        {moveToWeb.claimable && onClaim ? (
          <span
            className={cn('inline-flex shrink-0', !claiming && 'claim-wobble')}
          >
            <button
              type="button"
              onClick={onClaim}
              disabled={claiming}
              className={DAILY_CLAIM}
            >
              {claiming ? 'Claiming...' : 'Claim'}
            </button>
          </span>
        ) : (
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-sky-500/10 text-sky-500">
            <Monitor className="h-5 w-5" strokeWidth={2.5} />
          </div>
        )}
      </div>
      {!moveToWeb.claimable && (
        <button
          type="button"
          onClick={() => void copyUrl()}
          aria-label={`Copy ${host}`}
          className="mt-2.5 flex w-full items-center gap-2 rounded-xl border border-dashed border-border bg-muted/50 px-3 py-2 text-left transition-colors hover:bg-muted active:scale-[0.99]"
        >
          <span className="min-w-0 flex-1 truncate text-[12px] font-black text-foreground">
            {host}
          </span>
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1 text-[12px] font-black',
              copied ? 'text-emerald-500' : 'text-muted-foreground',
            )}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={2.75} />
                Copy
              </>
            )}
          </span>
        </button>
      )}
      <RewardDetailsPopup
        open={rewardPopupOpen}
        eyebrow="Web quest"
        title="Reward"
        rewards={[moveToWeb.reward]}
        rewardCatalog={rewardCatalog}
        isPremium={isPremium}
        onClose={() => setRewardPopupOpen(false)}
        paused={paused}
      />
    </div>
  );
}

export function QuestObjectiveRow({
  block,
  claimed = false,
  claiming = false,
  isPremium,
  rewardCatalog,
  onOpenRewards,
  onClaim,
  onAnswer,
  card = false,
  grouped = false,
  divider = true,
  dimmed = false,
  className,
  label,
  onGo,
}: {
  label?: string;
  onGo?: (() => void) | null;
  block: QuestCardLogicBlock;
  claimed?: boolean;
  claiming?: boolean;
  isPremium: boolean;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  onOpenRewards?: (rewards: QuestReward[]) => void;
  onClaim?: () => void;
  onAnswer?: () => void;
  card?: boolean;
  grouped?: boolean;
  divider?: boolean;
  dimmed?: boolean;
  className?: string;
}) {
  const startHintGuide = useUIStore((state) => state.startHintGuide);
  const isSeason = block.type === 'season_step';
  const isPrompt = block.type === 'prompt';
  const shownRewardList = isSeason ? block.seasonRewards ?? [] : block.rewards ?? [];
  const hasRewards = shownRewardList.length > 0;
  const rowState = dailyRowState(block, claimed);
  const claimable = rowState === 'ready';
  const done = rowState === 'done';
  const rewards = hasRewards ? sortStreakPrizes(shownRewardList, rewardCatalog) : [];
  const communityPrompt =
    block.promptKind === 'poll' || block.promptKind === 'this_or_that';
  const goAction =
    !isPrompt && onGo !== null && !done && !claimable && !dimmed && (onGo || !isSeason)
      ? onGo ?? (() => startHintGuide(guideIdForBlock(block), guideContextForBlock(block)))
      : null;
  const savedCheckin = done && block.promptKind === 'checkin' && !!block.promptAnswered;
  const rowAction = isPrompt ? ((!done || savedCheckin) && !dimmed ? onAnswer ?? null : null) : goAction;
  const Body = rowAction ? 'button' : 'div';
  const optionEmojis =
    isPrompt && !done && block.promptOptions?.length && block.promptOptions.every((option) => option.emoji)
      ? block.promptOptions.map((option) => option.emoji as string)
      : null;

  const rewardNames = rewards.map((reward) => rewardLabel(reward, rewardCatalog, isPremium)).join(', ');
  const title = label ?? formatQuestObjective(block);
  return (
    <div
      data-dock-row
      className={cn(
        'flex items-center gap-3 px-3 py-3.5 narrow:gap-2.5',
        card && !grouped && QUEST_ROW_CARD,
        !card && divider && 'border-t border-border/60',
        claimable && 'bg-amber-50/80 dark:bg-amber-400/10',
        dimmed && 'opacity-55',
        className,
      )}
    >
      {hasRewards && (
        <button
          type="button"
          disabled={!onOpenRewards}
          onClick={() => onOpenRewards?.(rewards)}
          aria-label={`See rewards for ${title}, ${rewardNames}`}
          className="grid min-h-12 min-w-12 shrink-0 place-items-center rounded-xl focus-visible:ring-2 focus-visible:ring-primary"
        >
          <QuestRewardTileBadge rewards={rewards} catalog={rewardCatalog} isPremium={isSeason ? false : isPremium} />
        </button>
      )}
      <Body
        {...(rowAction ? { type: 'button' as const, onClick: rowAction } : {})}
        className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="break-words text-[15px] font-bold leading-snug text-foreground">
          {title}
        </span>
        {done || claimable ? (
          <span className="flex items-center gap-1 text-[13px] font-bold leading-4 text-primary">
            <Check aria-hidden size={15} strokeWidth={3.5} />
            {done ? 'Completed' : 'Reward ready'}
          </span>
        ) : optionEmojis ? (
          <span aria-hidden className="flex flex-wrap gap-1 text-base leading-none">
            {optionEmojis.map((emoji, index) => (
              <span key={index} className="grid size-6 place-items-center rounded-full bg-muted">{emoji}</span>
            ))}
          </span>
        ) : !isPrompt && (
          <QuestTrack progress={block.progress} target={block.target} size={card ? 'lg' : 'md'} />
        )}
      </Body>
      {claimable && onClaim ? (
        <button
          type="button"
          onClick={onClaim}
          aria-label={`Claim reward for ${title}`}
          disabled={claiming}
          className={cn(DAILY_CLAIM, !claiming && QUEST_CLAIM_MOTION)}
        >
          {claiming ? 'Claiming…' : 'Claim'}
        </button>
      ) : isPrompt && !dimmed && onAnswer && (!done || communityPrompt || savedCheckin) ? (
        <button
          type="button"
          onClick={onAnswer}
          className={cn(DAILY_BUTTON, done ? 'bg-muted text-foreground'
            : 'border-2 border-[#afd59c] bg-[#e2f5d6] text-[#285c32] shadow-[0_3px_0_#94bd80] hover:bg-[#d6efc6] active:shadow-none')}
        >
          {savedCheckin ? 'View' : done ? 'Results' : 'Answer'}
        </button>
      ) : goAction ? (
        <QuestGoButton onPress={goAction} label={isSeason ? 'View rewards' : 'Show me how'} />
      ) : done && (
        <span className="mx-[18px] grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <Check size={25} strokeWidth={3.5} />
        </span>
      )}
    </div>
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

export function RewardDetailsPopup({
  open,
  eyebrow,
  title,
  rewards,
  rewardCatalog,
  isPremium,
  onClose,
  paused = false,
}: {
  open: boolean;
  eyebrow: string;
  title: string;
  rewards: QuestReward[];
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  onClose: () => void;
  paused?: boolean;
}) {
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/45 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className={cn(
          'max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-border bg-card p-4 text-card-foreground shadow-2xl sm:p-6',
          rewards.length === 1 && 'sm:max-w-sm',
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-border/40">
          <div>
            <p className="text-[13px] font-black text-muted-foreground">
              {eyebrow}
            </p>
            <h3 className="mt-1 text-2xl font-black leading-none text-foreground">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center transition border rounded-lg h-9 w-9 border-border/50 bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close reward details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className={cn('grid grid-cols-2 gap-3 mt-5 sm:gap-4', rewards.length === 1 && 'sm:mx-auto sm:max-w-60 sm:grid-cols-1')}>
          {rewards.map((reward, index) => (
            <QuestRewardDetailCard
              key={`${index}-${reward.type}-${reward.itemId ?? reward.amount ?? reward.minAmount ?? ''}`}
              reward={reward}
              rewardCatalog={rewardCatalog}
              isPremium={isPremium}
              paused={paused}
            />
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function QuestRewardDetailCard({
  reward,
  rewardCatalog,
  isPremium,
  paused = false,
}: {
  reward: QuestReward;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  paused?: boolean;
}) {
  const lookupId = reward.itemId ?? reward.backgroundId;
  const item = lookupId ? rewardCatalog[lookupId] : null;

  if (item?.slot === 'background') {
    return (
      <div className="relative flex flex-col overflow-hidden rounded-2xl border-[3px] border-emerald-500 bg-emerald-50 p-2.5 text-center shadow-emerald-500/15 dark:bg-emerald-950/30">
        <div className="relative mx-auto mt-4 mb-2 flex aspect-[1/0.75] w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-emerald-100 to-emerald-50 shadow-inner dark:from-emerald-900/40 dark:to-emerald-950/40">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
          ) : null}
        </div>
        <p className="pb-1 text-xs font-bold leading-tight text-foreground">
          {item.name}
        </p>
      </div>
    );
  }

  if (!item) {
    const quantityLabel = getRewardQuantityLabel(reward, isPremium);

    return (
      <div className="relative flex flex-col overflow-hidden rounded-2xl border-[3px] border-emerald-500 bg-emerald-50 p-2.5 text-center shadow-emerald-500/15 dark:bg-emerald-950/30">
        <div className="relative mx-auto mt-4 mb-2 flex aspect-[1/0.75] w-full items-center justify-center rounded-xl bg-gradient-to-br from-emerald-100 to-emerald-50 shadow-inner dark:from-emerald-900/40 dark:to-emerald-950/40">
          <div className="absolute right-1.5 top-1.5 z-20 rounded-lg border border-white/10 bg-black/50 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-sm">
            {quantityLabel}
          </div>
          <Fly size={62} y={-1} paused={paused} interactive={false} />
        </div>
        <p className="pb-1 text-xs font-bold leading-tight text-foreground">
          {rewardLabel(reward, rewardCatalog, isPremium)}
        </p>
      </div>
    );
  }

  const itemDef: ItemDef = {
    ...item,
    slot: item.slot as ItemDef['slot'],
    icon: '',
    priceFlies: 0,
  };

  return (
    <ItemCard
      item={itemDef}
      ownedCount={getRewardOwnedCount(reward, isPremium)}
      isEquipped={false}
      canAfford
      actionLoading={false}
      mode="inventory"
      hidePrice
      customAction={<div className="h-0" />}
      pausePreview={paused}
    />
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
  giftAnimation,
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
  /** Optional gift-box animation override (e.g. 'box_shake'). */
  giftAnimation?: string;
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
          <div
            className={cn(
              compact
                ? 'h-[118%] w-[118%] drop-shadow-lg'
                : 'h-[124%] w-[124%]',
              // The box sits low inside its own rive frame, so every tile gets
              // the same lift. Applying it only to the animated tile is what
              // made a stack's lead gift float above its neighbours.
              '-translate-y-[13%]',
            )}
          >
            <GiftRive className="w-full h-full" color={item.riveIndex} paused={false} animation={giftAnimation} />
          </div>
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

function getRewardOwnedCount(reward: QuestReward, _isPremium: boolean) {
  const base = reward.amount && reward.amount > 1 ? reward.amount : 1;
  return base;
}
