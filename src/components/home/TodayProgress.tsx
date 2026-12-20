'use client';

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import type { FrogPromptBlock } from '@/components/quests/FrogPromptSheet';
import { motion, useReducedMotion } from 'framer-motion';
import { useLeapView } from '@/components/leap/useLeapView';
import { leagueArt, leapChestState, leapTarget, nextLeagueName } from '@/components/leap/leapCopy';
import { showLeapProgress } from '@/components/leap/syncLeapHop';
import { BaseSheet } from '@/components/ui/BaseSheet';
import {
  enqueueQuestRewardReveal,
  useQuestRevealActive,
  type QuestRewardSummary,
  type RevealCatalog,
} from '@/components/ui/questRewardReveal';
import { mutateInventoryCaches } from '@/hooks/useInventory';
import { holdAutoPopups, QUEST_CLAIM_HOLD, releaseAutoPopups } from '@/lib/popupGate';
import { revealSweepClaim } from '@/components/ui/RewardRoll';
import {
  OPEN_SEASON_KEY,
  QuestRewardTileBadge,
  removeAnsweredQuestion,
  removeClaimedReward,
  syncQuestProgress,
  type Claimable,
  type Trackable,
} from '@/lib/questClaims';
import { countClaimableRewards, questClaimRequest } from '@/lib/quests/claimables';
import { seasonGoal } from '@/lib/quests/seasonGoal';
import { seasonThumbnail, type Prize } from '@/lib/plus/rewards';
import { PrizeArt } from '@/components/ui/plus/PrizeArt';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';

const SeasonTierPreview = lazy(() => import('./SeasonTierPreview'));
const FrogPromptSheet = lazy(() => import('@/components/quests/FrogPromptSheet')
  .then(({ FrogPromptSheet }) => ({ default: FrogPromptSheet })));

type QuestSummary = {
  frogName?: string | null;
  isPremium?: boolean;
  activeSeason?: QuestSeasonView | null;
  graceSeason?: QuestSeasonView | null;
  claimables?: Claimable[];
  trackables?: Trackable[];
  claimablesRewardCatalog?: RevealCatalog;
};

