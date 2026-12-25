'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MILESTONE_METRICS, type MilestoneMetric, type MilestoneRowView } from '@/lib/quests/milestones';
import { useUIStore } from '@/lib/uiStore';
import {
  QUEST_CARD_CLASS,
  QUEST_CLAIM_STYLE,
  QUEST_CLAIM_MOTION,
  QuestSectionHeader,
  RewardTile,
  rewardLabel,
  type QuestRewardCatalogItem,
} from '@/components/ui/QuestCards';
import { AchievementBadge, badgeGrade } from './AchievementBadge';
import { QuestDialog } from './QuestDialog';
import { openPrizePeek, peekEntries } from '@/components/ui/win/prizePeek';
import { ACHIEVEMENT_GRID, BADGE_SIZE } from './QuestLayout';

export const GUIDES: Record<MilestoneMetric, string> = {
  tasks_done: 'complete-task',
  outfits_owned: 'buy-skin',
  trades_made: 'trade-skins',
  focus_minutes: 'focus',
};

type Props = {
  rows: MilestoneRowView[];
  rewardCatalog: Record<string, QuestRewardCatalogItem>;
  isPremium: boolean;
  claimingTrackId: string | null;
  onClaim: (trackId: string, source: DOMRect) => Promise<MilestoneRowView | undefined>;
};

export function levelGoal(row: Pick<MilestoneRowView, 'targets' | 'repeatEvery' | 'metric'>, level: number) {
  const { targets, repeatEvery, metric } = row;
  const target = targets[level - 1] ??
    targets[targets.length - 1] + (level - targets.length) * repeatEvery;
  return MILESTONE_METRICS[metric].label(target);
}

function BadgeProgress({ row }: { row: MilestoneRowView }) {
  const { progress, target, metric } = row;
  const unit = MILESTONE_METRICS[metric].unit;
  const ratio = Math.min(1, progress / Math.max(1, target));
  return (
    <span className="flex w-full flex-col gap-1.5">
      <span className="text-xs font-bold tabular-nums text-muted-foreground">
        {progress} / {target} {target === 1 ? unit.replace(/s$/, '') : unit}
      </span>
      <span className="h-2 overflow-hidden rounded-full bg-foreground/10">
        <span
          className="block h-full rounded-full bg-primary motion-safe:transition-transform duration-300"
          style={{ transformOrigin: 'left', transform: `scaleX(${ratio})` }}
        />
      </span>
    </span>
  );
}

const PAGE_SIZE = 5;

