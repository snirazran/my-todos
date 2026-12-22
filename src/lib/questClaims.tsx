'use client';

import { useEffect, useReducer, useRef, useState } from 'react';
import { hapticSuccess, hapticTick } from '@/lib/haptics';
import { playObjectiveDone } from '@/lib/catchSounds';
import { hasRewardQuantityBadge } from '@/lib/quests/rewardQuantity';
import dynamic from 'next/dynamic';
import { mutate } from 'swr';
import { countClaimableRewards, type Claimable } from './quests/claimables';
import { Lightbulb, Play } from 'lucide-react';
import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';

const RewardTile = dynamic(
  () => import('@/components/ui/QuestCards').then((m) => m.RewardTile),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden
        className="h-11 w-11 rounded-xl border-2 border-border/40 bg-muted/60"
      />
    ),
  },
);

type Catalog = Record<string, QuestRewardCatalogItem>;

export type ObjectiveTagChip = {
  id: string;
  name: string;
  color: string;
};

export type { Claimable };

export const OPEN_SEASON_KEY = 'quests:openSeason';

export type Trackable = {
  id: string;
  questId?: string;
  prompt?: import('@/components/quests/FrogPromptSheet').FrogPromptBlock;
  placement: 'daily';
  categoryId?: string;
  categoryName?: string;
  objectiveLabel: string;
  remainingLabel: string;
  objectiveType?: string;
  metricKey?: string;
  actionKey?: string;
  questDone?: number;
  questTotal?: number;
  tags?: ObjectiveTagChip[];
  needsFocusTags?: boolean;
  progress: number;
  target: number;
  tierIndex?: number;
  reward?: any;
  rewards?: any[];
  hint?: string;
  guideId?: string;
  guideContext?: import('@/lib/hints/guides').HintGuideContext;
  lastProgressAt?: string;
  expiresAt?: string;
  effortToActNow?: number;
  effortToComplete?: number;
  effortAtRiskDays?: number;
  rewardValue?: number;
};

type HomeData = {
  claimables: Claimable[];
  trackables: Trackable[];
};

function currentTimezone(): string {
  return typeof window !== 'undefined'
    ? Intl.DateTimeFormat().resolvedOptions().timeZone
    : 'UTC';
}

function homeQuestsKey() {
  return `/api/quests?view=home&timezone=${encodeURIComponent(currentTimezone())}`;
}

// Clear a confirmed claim in Home and the navigation badge even if the
// subsequent refresh is slow or offline. The refresh supplies the next roll.
export function removeClaimedReward(id: string) {
  return mutate(homeQuestsKey(), (data: HomeData | undefined) => {
    if (!data?.claimables) return data;
    const claimables = data.claimables.filter((item) => item.id !== id);
    return { ...data, claimables, claimableCount: countClaimableRewards(claimables) };
  }, { revalidate: false });
}

export function removeAnsweredQuestion(questId: string, objectiveId: string) {
  return mutate(homeQuestsKey(), (data: HomeData | undefined) => {
    if (!data?.trackables) return data;
    const trackables = data.trackables.filter((task) =>
      task.questId !== questId || task.prompt?.id !== objectiveId,
    );
    return { ...data, trackables };
  }, { revalidate: false });
}

async function fetchHome(): Promise<HomeData | null> {
  const key = homeQuestsKey();
  try {
    const res = await fetch(key);
    if (!res.ok) return null;
    const data = await res.json();
    mutate(key, data, { revalidate: false });
    return {
      claimables: Array.isArray(data?.claimables)
        ? (data.claimables as Claimable[])
        : [],
      trackables: Array.isArray(data?.trackables)
        ? (data.trackables as Trackable[])
        : [],
    };
  } catch {
    return null;
  }
}

export async function refreshQuestHomeView(): Promise<void> {
  await fetchHome();
}

// Keep the full quests-page cache in step with the home view. Without this,
// navigating to /quests right after progressing a quest paints the stale
// cached payload first (old progress), then revalidates — replaying the
// fill/celebration animation from zero.
export function primeQuestsPageCache(): void {
  const key = `/api/quests?timezone=${encodeURIComponent(currentTimezone())}`;
  fetch(key)
    .then(async (res) => {
      if (!res.ok) return;
      const data = await res.json();
      mutate(key, data, { revalidate: false });
    })
    .catch(() => {});
}

