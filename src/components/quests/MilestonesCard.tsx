'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { QuestReward } from '@/lib/quests/types';
import type { MilestoneMetric, MilestoneRowView } from '@/lib/quests/milestones';
import { useUIStore } from '@/lib/uiStore';
import { QuestRewardTileBadge } from '@/lib/questClaims';
import { QuestTrack } from '@/components/ui/QuestTrack';
import {
  QUEST_CARD_CLASS,
  QuestGoButton,
  QuestSectionHeader,
  RewardDetailsPopup,
  sortStreakPrizes,
  type QuestRewardCatalogItem,
} from '@/components/ui/QuestCards';

const MILESTONE_PREVIEW = 3;

const MILESTONE_GUIDES: Record<MilestoneMetric, string> = {
  tasks_done: 'complete-task',
  outfits_owned: 'buy-skin',
  trades_made: 'trade-skins',
  focus_minutes: 'focus',
};

function MilestoneRow({
  row,
  claiming,
  isPremium,
  rewardCatalog,
  onClaim,
  onOpenRewards,
}: {
  row: MilestoneRowView;
  claiming: boolean;
  isPremium: boolean;
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  onClaim: () => void;
  onOpenRewards: (rewards: QuestReward[]) => void;
}) {
  const startHintGuide = useUIStore((state) => state.startHintGuide);
  const rewards = row.rewards.length
    ? sortStreakPrizes(row.rewards, rewardCatalog)
    : [];
  const guide = MILESTONE_GUIDES[row.metric];
  const goAction = !row.complete && !row.claimable && guide ? () => startHintGuide(guide) : null;
  const Body = goAction ? 'button' : 'div';
  return (
    <div
      className={cn(
        'flex items-center gap-3 pl-3 pr-3',
        row.complete ? 'py-2.5' : 'py-3',
        row.claimable &&
          'bg-[var(--season-tint,#fffbeb)] dark:bg-[var(--season-soft,rgba(245,158,11,0.1))]',
      )}
    >
      {row.complete ? (
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
          <Trophy className="h-5 w-5" strokeWidth={2.5} />
        </span>
      ) : (
        <button
          type="button"
          onClick={() => rewards.length > 0 && onOpenRewards(rewards)}
          aria-label="See rewards"
          className="min-h-11 min-w-11 shrink-0 rounded-xl"
        >
          <QuestRewardTileBadge
            rewards={rewards}
            catalog={rewardCatalog as never}
            isPremium={isPremium}
          />
        </button>
      )}
      <Body
        {...(goAction ? { type: 'button' as const, onClick: goAction } : {})}
        className={cn(
          'flex min-w-0 flex-1 flex-col gap-2 text-left',
          goAction && 'touch-manipulation focus-visible:outline-none',
        )}
      >
        <span
          className={cn(
            'line-clamp-2 text-[15px] font-bold leading-tight',
            row.complete ? 'text-muted-foreground' : 'text-foreground',
          )}
        >
          {row.label}
        </span>
        {!row.complete && (
          <QuestTrack
            progress={row.progress}
            target={row.target}
            size="lg"
            action={
              row.claimable
                ? {
                    label: claiming
                      ? 'Claiming…'
                      : row.readyLevels > 1
                        ? `Claim all ${row.readyLevels}`
                        : 'Claim',
                    disabled: claiming,
                    onPress: onClaim,
                  }
                : null
            }
          />
        )}
      </Body>
      {goAction ? <QuestGoButton onPress={goAction} /> : null}
    </div>
  );
}

export function MilestonesCard({
  rows,
  rewardCatalog,
  isPremium,
  claimingTrackId,
  onClaim,
}: {
  rows: MilestoneRowView[];
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  claimingTrackId: string | null;
  onClaim: (trackId: string) => void;
}) {
  const [rewardPopup, setRewardPopup] = useState<{
    title: string;
    rewards: QuestReward[];
  } | null>(null);
  const [showAll, setShowAll] = useState(false);
  if (rows.length === 0) return null;

  const ready = rows.filter((row) => row.claimable).length;
  const closeness = (row: MilestoneRowView) =>
    row.complete ? -1 : row.target > 0 ? row.progress / row.target : 0;
  const ordered = rows
    .map((row, index) => ({ row, index }))
    .sort(
      (a, b) =>
        Number(b.row.claimable) - Number(a.row.claimable) ||
        closeness(b.row) - closeness(a.row) ||
        a.index - b.index,
    )
    .map((entry) => entry.row);
  const visibleCount = Math.max(MILESTONE_PREVIEW, ready);
  const shown = showAll ? ordered : ordered.slice(0, visibleCount);
  const hidden = ordered.length - shown.length;

  return (
    <div>
      <QuestSectionHeader
        title="Milestones"
        count={ready > 0 ? `${ready} ready` : undefined}
      />
      <div className={cn(QUEST_CARD_CLASS, 'divide-y divide-border/60')}>
        {shown.map((row) => (
          <MilestoneRow
            key={row.trackId}
            row={row}
            claiming={claimingTrackId === row.trackId}
            isPremium={isPremium}
            rewardCatalog={rewardCatalog}
            onClaim={() => onClaim(row.trackId)}
            onOpenRewards={(rewards) =>
              setRewardPopup({ title: row.label, rewards })
            }
          />
        ))}
        {hidden > 0 || showAll ? (
          <button
            type="button"
            onClick={() => setShowAll((open) => !open)}
            aria-expanded={showAll}
            className="flex h-12 w-full touch-manipulation items-center justify-center gap-1 text-[14px] font-black text-primary transition-colors hover:bg-primary/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40"
          >
            {showAll ? 'Show less' : `See all ${ordered.length}`}
            <ChevronDown
              className={cn('h-4 w-4 transition-transform duration-200', showAll && 'rotate-180')}
              strokeWidth={3}
            />
          </button>
        ) : null}
      </div>
      <RewardDetailsPopup
        open={!!rewardPopup}
        eyebrow="Milestone"
        title={rewardPopup?.title ?? ''}
        rewards={rewardPopup?.rewards ?? []}
        rewardCatalog={rewardCatalog}
        isPremium={isPremium}
        onClose={() => setRewardPopup(null)}
      />
    </div>
  );
}