function BadgeCollection({ row, rewardCatalog, isPremium, claimingTrackId, onClaim, onClose }: Omit<Props, 'rows'> & {
  row: MilestoneRowView;
  onClose: () => void;
}) {
  const startGuide = useUIStore((state) => state.startHintGuide);
  const [selected, setSelected] = useState(row.level);
  const available = Math.max(row.level, row.claimedLevel);
  const level = Math.min(selected, available);
  const earned = level <= row.claimedLevel;
  const grade = badgeGrade(level);
  const start = Math.floor((level - 1) / PAGE_SIZE) * PAGE_SIZE + 1;
  const end = Math.min(available, start + PAGE_SIZE - 1);
  const claimLabel = row.readyLevels > 1 ? `Collect ${row.readyLevels} badges` : 'Collect badge';
  const act = (source: DOMRect) => {
    onClose();
    if (row.claimable) void onClaim(row.trackId, source);
    else startGuide(GUIDES[row.metric]);
  };
  const peek = (pick: MilestoneRowView['rewards'][number], from: Element | null) => openPrizePeek({
    from,
    pick,
    entries: peekEntries(row.rewards, rewardCatalog, (_, word) => row.claimable
      ? { status: 'ready', how: 'You did it. Time to collect!', action: { label: claimLabel, run: () => act((from ?? document.body).getBoundingClientRect()) } }
      : { status: 'win', how: `${row.label} to win ${word}`, progress: { have: row.progress, total: row.target } }),
  });
  return (
    <div className="text-center">
      <div
        className="px-5 pb-4 pt-9"
        style={{ background: `radial-gradient(ellipse at 50% 10%, ${grade.face}55, transparent 75%)` }}
      >
        <AchievementBadge metric={row.metric} level={level} className="mx-auto size-32" />
        <h2 className="mt-2 text-xl font-black leading-tight">{row.name}</h2>
        <p className="mt-1 text-sm font-bold text-muted-foreground">
          {grade.name} · Level {level} · {earned ? 'Collected' : row.claimable ? 'Ready' : 'Locked'}
        </p>
        <p className="mt-3 text-[15px] font-black">{levelGoal(row, level)}</p>
        {!earned && !row.claimable && <div className="mx-auto mt-1 max-w-60"><BadgeProgress row={row} /></div>}
      </div>
      <div className="border-t border-border/60 px-4 pb-5 pt-3">
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Previous badge levels" disabled={start === 1}
            className="grid size-11 place-items-center rounded-full text-primary disabled:invisible"
            onClick={() => setSelected(start - 1)}><ChevronLeft /></button>
          <span className="text-sm font-black">{row.claimedLevel} {row.claimedLevel === 1 ? 'badge' : 'badges'} collected</span>
          <button type="button" aria-label="Next badge levels" disabled={end === available}
            className="grid size-11 place-items-center rounded-full text-primary disabled:invisible"
            onClick={() => setSelected(end + 1)}><ChevronRight /></button>
        </div>
        <div className="mb-4 flex justify-center gap-1.5">
          {Array.from({ length: end - start + 1 }, (_, i) => {
            const n = start + i;
            const collected = n <= row.claimedLevel;
            return (
              <button key={n} type="button" aria-pressed={n === level}
                aria-label={`Level ${n}, ${badgeGrade(n).name}, ${collected ? 'collected' : row.claimable ? 'ready' : 'locked'}`}
                className={cn('min-w-0 max-w-16 flex-1 rounded-xl p-1', n === level && 'bg-primary/10 ring-2 ring-primary')}
                onClick={() => setSelected(n)}>
                <AchievementBadge metric={row.metric} level={n} fit className="aspect-square w-full" />
              </button>
            );
          })}
        </div>
        {level !== available ? (
          <button type="button" className="min-h-11 text-sm font-black text-primary" onClick={() => setSelected(available)}>
            Back to level {available}
          </button>
        ) : !row.complete && (
          <>
            {row.rewards.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                {row.rewards.map((reward, i) => (
                  <button key={i} type="button" onClick={(event) => peek(reward, event.currentTarget.firstElementChild)}
                    className="flex min-h-11 items-center gap-2 rounded-xl text-[13px] font-bold transition-transform active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-primary">
                    <RewardTile reward={reward} rewardCatalog={rewardCatalog} isPremium={isPremium} compact still hideBadge className="size-10" />
                    {rewardLabel(reward, rewardCatalog, isPremium)}
                  </button>
                ))}
              </div>
            )}
            <button type="button" disabled={row.claimable && claimingTrackId !== null}
              className={cn('min-h-12 w-full rounded-2xl px-4 text-[15px] font-black active:translate-y-0.5 disabled:opacity-60',
                row.claimable ? QUEST_CLAIM_STYLE : 'bg-[#447d3f] text-white shadow-[0_3px_0_#2c511a]',
                row.claimable && claimingTrackId === null && QUEST_CLAIM_MOTION)}
              onClick={(event) => act(event.currentTarget.getBoundingClientRect())}>
              {row.claimable ? claimLabel : 'Show me how'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function MilestonesCard({ rows, ...props }: Props) {
  useEffect(() => {
    if (window.location.hash !== '#achievements') return;
    const frame = requestAnimationFrame(() => {
      document.getElementById('achievements')?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const [active, setActive] = useState<string | null>(null);
  const [collected, setCollected] = useState<MilestoneRowView>();
  useEffect(() => {
    if (!collected) return;
    const timer = window.setTimeout(() => setCollected(undefined), 4500);
    return () => window.clearTimeout(timer);
  }, [collected]);
  const collect = async (trackId: string, source: DOMRect) => {
    const next = await props.onClaim(trackId, source);
    if (next) setCollected(next);
    return next;
  };
  if (!rows.length) return null;
  const selected = rows.find((row) => row.trackId === active);
  const count = rows.reduce((sum, row) => sum + row.claimedLevel, 0);
  return (
    <section id="achievements" aria-label="Achievements" className="scroll-mt-20 [container-type:inline-size]">
      <QuestSectionHeader title="Achievements" right={
        <span className="inline-flex items-center gap-1.5 text-xs font-black text-muted-foreground">
          <Sparkles size={15} className="text-amber-600 dark:text-amber-300" />
          {count} {count === 1 ? 'badge' : 'badges'}
        </span>
      } />
      <div role="status" className="sr-only">
        {collected && `${collected.name} level ${collected.claimedLevel} badge collected`}
      </div>
      <div className={ACHIEVEMENT_GRID}>
        {rows.map((row) => {
          const level = row.claimable ? row.level : row.claimedLevel;
          const grade = badgeGrade(level || 1);
          const busy = props.claimingTrackId === row.trackId;
          const justEarned = collected?.trackId === row.trackId;
          return (
            <div key={row.trackId}
              data-reward-waiting={row.claimable ? 1 : undefined}
              className={cn(QUEST_CARD_CLASS, 'flex flex-col text-center', row.claimable && 'ring-2 ring-amber-400')}
              style={{ backgroundImage: `radial-gradient(ellipse at 50% 0%, ${grade.face}${level ? '42' : '14'}, transparent 70%)` }}>
              <button type="button" aria-haspopup="dialog" onClick={() => setActive(row.trackId)}
                className="flex flex-1 flex-col items-center px-3 pb-3.5 pt-6 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
                <span className={cn('relative', justEarned && 'motion-safe:animate-in motion-safe:zoom-in-75 duration-300')}>
                  <AchievementBadge metric={row.metric} level={level || 1}
                    className={cn(BADGE_SIZE, !level && 'opacity-60 grayscale')} />
                  {!level && <Lock className="absolute bottom-0 left-1/2 size-6 -translate-x-1/2 rounded-full bg-muted p-1 text-muted-foreground" />}
                </span>
                <span className="mt-1 text-[15px] font-black leading-tight">{row.name}</span>
                <span className="mb-2.5 mt-0.5 text-xs font-extrabold text-muted-foreground">
                  {justEarned ? <span className="text-primary">Badge collected!</span>
                    : level ? `${grade.name} · Lv. ${level}` : 'First badge'}
                </span>
                <span className="mt-auto w-full">
                  {row.complete ? (
                    <span className="inline-flex items-center gap-1 text-xs font-black text-primary"><Check size={16} /> Complete</span>
                  ) : row.claimable ? (
                    <span className="text-xs font-bold text-foreground/80">{row.label}</span>
                  ) : <BadgeProgress row={row} />}
                </span>
              </button>
              {row.claimable && (
                <button type="button" disabled={props.claimingTrackId !== null}
                  className={cn('mx-2 mb-3 min-h-11 rounded-xl px-2 text-sm font-black active:translate-y-0.5 disabled:opacity-60',
                    QUEST_CLAIM_STYLE, props.claimingTrackId === null && QUEST_CLAIM_MOTION)}
                  onClick={(event) => void collect(row.trackId, event.currentTarget.getBoundingClientRect())}>
                  {busy ? 'Collecting…' : row.readyLevels > 1 ? `Collect ${row.readyLevels}` : 'Collect badge'}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <QuestDialog open={!!selected} title={selected?.name ?? 'Achievement'} onClose={() => setActive(null)}>
        {selected && <BadgeCollection key={selected.trackId} row={selected} {...props} onClaim={collect} onClose={() => setActive(null)} />}
      </QuestDialog>
    </section>
  );
}