export async function syncQuestProgress(): Promise<void> {
  await fetchHome();
  primeQuestsPageCache();
}

function rewardQuantityLabel(reward: any): string {
  if (reward?.type === 'FLIES') {
    if (reward.amountMode === 'random') {
      const min = Math.max(1, reward.minAmount ?? 1);
      const max = Math.max(min, reward.maxAmount ?? min);
      return min === max
        ? max.toLocaleString()
        : `${min.toLocaleString()}-${max.toLocaleString()}`;
    }
    return Math.max(0, reward.amount ?? 0).toLocaleString();
  }
  const base = reward?.amount && reward.amount > 1 ? reward.amount : 1;
  return `\u00d7${base}`;
}

const REWARD_RARITY_RANK: Record<string, number> = {
  legendary: 5,
  epic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

function sortRewardsByRarity(rewards: any[], catalog: Catalog): any[] {
  const rank = (reward: any) => {
    const lookupId = reward?.itemId ?? reward?.backgroundId;
    const item = lookupId ? catalog[lookupId] : null;
    return item ? REWARD_RARITY_RANK[item.rarity] ?? 0 : 0;
  };
  return [...rewards].sort((a, b) => rank(b) - rank(a));
}

// Three fits every row that renders this badge, and a stack of three reads as
// "here is the haul" where two plus a "+1" reads as truncation.
const MAX_REWARD_TILES = 3;

/**
 * The fan a stack of reward tiles sits in. The middle tile of an odd stack is
 * the one with no rotation, so its flat top reads as sitting lower than the
 * raised corners either side of it — it gets lifted rather than centred.
 */
export function rewardStackTileStyle(
  index: number,
  count: number,
): React.CSSProperties {
  const centerOffset = index - (count - 1) / 2;
  const centred = Math.abs(centerOffset) < 0.01;
  // Four or more tiles need a gentler fan and more room: at a 7deg step the
  // outer tiles splay, and at -8px each tile's quantity badge lands on the
  // neighbour behind it. Three or fewer keep the original geometry exactly.
  const wide = count > 3;
  return {
    marginLeft: index === 0 ? 0 : wide ? -3 : -8,
    transform:
      count > 1
        ? `rotate(${centerOffset * (wide ? 5 : 7)}deg) translateY(${centred ? -3 : Math.abs(centerOffset) * 2}px)`
        : undefined,
    zIndex: count - index,
  };
}

export function QuestRewardTileBadge({
  reward,
  rewards,
  catalog,
  isPremium,
  small,
  light,
}: {
  reward?: any;
  rewards?: any[];
  catalog: Catalog;
  isPremium: boolean;
  small?: boolean;
  light?: boolean;
}) {
  const all = (rewards?.length ? rewards : reward ? [reward] : []).filter(
    Boolean,
  );
  if (!all.length) return null;
  const sorted = all.length > 1 ? sortRewardsByRarity(all, catalog) : all;
  const shown = sorted.slice(0, MAX_REWARD_TILES);
  const extraCount = sorted.length - shown.length;
  return (
    <div className="relative flex shrink-0 items-center">
      {shown.map((item, i) => {
        return (
          <div
            key={`${i}-${item.type}-${item.itemId ?? item.backgroundId ?? item.amount ?? ''}`}
            className="relative"
            style={rewardStackTileStyle(i, shown.length)}
          >
            <RewardTile
              reward={item}
              rewardCatalog={catalog}
              isPremium={isPremium}
              hideBadge
              chunky
              className={
                small
                  ? 'h-11 w-11 rounded-xl'
                  : 'h-11 w-11 rounded-xl min-[400px]:h-12 min-[400px]:w-12'
              }
              frogClassName="-translate-y-[18%]"
              flySize={small ? 28 : 30}
              flyOversample={1.25}
              giftAnimation={i === 0 ? 'box_shake' : undefined}
              lightTone={light}
            />
            {hasRewardQuantityBadge(item) && (
              <span
                className={
                  small
                    ? 'absolute -right-1 -top-1 z-20 flex min-w-4 items-center justify-center rounded-md border border-white/10 bg-black/55 px-1 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-sm backdrop-blur-sm'
                    : 'absolute -right-1 -top-1 z-20 flex min-w-5 items-center justify-center rounded-md border border-white/10 bg-black/55 px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white shadow-sm backdrop-blur-sm'
                }
              >
                {rewardQuantityLabel(item)}
              </span>
            )}
          </div>
        );
      })}
      {extraCount > 0 && (
        <span
          className="pointer-events-none absolute -bottom-0.5 -right-1.5 z-30 flex h-4 min-w-4 items-center justify-center rounded-md border border-white/10 bg-black/55 px-1 text-[10px] font-black tracking-wide text-white shadow-sm backdrop-blur-sm"
        >
          +{extraCount}
        </span>
      )}
    </div>
  );
}

export function QuestTagPillInline({ tag }: { tag: ObjectiveTagChip }) {
  return (
    <span
      className="relative inline-block max-w-[8rem] truncate rounded-xl border px-2 py-0.5 align-middle text-[12px] font-black shadow-sm md:max-w-[10rem] md:px-3 md:py-1 md:text-[13px]"
      style={{
        backgroundColor: `${tag.color}20`,
        borderColor: `${tag.color}40`,
        color: tag.color,
      }}
    >
      {tag.name}
    </span>
  );
}

export function HintButton({
  text,
  tags,
  onShowMe,
  compact = false,
  iconOnly = false,
  placement = 'top',
}: {
  text: string;
  tags?: ObjectiveTagChip[];
  onShowMe?: () => void;
  compact?: boolean;
  iconOnly?: boolean;
  placement?: 'top' | 'bottom';
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  return (
    <span ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        aria-label="How to do this"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((v) => !v);
        }}
        className={
          iconOnly
            ? 'grid h-9 w-9 place-items-center rounded-full text-amber-500 transition-colors hover:bg-amber-500/10'
            : compact
              ? 'inline-flex h-6 items-center gap-1 rounded-lg px-1.5 text-[11px] font-black normal-case tracking-normal text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground'
              : 'inline-flex h-8 items-center justify-center rounded-xl border border-border/70 bg-background px-3 text-[12px] font-black text-muted-foreground shadow-[0_3px_0_0_rgba(15,23,42,0.08)] transition-all hover:text-foreground active:translate-y-[2px] active:shadow-none min-[400px]:px-3.5'
        }
      >
        {(compact || iconOnly) && (
          <Lightbulb
            className={
              iconOnly ? 'h-[18px] w-[18px]' : 'h-3.5 w-3.5 text-amber-500'
            }
            strokeWidth={2.75}
          />
        )}
        {!iconOnly && 'Hint'}
      </button>
      {open && (
        <span
          role="dialog"
          className={`absolute right-0 z-30 flex w-[17rem] max-w-[calc(100vw-2rem)] flex-col gap-2.5 rounded-2xl border border-border bg-popover p-3.5 text-left normal-case tracking-normal text-popover-foreground shadow-xl ring-1 ring-black/5 ${
            placement === 'bottom' ? 'top-full mt-1.5' : 'bottom-full mb-2.5'
          }`}
          onClick={(event) => event.stopPropagation()}
        >
          <span className="flex items-center gap-1.5 text-[12px] font-black text-muted-foreground">
            <Lightbulb className="h-3.5 w-3.5 text-amber-500" strokeWidth={2.75} />
            How to do this
          </span>
          <span className="text-[12.5px] font-medium leading-relaxed text-foreground">
            {text}
          </span>
          {tags?.length ? (
            <span className="flex flex-col gap-1.5 rounded-xl bg-muted/60 px-2.5 py-2">
              <span className="text-[11px] font-black text-muted-foreground">
                {tags.length > 1 ? 'Only these tags count' : 'Only this tag counts'}
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                {tags.map((tag) => (
                  <QuestTagPillInline key={tag.id} tag={tag} />
                ))}
              </span>
            </span>
          ) : null}
          {onShowMe && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setOpen(false);
                onShowMe();
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-[13px] font-black tracking-wide text-white shadow-[0_3px_0_0_#b45309] transition-all hover:translate-y-[-1px] hover:shadow-[0_4px_0_0_#b45309] active:translate-y-[2px] active:shadow-none"
            >
              <Play className="h-3 w-3 fill-current" />
              Show me
            </button>
          )}
          <span
            aria-hidden
            className="absolute right-6 top-full h-2.5 w-2.5 -translate-y-1/2 rotate-45 rounded-[2px] border-b border-r border-border bg-popover"
          />
        </span>
      )}
    </span>
  );
}