function ProgressButton({ icon, label, value, ready, cleared, compact, onClick, prize, showArrow }: {
  icon: string;
  prize?: Prize;
  showArrow?: boolean;
  label: string;
  value: string;
  ready: boolean;
  cleared: boolean;
  compact: boolean;
  onClick: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <button type="button" onClick={onClick} className={cn(
      'flex min-h-[52px] min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left active:scale-[0.98] motion-safe:transition-transform',
      compact && 'gap-1.5 px-2 narrow:gap-1 narrow:px-1',
      cleared
        ? 'hover:bg-muted active:bg-muted'
        : ['rounded-2xl', ready ? 'bg-primary/10 text-primary' : 'bg-card text-foreground ring-1 ring-border/60'],
    )}>
      {prize ? (
        <PrizeArt prize={prize} className={cn('size-8', compact && 'size-7 narrow:size-6')} />
      ) : (
        <motion.img
          key={value}
          initial={reduce || cleared ? false : { scale: 0.92, rotate: -8 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', duration: 0.5, bounce: 0.2 }}
          src={icon} alt=""
          className={cn('size-8 shrink-0 object-contain', compact && 'size-7 narrow:size-6')}
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center text-[11px] font-bold leading-4 text-muted-foreground">
          {label}
          {showArrow && compact && <ChevronRight aria-hidden size={13} strokeWidth={3} className="shrink-0 text-foreground" />}
        </span>
        <span aria-live="polite" className={cn(
          'block truncate text-[13px] font-extrabold leading-[18px] tabular-nums',
          compact && 'narrow:text-xs',
          ready && 'text-primary',
        )}>{value}</span>
      </span>
      {!(compact && showArrow) && <ChevronRight aria-hidden className={cn('size-4 shrink-0 text-muted-foreground', compact ? 'hidden md:block' : !showArrow && 'narrow:hidden')} />}
    </button>
  );
}

function SheetHeading({ title, detail, art }: { title: string; detail: string; art: string }) {
  return (
    <header className="mb-5 flex items-center gap-3 pr-8">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={art} alt="" className="size-[52px] shrink-0 rounded-2xl object-cover" />
      <div className="min-w-0">
        <h2 className="break-words text-[22px] font-black leading-tight tracking-tight">{title}</h2>
        <p className="mt-0.5 text-[13px] font-semibold text-muted-foreground">{detail}</p>
      </div>
    </header>
  );
}

function SeasonProgress({ season }: { season: QuestSeasonView }) {
  const goal = seasonGoal(season);
  const images = season.images;
  const art = images?.mobile || images?.tablet || images?.web || images?.webLarge;
  const finished = goal.complete || season.ended;
  const heading = goal.complete ? 'All tiers reached' : season.ended ? 'Season ended'
    : goal.doneToday ? 'Today’s goal complete' : goal.action;
  return (
    <>
      <SheetHeading
        title={season.name}
        detail={`Season pass · Tier ${season.tier} of ${season.tierCount}`}
        art={art || '/gift1.webp'}
      />
      <div className="mb-5">
        <div className="flex items-center justify-between gap-2 text-[15px] font-extrabold">
          <div className="flex items-center gap-2">
            {(goal.complete || goal.doneToday) && (
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                <Check size={13} strokeWidth={4} aria-hidden />
              </span>
            )}
            {heading}
          </div>
          {!finished && <span className="shrink-0 tabular-nums text-primary">{goal.done}/{goal.total}</span>}
        </div>
        {!finished && (
          <>
            <div
              role="progressbar"
              aria-label="Tasks completed today"
              aria-valuenow={goal.done}
              aria-valuemin={0}
              aria-valuemax={goal.total}
              className="mt-2.5 flex h-2 gap-1"
            >
              {Array.from({ length: goal.total <= 8 ? goal.total : 1 }, (_, index) => (
                <span key={index} className="flex-1 overflow-hidden rounded-full bg-foreground/10">
                  <span
                    className="block h-full origin-left rounded-full bg-primary motion-safe:transition-transform"
                    style={{ transform: `scaleX(${goal.total <= 8 ? Number(index < goal.done) : goal.done / goal.total})` }}
                  />
                </span>
              ))}
            </div>
            {(goal.doneToday || season.stepsPerTier > 1) && (
              <p className="mt-2 text-[13px] font-semibold text-muted-foreground">
                {goal.doneToday ? `${goal.action} for ${goal.target.toLowerCase()}` : goal.target}
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}

export function TodayProgress({ quests, cleared = false }: { quests?: QuestSummary; cleared?: boolean }) {
  const { data: leap } = useLeapView();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState<{ questId: string; block: FrogPromptBlock } | null>(null);
  const [panel, setPanel] = useState<'quests' | 'season'>('quests');
  const showPanel = (next: 'quests' | 'season') => {
    setPanel(next);
    setError('');
    setConfirmation('');
    setOpen(true);
  };
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const claimingRef = useRef(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const revealActive = useQuestRevealActive();
  useEffect(() => {
    if (!open || revealActive || question) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !useUIStore.getState().isPremiumModalOpen) setOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open, revealActive, question]);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const seasonPanel = panel === 'season';
  const season = quests?.activeSeason ?? quests?.graceSeason;
  const rewards = quests?.claimables ?? [];
  const questRewards = rewards.filter((item) => item.kind !== 'season');
  const seasonRewards = rewards.filter((item) => item.kind === 'season');
  const pending = seasonPanel ? seasonRewards : questRewards;
  const questReady = countClaimableRewards(questRewards);
  const seasonReady = countClaimableRewards(seasonRewards);
  const tracks = [...(quests?.trackables ?? [])]
    .sort((a, b) => b.progress / b.target - a.progress / a.target);
  const target = leap?.enabled ? leapTarget(leap) : 0;
  const chest = leap?.enabled ? leapChestState(leap) : null;
  const gift = chest === 'ready' || chest === 'plusReady';
  const showLeap = leap?.enabled && (target > 0 || leap.join || gift || leap.week.hops > 0);
  const showQuests = questReady > 0 || tracks.length > 0 || (open && !seasonPanel);
  const showSeason = !!season || seasonReady > 0 || (open && seasonPanel);
  const hasAction = pending.length > 0 || tracks.some((task) => task.prompt && task.questId);
  const questStatus = [
    questReady ? `${questReady} ${questReady === 1 ? 'reward' : 'rewards'} ready` : '',
    tracks.length ? `${tracks.length} ${tracks.length === 1 ? 'quest' : 'quests'} left` : '',
  ].filter(Boolean).join(' · ');
  const compact = !!showLeap && showQuests && showSeason;
  const leapValue = () => {
    if (!leap?.enabled) return '';
    const ready = compact ? 'Ready' : 'Gift ready';
    if (leap.join) return leap.join.giftIds.length ? ready : 'Join';
    if (gift) return nextLeagueName(leap) && !compact ? 'Promotion!' : ready;
    if (!target) return `${leap.week.hops} done`;
    return `${leap.week.hops}/${target}${compact ? '' : ' habits'}`;
  };

  async function claim(item: Claimable) {
    if (claimingRef.current || revealActive) return;
    claimingRef.current = true;
    setClaimingId(item.id);
    setError('');
    setConfirmation('');
    holdAutoPopups(QUEST_CLAIM_HOLD);
    try {
      const { path, params } = questClaimRequest(item);
      const res = await fetch(`/api/quests/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...params, timezone }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Could not claim this reward.');
      await removeClaimedReward(item.id);
      const shields = payload.rewardSummary?.shieldsGranted ?? 0;
      setConfirmation(shields > 0
        ? `You earned ${shields} Lily Pad${shields === 1 ? '' : 's'}!`
        : 'Reward claimed!');
      const options = {
        catalog: quests?.claimablesRewardCatalog ?? {},
        isPremium: !!quests?.isPremium,
        showFlyGainPill: false,
      };
      if (item.kind === 'sweep') {
        revealSweepClaim(payload.rewardSummary, { ...options, moment: 'clean_sweep' });
      } else {
        enqueueQuestRewardReveal(payload.rewardSummary, options);
      }
      mutateInventoryCaches();
      await syncQuestProgress();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim this reward.');
    } finally {
      releaseAutoPopups(QUEST_CLAIM_HOLD);
      claimingRef.current = false;
      setClaimingId(null);
    }
  }

  if (!showLeap && !showQuests && !showSeason) return null;
  return (
    <>
      <div className={cn('flex w-full items-stretch', cleared ? 'divide-x divide-border/70 px-1.5 py-3' : 'mt-4 gap-2')}>
        {showLeap && (
          <ProgressButton
            icon={leagueArt(leap.league)}
            label={compact ? 'Leap' : 'Weekly Leap'}
            compact={compact}
            cleared={cleared}
            ready={!!leap.join || gift}
            value={leapValue()}
            onClick={showLeapProgress}
          />
        )}
        {showQuests && (
          <ProgressButton
            icon="/icons/Quests.svg"
            label="Quests"
            ready={questReady > 0}
            cleared={cleared}
            compact={compact}
            value={questReady ? `${questReady} ready` : tracks.length ? `${tracks.length} left` : 'All done'}
            onClick={() => showPanel('quests')}
          />
        )}
        {showSeason && (
          <ProgressButton
            icon="/gift1.webp"
            label="Season"
            showArrow
            prize={seasonThumbnail(season, quests?.claimablesRewardCatalog ?? {})}
            ready={seasonReady > 0}
            cleared={cleared}
            compact={compact}
            value={seasonReady ? `${seasonReady} ready` : season ? `Tier ${season.tier}` : 'All done'}
            onClick={() => showPanel('season')}
          />
        )}
      </div>
      <BaseSheet open={open} onOpenChange={setOpen} className="max-h-[90dvh] sm:max-w-md">
        {({ bindScroll }) => (
          <div ref={bindScroll} className="overflow-y-auto overscroll-contain px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-2 sm:pt-7 narrow:px-4">
            {seasonPanel && season ? <SeasonProgress season={season} /> : (
              <SheetHeading
                art={seasonPanel ? '/gift1.webp' : '/icons/Quests.svg'}
                title={seasonPanel ? 'Season pass' : questReady ? 'Quests & rewards' : 'Today’s quests'}
                detail={seasonPanel ? 'Season ended' : questStatus || 'All done for today'}
              />
            )}
            {confirmation && <p role="status" className="mb-3 text-center font-bold text-primary">{confirmation}</p>}
            {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
            {pending.map((item) => {
              const { label } = questClaimRequest(item);
              const action = item.kind === 'season' && item.tierCount > 1
                ? `Claim all ${item.tierCount}`
                : 'Claim';
              return (
                <div key={item.id} className="mb-3 flex items-center gap-3 rounded-2xl bg-primary/[0.08] p-3">
                  {item.kind === 'sweep' || !item.reward ? (
                    // A sweep shows a prize pool, not a guaranteed set of rewards.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src="/gift1.webp" alt="" className="h-11 w-11 shrink-0" />
                  ) : (
                    <QuestRewardTileBadge
                      reward={item.reward}
                      rewards={item.rewards}
                      catalog={quests?.claimablesRewardCatalog ?? {}}
                      isPremium={!!quests?.isPremium}
                      small
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    {item.kind === 'milestone' && <p className="text-xs font-bold text-primary">Milestone</p>}
                    <p className="mb-2 break-words text-[15px] font-bold leading-tight">{label}</p>
                    <button
                      type="button"
                      aria-label={`${action} · ${label}`}
                      disabled={claimingId !== null || revealActive}
                      onClick={() => void claim(item)}
                      className="min-h-11 w-full rounded-xl bg-amber-500 px-3 text-sm font-extrabold text-amber-950 shadow-[0_3px_0_#b45309] active:translate-y-0.5 active:shadow-none disabled:opacity-60"
                    >
                      {claimingId === item.id ? 'Claiming…' : action}
                    </button>
                  </div>
                </div>
              );
            })}
            {seasonPanel && season && (
              <Suspense fallback={<div className="mb-4 h-44 rounded-2xl bg-muted" />}>
                <SeasonTierPreview
                  key={season.id}
                  season={season}
                  catalog={quests?.claimablesRewardCatalog ?? {}}
                  disabled={claimingId !== null || revealActive}
                />
              </Suspense>
            )}
            {!seasonPanel && (
              <div className="divide-y divide-border/70">
                {tracks.map((task) => {
                  const prompt = task.prompt;
                  const questId = task.questId;
                  return (
                    <div key={task.id} className="flex flex-wrap items-center gap-3 py-4 first:pt-0 last:pb-1">
                      <QuestRewardTileBadge
                        reward={task.reward}
                        rewards={task.rewards}
                        catalog={quests?.claimablesRewardCatalog ?? {}}
                        isPremium={!!quests?.isPremium}
                        small
                      />
                      {prompt && questId ? (
                        <>
                          <p className="min-w-0 flex-[1_1_9rem] break-words text-[15px] font-bold leading-snug">
                            {prompt.promptQuestion}
                          </p>
                          <button
                            type="button"
                            disabled={!!question || claimingId !== null || revealActive}
                            onClick={() => setQuestion({ questId, block: prompt })}
                            className="min-h-11 rounded-xl bg-primary px-4 text-sm font-extrabold text-primary-foreground hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60 narrow:w-full"
                          >
                            Answer
                          </button>
                        </>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-2 text-sm font-bold">
                            <span className="min-w-0 break-words">{task.objectiveLabel}</span>
                            <span className="shrink-0 tabular-nums text-primary">{task.progress}/{task.target}</span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10">
                            <div className="h-full origin-left rounded-full bg-primary motion-safe:transition-transform"
                              style={{ transform: `scaleX(${Math.min(1, task.progress / Math.max(task.target, 1))})` }} />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <Link
              href="/quests"
              onClick={() => {
                try {
                  if (seasonPanel && season) {
                    sessionStorage.setItem(OPEN_SEASON_KEY, quests?.activeSeason ? 'active' : 'grace');
                  } else {
                    sessionStorage.removeItem(OPEN_SEASON_KEY);
                  }
                } catch {}
                setOpen(false);
              }}
              className={cn(
                'mt-4 flex min-h-12 items-center justify-center gap-1.5 rounded-2xl text-[15px] font-extrabold',
                seasonPanel || hasAction
                  ? 'text-primary hover:bg-primary/5 active:bg-primary/10'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90',
              )}
            >
              {seasonPanel && season ? 'View season pass' : 'See all quests'}
              <ArrowRight size={17} strokeWidth={2.75} aria-hidden />
            </Link>
          </div>
        )}
      </BaseSheet>
      {open && !seasonPanel && (
        <Suspense fallback={question && <p role="status" className="sr-only">Opening question…</p>}>
          <FrogPromptSheet
            open={!!question}
            questId={question?.questId ?? null}
            block={question?.block ?? null}
            frogName={quests?.frogName}
            timezone={timezone}
            onClose={() => setQuestion(null)}
            onAnswered={async ({ rewardSummary }) => {
              if (question) await removeAnsweredQuestion(question.questId, question.block.id);
              setConfirmation('Answer saved!');
              if (rewardSummary) {
                enqueueQuestRewardReveal(rewardSummary as QuestRewardSummary, {
                  catalog: quests?.claimablesRewardCatalog ?? {},
                  isPremium: !!quests?.isPremium,
                  showFlyGainPill: false,
                });
                mutateInventoryCaches();
              }
              await syncQuestProgress();
            }}
          />
        </Suspense>
      )}
    </>
  );
}
