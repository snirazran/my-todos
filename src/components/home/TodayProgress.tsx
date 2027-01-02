'use client';

import { type ComponentProps, lazy, Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import type { FrogPromptBlock } from '@/components/quests/FrogPromptSheet';
import { motion, useReducedMotion } from 'framer-motion';
import { useLeapView } from '@/components/leap/useLeapView';
import { leapArtForStreak } from '@/components/leap/LeapRail';
import { leapChestState, leapTarget, promotionName } from '@/components/leap/leapCopy';
import { showLeapProgress } from '@/components/leap/syncLeapHop';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { RewardFly } from '@/components/ui/FlyAmount';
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
import { prizeName } from '@/lib/plusPaywall';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import { openPrizePeek, peekEntries, type PeekCatalog, type PeekEntry } from '@/components/ui/win/prizePeek';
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

function ProgressButton({ icon, iconTransform, label, value, ready, compact, onClick }: {
  icon: string;
  iconTransform: string;
  label: string;
  value: string;
  ready: boolean;
  compact: boolean;
  onClick: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <button type="button" onClick={onClick} data-ready={ready} className={cn(
      'relative flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl px-2 py-2 text-left hover:bg-primary/5 active:scale-[0.98] motion-safe:transition-transform focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
      'before:absolute before:inset-y-3 before:left-0 before:w-px before:bg-foreground/10 first:before:hidden',
      compact && 'px-1 narrow:gap-1.5 narrow:px-0',
    )}>
      <span className="relative grid size-9 shrink-0 place-items-center narrow:size-8">
        <span className="w-full" style={{ transform: iconTransform }}>
          <motion.img
            key={icon}
            initial={reduce ? false : { scale: 0.92, rotate: -5 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', duration: 0.4, bounce: 0.15 }}
            src={icon} alt="" className="h-auto w-full"
          />
        </span>
        {ready && <span aria-hidden className="absolute right-0 top-0 size-2.5 rounded-full bg-amber-400 ring-2 ring-card narrow:size-2" />}
      </span>
      <span className={cn('min-w-0', compact && 'w-14 narrow:w-[52px]')}>
        <span className="block text-sm font-bold leading-5 tracking-tight narrow:text-[13px]">{label}</span>
        <span aria-live="polite" className={cn('block text-xs font-semibold leading-4 tracking-tight tabular-nums',
          ready ? 'font-bold text-primary' : 'text-foreground/65')}>{value}</span>
      </span>
    </button>
  );
}

type PrizeStory = (word: string) => Omit<PeekEntry, 'prize'>;

function QuestPrize({ story, ...props }: ComponentProps<typeof QuestRewardTileBadge> & { story: PrizeStory }) {
  const rewards = (props.rewards?.length ? props.rewards : [props.reward]).filter(Boolean);
  const prize = rewards[0];
  if (!prize) return null;
  const names = rewards.map((reward) => prizeName({ reward, item: props.catalog[reward.itemId ?? reward.backgroundId ?? ''] })).join(' + ');
  return (
    <button
      type="button"
      aria-label={`See ${names}`}
      onClick={(event) => openPrizePeek({
        from: event.currentTarget,
        entries: peekEntries(rewards, props.catalog as PeekCatalog, (_, word) => story(word)),
      })}
      className="shrink-0 rounded-xl motion-safe:transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-primary"
    >
      {rewards.length !== 1 || prize.type !== 'FLIES' ? <QuestRewardTileBadge {...props} /> : (
        <span className="flex w-14 flex-col items-center gap-1 narrow:w-12">
          <RewardFly />
          <span className="text-center text-xs font-bold leading-tight tabular-nums">{names}</span>
        </span>
      )}
    </button>
  );
}

function seasonCover(season: QuestSeasonView | null | undefined) {
  const images = season?.images;
  return images?.mobile || images?.tablet || images?.web || images?.webLarge;
}

function SeasonHeader({ season }: { season: QuestSeasonView }) {
  const cover = seasonCover(season);
  return (
    <div className="relative isolate flex min-h-[clamp(168px,22dvh,192px)] flex-col justify-end overflow-hidden bg-[#17493e] pt-9 text-white short:min-h-[140px] short:pt-5">
      {cover && (
        <picture className="absolute inset-0 -z-20">
          {season.images.tablet && <source media="(min-width: 768px)" srcSet={season.images.tablet} />}
          <img src={cover} alt="" draggable={false} className="size-full object-cover object-center" />
        </picture>
      )}
      <div className="bg-[linear-gradient(transparent,rgba(6,24,22,0.8)_42px,rgba(6,24,22,0.97))] px-5 pb-9 pt-10 narrow:px-4 short:pb-7">
        <h2 className="break-words text-[27px] font-black leading-tight tracking-tight narrow:text-2xl">{season.name}</h2>
        <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
          Season pass <span aria-hidden className="size-1 rounded-full bg-white/80" />
          <span className="font-bold tabular-nums">Tier {season.tier} of {season.tierCount}</span>
        </p>
      </div>
    </div>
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
  const finished = goal.complete || season.ended;
  const heading = goal.complete ? 'All tiers reached' : season.ended ? 'Season ended'
    : goal.doneToday ? 'Today’s goal complete' : 'Today’s goal';
  const nextStep = season.stepsPerTier > 1 ? 'for' : 'to reach';
  return (
    <div className="mb-4 border-b border-border/70 pb-4 short:mb-3 short:pb-3">
      <div className="flex items-center justify-between gap-2 text-[17px] font-extrabold tracking-tight narrow:text-[15px]">
        <div className="flex items-center gap-2">
          {(goal.complete || goal.doneToday) && (
            <span className="grid size-[22px] shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
              <Check size={15} strokeWidth={4} aria-hidden />
            </span>
          )}
          {heading}
        </div>
        {!finished && <span className="shrink-0 text-base font-black tabular-nums text-[#32642b] dark:text-primary">{goal.done}/{goal.total}</span>}
      </div>
      {!finished && (
        <>
          <div
            role="progressbar"
            aria-label="Tasks completed today"
            aria-valuenow={goal.done}
            aria-valuemin={0}
            aria-valuemax={goal.total}
            className="mt-3 flex h-3 gap-1.5"
          >
            {Array.from({ length: goal.total <= 8 ? goal.total : 1 }, (_, index) => (
              <span key={index} className="flex-1 overflow-hidden rounded-full bg-[#e2ecde] dark:bg-white/20">
                <span
                  className="block h-full origin-left rounded-full bg-primary motion-safe:transition-transform"
                  style={{ transform: `scaleX(${goal.total <= 8 ? Number(index < goal.done) : goal.done / goal.total})` }}
                />
              </span>
            ))}
          </div>
          <p className="mt-2 text-sm font-medium leading-5 text-foreground/80">
            {goal.action} {nextStep} {goal.target.toLowerCase()}.
          </p>
        </>
      )}
    </div>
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
  // A single claim belongs on its reward. Keep bulk and other seasons' claims separate.
  const tierClaim = seasonPanel && season
    ? seasonRewards.find((item) => item.seasonId === season.id && item.tierCount === 1)
    : undefined;
  const pending = seasonPanel ? seasonRewards : questRewards;
  const questReady = countClaimableRewards(questRewards);
  const seasonReady = countClaimableRewards(seasonRewards);
  const tracks = [...(quests?.trackables ?? [])]
    .sort((a, b) => b.progress / b.target - a.progress / a.target);
  const target = leap?.enabled ? leapTarget(leap) : 0;
  const chest = leap?.enabled ? leapChestState(leap) : null;
  const gift = chest === 'ready' || chest === 'plusReady';
  const showLeap = leap?.enabled && (target > 0 || leap.join || gift || leap.week.hops > 0);
  const lily = leapArtForStreak(leap?.enabled ? leap.league : 0);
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
    if (gift) return promotionName(leap) && !compact ? 'Promotion!' : ready;
    if (!target || leap.week.leap.reached) return `${leap.week.hops} done`;
    return `${leap.week.hops}/${target}${compact ? '' : ' tasks'}`;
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
      <div className={cn(
        'flex w-full items-stretch px-1 py-1.5',
        cleared && '[&>button[data-ready=true]]:bg-primary/10',
      )}>
        {showLeap && (
          <ProgressButton
            icon={lily.src}
            // Match the visible width and center across all five padded lily frames.
            iconTransform={`scale(${0.88 / (1 - 2 * lily.sideInset)}) translateY(${-100 * lily.inkShift}%)`}
            label={compact ? 'Leap' : 'Weekly Leap'}
            compact={compact}
            ready={!!leap.join || gift}
            value={leapValue()}
            onClick={showLeapProgress}
          />
        )}
        {showQuests && (
          <ProgressButton
            icon="/icons/Quests.svg"
            iconTransform="scale(1.15)"
            label="Quests"
            ready={questReady > 0}
            compact={compact}
            value={questReady ? `${questReady} ready` : tracks.length ? `${tracks.length} left` : 'All done'}
            onClick={() => showPanel('quests')}
          />
        )}
        {showSeason && (
          <ProgressButton
            icon="/icons/SeasonPass.svg"
            iconTransform="scale(0.95)"
            label="Season"
            ready={seasonReady > 0}
            compact={compact}
            value={seasonReady ? `${seasonReady} ready` : season ? `Tier ${season.tier}` : 'All done'}
            onClick={() => showPanel('season')}
          />
        )}
      </div>
      <BaseSheet open={open} onOpenChange={setOpen} hideHandle
        className="max-h-[90dvh] border-0 sm:max-w-md"
        closeButtonClassName={seasonPanel && season ? 'size-11 bg-black/65 text-white ring-1 ring-inset ring-white/35 hover:bg-black/80 hover:text-white' : 'size-11 bg-muted'}>
        {({ bindScroll, dragControls, isDesktop }) => (
          <div ref={bindScroll} role="dialog" aria-modal="true" aria-label={seasonPanel ? 'Season pass' : 'Quests & rewards'}
            className="overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <header onPointerDown={isDesktop ? undefined : (event) => dragControls.start(event)}
              className="relative touch-none select-none">
              {!isDesktop && <span aria-hidden className={cn('absolute left-1/2 top-3 z-10 h-1.5 w-11 -translate-x-1/2 rounded-full', seasonPanel && season ? 'bg-white/80' : 'bg-border')} />}
              {seasonPanel ? (season ? <SeasonHeader season={season} /> : <div className="h-10" />) : (
                <div className="flex items-center gap-3 px-5 pb-5 pr-14 pt-8 narrow:gap-2 narrow:pl-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/icons/Quests.svg" alt="" draggable={false} className="size-12 narrow:size-10" />
                  <div>
                    <h2 className="text-[22px] font-black leading-tight tracking-tight narrow:text-[19px]">{questReady ? 'Quests & rewards' : 'Today’s quests'}</h2>
                    <p className="mt-1 text-[13px] font-semibold text-muted-foreground">{questStatus || 'All done for today'}</p>
                  </div>
                </div>
              )}
            </header>
            <div className={cn('relative px-4 narrow:px-3', seasonPanel && season && '-mt-5 rounded-t-[22px] bg-card px-5 pt-5 short:pt-3')}>
              {seasonPanel && (season ? <SeasonProgress season={season} /> : (
                <SheetHeading art="/packs/pack-simple-holo.webp" title="Season pass" detail="Season ended" />
              ))}
              {confirmation && <p role="status" className="mb-3 text-center font-bold text-primary">{confirmation}</p>}
              {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
              {pending.map((item) => {
                if (item === tierClaim) return null;
                const { label } = questClaimRequest(item);
                const action = item.kind === 'season' && item.tierCount > 1
                  ? `Claim all ${item.tierCount}`
                  : 'Claim';
                return (
                  <div key={item.id} className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl bg-[#eef6e6] px-3 py-3 text-[#204923] dark:bg-primary/15 dark:text-green-100 narrow:gap-2 narrow:px-2">
                    {item.kind === 'sweep' || (!item.reward && !item.rewards?.length) ? (
                      // A sweep shows a prize pool, not a guaranteed set of rewards.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src="/packs/pack-simple-holo.webp" alt="" className="h-11 w-11 shrink-0 object-contain" />
                    ) : (
                      <QuestPrize
                        reward={item.reward}
                        rewards={item.rewards}
                        catalog={quests?.claimablesRewardCatalog ?? {}}
                        isPremium={!!quests?.isPremium}
                        small
                        story={() => ({
                          status: 'ready',
                          how: label,
                          action: claimingId === null && !revealActive ? { label: action, run: () => void claim(item) } : undefined,
                        })}
                      />
                    )}
                    <div className="min-w-0 flex-[1_1_5rem]">
                      {item.kind === 'milestone' && <p className="text-xs font-bold text-primary">Achievement</p>}
                      <p className="break-words text-[15px] font-bold leading-snug">{label}</p>
                    </div>
                    <button type="button" aria-label={`${action} · ${label}`}
                      disabled={claimingId !== null || revealActive}
                      onClick={() => void claim(item)}
                      className={cn(PRIMARY_BUTTON, 'mb-1 h-11 w-auto grow-0 rounded-[14px] px-4 text-sm narrow:px-3')}>
                      {claimingId === item.id ? 'Claiming…' : action}
                    </button>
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
                    claim={tierClaim && {
                      tier: tierClaim.tier,
                      busy: claimingId === tierClaim.id,
                      onClaim: () => void claim(tierClaim),
                    }}
                  />
                </Suspense>
              )}
              {!seasonPanel && (
                <div className="divide-y divide-border/70 px-2.5 narrow:px-2">
                  {tracks.map((task) => {
                    const prompt = task.prompt;
                    const questId = task.questId;
                    return (
                      <div key={task.id} className="flex flex-wrap items-center gap-3 py-4 first:pt-3 last:pb-2 narrow:gap-2">
                        <QuestPrize
                          reward={task.reward}
                          rewards={task.rewards}
                          catalog={quests?.claimablesRewardCatalog ?? {}}
                          isPremium={!!quests?.isPremium}
                          small
                          story={(word) => ({
                            status: 'win',
                            how: `${prompt ? 'Answer today’s question' : task.objectiveLabel} to win ${word}`,
                            progress: prompt ? undefined : { have: task.progress, total: task.target },
                          })}
                        />
                        {prompt && questId ? (
                          <>
                            <p className="min-w-0 flex-[1_1_6rem] break-words text-[15px] font-bold leading-snug">
                              {prompt.promptQuestion}
                            </p>
                            <button
                              type="button"
                              disabled={!!question || claimingId !== null || revealActive}
                              onClick={() => setQuestion({ questId, block: prompt })}
                              className="min-h-11 rounded-[14px] bg-primary/10 px-3 text-sm font-bold text-primary hover:bg-primary/15 active:scale-[0.98] disabled:opacity-60"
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
                            <div role="progressbar" aria-label={task.objectiveLabel} aria-valuenow={Math.min(task.progress, task.target)} aria-valuemax={task.target} className="mt-2 h-2.5 overflow-hidden rounded-full bg-foreground/10">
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
                  seasonPanel ? 'mt-3 text-[#32642b] hover:bg-primary/5 active:bg-primary/10 dark:text-primary'
                  : hasAction ? 'text-primary hover:bg-primary/5 active:bg-primary/10'
                    : 'bg-primary text-primary-foreground hover:bg-primary/90',
                )}
              >
                {seasonPanel && season ? 'View season pass' : 'See all quests'}
                <ArrowRight size={17} strokeWidth={2.75} aria-hidden />
              </Link>
            </div>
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