// Completion reveal: when an objective finishes while the user is watching,
// hold the "done" styling back briefly so the progress bar visibly fills to
// 100% first, then flip. Objectives that are already complete when first
// rendered (page load, navigation) flip instantly. Module-level state keeps
// the answer consistent across every component watching the same objective.
const REVEAL_DELAY_MS = 1000;
const revealSeenIncomplete = new Set<string>();
const revealCompletedAt = new Map<string, number>();
const revealHapticFired = new Set<string>();

export function useCompletionReveal(id: string, complete: boolean): boolean {
  const [, forceRender] = useReducer((n: number) => n + 1, 0);

  if (!complete) {
    revealSeenIncomplete.add(id);
    revealCompletedAt.delete(id);
    revealHapticFired.delete(id);
  } else if (revealSeenIncomplete.has(id) && !revealCompletedAt.has(id)) {
    revealCompletedAt.set(id, Date.now());
  }

  const completedAt = revealCompletedAt.get(id);
  const revealed =
    complete &&
    (completedAt === undefined || Date.now() - completedAt >= REVEAL_DELAY_MS);

  useEffect(() => {
    if (!complete || revealed) return;
    const at = revealCompletedAt.get(id) ?? Date.now();
    const remaining = Math.max(0, REVEAL_DELAY_MS - (Date.now() - at)) + 30;
    const timer = window.setTimeout(forceRender, remaining);
    return () => window.clearTimeout(timer);
  }, [id, complete, revealed]);

  useEffect(() => {
    if (!revealed) return;
    if (!revealCompletedAt.has(id) || revealHapticFired.has(id)) return;
    revealHapticFired.add(id);
    hapticSuccess();
    playObjectiveDone();
  }, [id, revealed]);

  return revealed;
}

export function objectiveCardTone(complete: boolean) {
  return complete
    ? 'border-lime-500/40 bg-lime-100/80 dark:border-lime-500/25 dark:bg-lime-500/15'
    : 'border-border/50 bg-card';
}

export function ObjectiveProgressBar({
  progress,
  target,
  targetLabel,
  complete,
  className,
  haptics = true,
  heightClassName = 'h-5',
}: {
  progress: number;
  target: number;
  targetLabel?: string;
  complete?: boolean;
  className?: string;
  haptics?: boolean;
  heightClassName?: string;
}) {
  const safeTarget = Math.max(1, target);
  const pct = Math.min(100, (Math.max(0, progress) / safeTarget) * 100);
  const done = complete ?? progress >= safeTarget;
  const prevProgress = useRef(progress);
  useEffect(() => {
    const prev = prevProgress.current;
    prevProgress.current = progress;
    if (haptics && progress > prev) hapticTick();
  }, [haptics, progress]);
  const countLabel = (
    <>
      {Math.min(progress, safeTarget)}
      {' / '}
      {targetLabel ?? target}
    </>
  );
  const overlayClass =
    'absolute inset-0 flex items-center justify-center text-[10px] font-black tabular-nums';
  return (
    <div
      className={`relative ${heightClassName} overflow-hidden rounded-full bg-muted ${className ?? ''}`}
    >
      {/* Width-driven at 500ms — the original, and the one that actually
          reads as a bar filling rather than snapping. A transform version
          animated on the compositor but the shine had to ride the fill's
          right edge to stay visible, which washed out the pill at low
          progress. Anything that waits on this fill (see the home strip's
          hand-over hold) has to outlast the 500ms. */}
      <div className="absolute inset-[3px]">
        <div
          className={`relative h-full min-w-8 overflow-hidden rounded-full transition-all duration-500 ${done ? 'bg-lime-600' : 'bg-amber-400'}`}
          style={{ width: pct > 0 ? `${pct}%` : '2rem' }}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-white/30 animate-[bar-shine-idle_2.8s_ease-in-out_infinite] motion-reduce:hidden"
          />
        </div>
      </div>
      {done && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/40 animate-[bar-shine_0.7s_ease-out_0.35s_both] motion-reduce:hidden"
        />
      )}
      <span className={`${overlayClass} text-foreground/70`}>
        {countLabel}
      </span>
      {/* Same label clipped to the filled width, in a dark tone that reads
          on the lime/amber bar regardless of theme. */}
      <span
        aria-hidden
        className={`${overlayClass} transition-[clip-path] duration-500 ${done ? 'text-lime-950' : 'text-amber-950'}`}
        style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
      >
        {countLabel}
      </span>
    </div>
  );
}
