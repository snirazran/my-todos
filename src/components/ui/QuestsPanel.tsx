'use client';

import React, { useEffect, useRef, useState } from 'react';
import { revealSweepClaim } from '@/components/ui/RewardRoll';
import { motion } from 'framer-motion';
import useSWR, { preload } from 'swr';
import { hasSeasonCover, seasonCoverSrc, SeasonCoverImage, seasonPaletteVars } from '@/components/quests/season/SeasonCover';
import { SeasonPopup } from '@/components/quests/season/SeasonPopup';
import { seasonRewardName, SeasonRewardPreview } from '@/components/quests/season/SeasonRewardTile';
import { useSeasonCountdown } from '@/components/quests/season/useSeasonCountdown';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { QuestsPageSkeleton } from '@/components/ui/Skeleton';
import { PondWaveEdge, QUEST_SECTIONS, SEASON_BANNER, SEASON_REWARD_ART, SEASON_REWARD_ROW, SEASON_SECTIONS, SEASON_TITLE } from '@/components/quests/QuestLayout';
import { Check, ChevronRight, Clock, Gift, ScrollText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNotification } from '@/components/providers/NotificationProvider';
import type { ItemDef } from '@/lib/skins/catalog';
import type { DailyQuestProgressView, FocusCategoryTagMap, MacroCategoryDefinition, MacroCategoryId } from '@/lib/quests/types';
import { seasonFocusTier } from '@/lib/quests/seasonLadder';
import { seasonGoal } from '@/lib/quests/seasonGoal';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import { type PlusFocus } from '@/lib/plus/rewards';
import {
  DailyChecklistCard,
  MoveToWebCard,
  QUEST_ROW_CARD,
  QuestGoButton,
  QuestSectionHeader,
  rewardLabel,
  type DailySweepInfo,
  type MoveToWebInfo,
} from './QuestCards';
import { useInventory } from '@/hooks/useInventory';
import {
  enqueueQuestRewardReveal,
  presentRewardHaul,
  useQuestRevealActive,
  type FlySource,
  type QuestRewardSummary,
  type RevealCatalog,
} from './questRewardReveal';
import type { RatingMoment } from '@/lib/rateApp';
import { holdAutoPopups, QUEST_CLAIM_HOLD, releaseAutoPopups } from '@/lib/popupGate';
import { OPEN_SEASON_KEY, refreshQuestHomeView } from '@/lib/questClaims';
import { useSeasonPalette, type SeasonPalette } from '@/lib/seasonPalette';
import { PlusLock } from '@/components/ui/PlusLock';
import Fly from './fly';
import { PlusUpgradeModal } from './PlusUpgradeModal';
import { FrogPromptSheet, type FrogPromptBlock } from '@/components/quests/FrogPromptSheet';
import { MilestonesCard } from '@/components/quests/MilestonesCard';
import { MoreBelowHint } from '@/components/quests/MoreBelowHint';
import { GalaPuzzle } from '@/components/quests/GalaPuzzle';
import type { PuzzleView } from '@/lib/quests/puzzle';
import type { MilestoneBoardView, MilestoneRowView } from '@/lib/quests/milestones';

type QuestsResponse = {
  puzzle?: PuzzleView | null;
  isPremium: boolean;
  claimableCount: number;
  todoCount?: number;
  frogName?: string | null;
  tags?: Array<{ id: string; name: string; color: string; key?: string }>;
  dailySweep?: DailySweepInfo | null;
  moveToWeb?: MoveToWebInfo | null;
  milestones?: MilestoneBoardView | null;
  onboarding: {
    complete: boolean;
    selectedCategoryIds: MacroCategoryId[];
    categoryTagMap: FocusCategoryTagMap[];
  };
  macroCategories: MacroCategoryDefinition[];
  dailyQuests: DailyQuestProgressView[];
  dailyRerollsLeft?: number;
  activeSeason?: QuestSeasonView | null;
  graceSeason?: QuestSeasonView | null;
  rewardCatalog: Record<string, ItemDef>;
};

type SeasonImages = QuestSeasonView['images'];

const APP_QUEST_PALETTE: SeasonPalette = {
  band: 'hsl(var(--primary))',
  bandLip: '#2c511a',
  accent: 'hsl(var(--primary))',
  accentLip: '#2c511a',
  onAccent: 'hsl(var(--primary-foreground))',
  soft: 'hsl(var(--primary) / 0.14)',
  softText: 'hsl(var(--primary))',
  softTextDark: 'hsl(var(--primary))',
  tint: 'hsl(var(--primary) / 0.08)',
  fill: 'hsl(var(--primary))',
  fillStrong: 'hsl(var(--primary))',
  onFill: 'hsl(var(--primary-foreground))',
};

const fetcher = async <T,>(url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Request failed');
  return res.json() as Promise<T>;
};

export function getQuestsUrl(timezone: string) {
  return `/api/quests?timezone=${encodeURIComponent(timezone)}`;
}

export function prefetchQuests() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  void preload(getQuestsUrl(timezone), fetcher);
}

// A quest is "finished" when every objective is done — i.e. claimed (for
// reward objectives) or simply complete (for objectives with no reward). This
// mirrors the card's own "all objectives done" state (see ObjectiveRow's
// `stepDone`), so the sort matches what the user sees.
export function QuestsPanel({
  isGuest,
  onQuestsChanged,
}: {
  isGuest?: boolean;
  onQuestsChanged?: () => void | Promise<void>;
}) {
  const [claimingObjectiveId, setClaimingObjectiveId] = useState<string | null>(
    null,
  );
  const [openSeasonKind, setOpenSeasonKindState] = useState<
    'active' | 'grace' | null
  >(() => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = sessionStorage.getItem(OPEN_SEASON_KEY);
      return stored === 'active' || stored === 'grace' ? stored : null;
    } catch {
      return null;
    }
  });
  const setOpenSeasonKind = (kind: 'active' | 'grace' | null) => {
    setOpenSeasonKindState(kind);
    try {
      if (kind) sessionStorage.setItem(OPEN_SEASON_KEY, kind);
      else sessionStorage.removeItem(OPEN_SEASON_KEY);
    } catch {}
  };
  const [promptTarget, setPromptTarget] = useState<{
    questId: string;
    block: FrogPromptBlock;
  } | null>(null);
  const [plusOpen, setPlusOpen] = useState(false);
  const [plusFocus, setPlusFocus] = useState<PlusFocus>();
  const openPlus = (focus: PlusFocus) => {
    setPlusFocus(focus);
    setPlusOpen(true);
  };
  const [claimingSeason, setClaimingSeason] = useState(false);
  const claimingSeasonRef = useRef(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const initialTopPinnedRef = useRef(false);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  useInventory(!isGuest, true);

  const {
    data,
    error,
    isLoading,
    mutate: mutateQuests,
  } = useSWR<QuestsResponse>(
    !isGuest ? getQuestsUrl(timezone) : null,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateIfStale: true,
      keepPreviousData: true,
    },
  );
  const pagePalette = useSeasonPalette(
    seasonCoverSrc(data?.activeSeason?.images),
    data?.activeSeason?.palette,
  );

  const refreshQuestData = async () => {
    await mutateQuests();
    await onQuestsChanged?.();
    void refreshQuestHomeView();
  };

  const revealActive = useQuestRevealActive();
  const { showNotification } = useNotification();
  const queueRewardReveal = (
    summary?: QuestRewardSummary,
    options: { moment?: RatingMoment; giftsOnly?: boolean; source?: FlySource } = {},
  ) =>
    enqueueQuestRewardReveal(summary, {
      catalog: (data?.rewardCatalog ?? {}) as RevealCatalog,
      isPremium: data?.isPremium ?? false,
      ...options,
    });

  useEffect(() => {
    if (!claimMessage) return;
    const timeout = window.setTimeout(() => setClaimMessage(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [claimMessage]);

  useEffect(() => {
    if (isLoading || !data || initialTopPinnedRef.current) return;

    const el = scrollContainerRef.current;
    if (!el) return;

    initialTopPinnedRef.current = true;
    el.scrollTop = 0;
    const frame = window.requestAnimationFrame(() => {
      el.scrollTop = 0;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [data, isLoading]);

  const [claimingStreak, setClaimingStreak] = useState(false);
  const handleClaimStreak = async () => {
    if (claimingStreak) return;
    setClaimingStreak(true);
    setClaimMessage(null);
    holdAutoPopups(QUEST_CLAIM_HOLD);
    try {
      const res = await fetch('/api/quests/streak/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timezone }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Claim failed');
      revealSweepClaim(payload.rewardSummary, {
        catalog: (data?.rewardCatalog ?? {}) as RevealCatalog,
        isPremium: data?.isPremium ?? false,
        moment: 'clean_sweep',
      });
      // A Lily Pad is not part of the reveal pipeline, so the only place it
      // would otherwise show up is a silently changed shield count.
      if ((payload.rewardSummary?.shieldsGranted ?? 0) > 0) {
        setClaimMessage(
          payload.rewardSummary.shieldsGranted > 1
            ? `You rolled ${payload.rewardSummary.shieldsGranted} Lily Pads!`
            : 'You rolled a Lily Pad!',
        );
      }
      await refreshQuestData();
    } catch (err: any) {
      setClaimMessage(err.message || 'Claim failed');
    } finally {
      releaseAutoPopups(QUEST_CLAIM_HOLD);
      setClaimingStreak(false);
    }
  };

  const [claimingMoveToWeb, setClaimingMoveToWeb] = useState(false);
  const handleClaimMoveToWeb = async () => {
    if (claimingMoveToWeb) return;
    setClaimingMoveToWeb(true);
    setClaimMessage(null);
    holdAutoPopups(QUEST_CLAIM_HOLD);
    try {
      const res = await fetch('/api/quests/move-to-web/claim', {
        method: 'POST',
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Claim failed');
      queueRewardReveal(payload.rewardSummary);
      await refreshQuestData();
    } catch (err: any) {
      setClaimMessage(err.message || 'Claim failed');
    } finally {
      releaseAutoPopups(QUEST_CLAIM_HOLD);
      setClaimingMoveToWeb(false);
    }
  };

  const [claimingMilestoneId, setClaimingMilestoneId] = useState<string | null>(null);
  const handleClaimMilestone = async (trackId: string, source: DOMRect): Promise<MilestoneRowView | undefined> => {
    if (claimingMilestoneId) return;
    setClaimingMilestoneId(trackId);
    setClaimMessage(null);
    holdAutoPopups(QUEST_CLAIM_HOLD);
    try {
      const res = await fetch('/api/quests/milestones/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackId, timezone }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Claim failed');
      queueRewardReveal(payload.rewardSummary, { moment: 'quest_reward', source });
      await refreshQuestData();
      return payload.next;
    } catch (err: any) {
      setClaimMessage(err.message || 'Claim failed');
    } finally {
      releaseAutoPopups(QUEST_CLAIM_HOLD);
      setClaimingMilestoneId(null);
    }
  };

  const handleClaimObjective = async (questId: string, objectiveId: string) => {
    if (claimingObjectiveId) return;
    setClaimingObjectiveId(objectiveId);
    setClaimMessage(null);
    holdAutoPopups(QUEST_CLAIM_HOLD);
    try {
      const res = await fetch('/api/quests/claim-objective', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questId, objectiveId, timezone }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Claim failed');
      queueRewardReveal(payload.rewardSummary);
      await refreshQuestData();
    } catch (err: any) {
      setClaimMessage(err.message || 'Claim failed');
    } finally {
      releaseAutoPopups(QUEST_CLAIM_HOLD);
      setClaimingObjectiveId(null);
    }
  };

  const handleClaimSeason = async (
    seasonId: string | undefined,
    tier?: number,
    lane?: 'free' | 'plus',
    openKind?: 'active' | 'grace',
  ) => {
    if (!seasonId || claimingSeasonRef.current) return;
    claimingSeasonRef.current = true;
    setClaimingSeason(true);
    setClaimMessage(null);
    holdAutoPopups(QUEST_CLAIM_HOLD);
    try {
      if (openKind && openSeasonKind !== openKind) {
        setOpenSeasonKind(openKind);
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, SEASON_OPEN_BEAT_MS);
        });
      }
      const res = await fetch('/api/quests/season/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seasonId, timezone, tier, lane }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Claim failed');
      const claimedSeason = data?.graceSeason?.id === seasonId ? data.graceSeason : data?.activeSeason;
      if (tier === undefined && presentRewardHaul(payload, {
        title: claimedSeason?.name ?? 'Season pass',
        catalog: (data?.rewardCatalog ?? {}) as RevealCatalog,
        isPremium: data?.isPremium ?? false,
      })) {
        await refreshQuestData();
        return;
      }
      queueRewardReveal(payload.rewardSummary, {
        moment: 'quest_reward',
        giftsOnly: true,
        source: seasonFlyTile(payload.claimedFreeTiers, payload.claimedPlusTiers),
      });
      const catalog = (data?.rewardCatalog ?? {}) as Record<string, { name?: string; slot?: string }>;
      const added = Array.from(
        new Set<string>([
          ...(payload.rewardSummary?.grantedItemIds ?? []),
          ...(payload.rewardSummary?.grantedBackgroundIds ?? []),
        ]),
      )
        .map((id) => catalog[id])
        .filter((item) => !!item?.name && item.slot !== 'container');
      if (added.length === 1) {
        showNotification(`${added[0].name} added to your closet`);
      } else if (added.length > 1) {
        showNotification(`${added.length} items added to your closet`);
      }
      // A Lily Pad has no reveal art of its own, so the only thing that would
      // otherwise change is a silent shield count.
      if ((payload.rewardSummary?.shieldsGranted ?? 0) > 0) {
        setClaimMessage(
          payload.rewardSummary.shieldsGranted > 1
            ? `You earned ${payload.rewardSummary.shieldsGranted} Lily Pads!`
            : 'You earned a Lily Pad!',
        );
      }
      await refreshQuestData();
    } catch (err: any) {
      setClaimMessage(err.message || 'Claim failed');
      showNotification(err.message || 'Claim failed');
    } finally {
      releaseAutoPopups(QUEST_CLAIM_HOLD);
      claimingSeasonRef.current = false;
      setClaimingSeason(false);
    }
  };

  const renderContent = () => {
    const selectedSeason = openSeasonKind === 'grace' ? data?.graceSeason : data?.activeSeason;
    return (
      <>
              <div className="relative z-10 flex-1 overflow-hidden md:flex-none md:overflow-visible">
                {isGuest ? (
                  <EmptyState
                    title="Sign in to unlock quests"
                    description="Quests use your tasks, timer sessions, and tags."
                  />
                ) : isLoading ? (
                  <QuestsPageSkeleton />
                ) : error || !data ? (
                  <EmptyState
                    title="Could not load quests"
                    description="Check your connection and try again."
                    actionLabel="Try again"
                    onAction={() => void mutateQuests()}
                  />
                ) : (
                  <div className="flex flex-col h-full md:h-auto">
                    {claimMessage && (
                      <div className="px-4 pt-4 md:px-6">
                        <div
                          role="status"
                          aria-live="polite"
                          className="px-4 py-3 text-sm font-medium border rounded-2xl border-primary/20 bg-primary/10 text-foreground"
                        >
                          {claimMessage}
                        </div>
                      </div>
                    )}
                    <div
                      ref={(el) => {
                        scrollContainerRef.current = el;
                      }}
                      className={cn(
                        'no-scrollbar flex-1 min-h-0 overflow-y-auto overscroll-none [overflow-anchor:none]',
                        'md:flex-none md:min-h-[100dvh] md:overflow-x-clip md:overflow-y-visible',
                        'bg-[hsl(var(--board-list))] dark:bg-background',
                        data.activeSeason
                          ? 'px-0 pt-0 md:pb-12'
                          : 'px-3 pt-[calc(1rem+env(safe-area-inset-top))] md:px-6 md:pt-24 md:pb-12',
                        'pb-[calc(6rem+env(safe-area-inset-bottom))]',
                      )}
                    >
                      {(() => {
                        const dailyQuests = data.dailyQuests ?? [];
                        const dailyCard = dailyQuests.length === 0 ? null : (
                          <DailyChecklistCard
                            quests={dailyQuests}
                            rewardCatalog={data.rewardCatalog}
                            isPremium={data.isPremium}
                            claimingObjectiveId={claimingObjectiveId}
                            onClaimObjective={handleClaimObjective}
                            sweep={data.dailySweep}
                            claimingSweep={claimingStreak}
                            onClaimSweep={handleClaimStreak}
                            onOpenSeason={data.activeSeason ? () => setOpenSeasonKind('active') : undefined}
                            claimingSeason={claimingSeason}
                            onClaimSeasonStep={(seasonId, tier) =>
                              void handleClaimSeason(seasonId, tier, undefined, 'active')
                            }
                            onAnswerPrompt={(questId, block) =>
                              setPromptTarget({ questId, block })
                            }
                            paused={false}
                          />
                        );
                        const claimable = data.claimableCount ?? 0;

                        return (
                          <>
                          {data.activeSeason && (
                            <QuestSeasonBanner season={data.activeSeason}>
                              <SeasonPassCard
                                season={data.activeSeason}
                                palette={pagePalette}
                                rewardCatalog={data.rewardCatalog}
                                claiming={claimingSeason}
                                onOpen={() => setOpenSeasonKind('active')}
                                onClaimAll={() =>
                                  void handleClaimSeason(data.activeSeason?.id, undefined, undefined, 'active')
                                }
                              />
                            </QuestSeasonBanner>
                          )}
                          <div
                            className={cn(QUEST_SECTIONS, data.activeSeason && SEASON_SECTIONS)}
                          >
                            {data.activeSeason && <PondWaveEdge />}
                            {!data.activeSeason && (
                              <div className="flex items-end justify-between gap-3 px-3.5">
                                <h1 className="text-[30px] font-black leading-none tracking-tight text-foreground">
                                  Quests
                                </h1>
                                {claimable > 0 && (
                                  <span className="mb-0.5 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[12px] font-black text-white dark:bg-amber-300 dark:text-amber-950 shadow-[0_2px_0_0_#b45309]">
                                    <Gift className="h-3.5 w-3.5" strokeWidth={2.75} />
                                    {claimable} ready
                                  </span>
                                )}
                              </div>
                            )}
                            {dailyCard}
                            {data.puzzle && <GalaPuzzle puzzle={data.puzzle} />}
                            {data.graceSeason && (
                              <SeasonGraceCard
                                season={data.graceSeason}
                                claiming={claimingSeason}
                                onOpen={() => setOpenSeasonKind('grace')}
                                onClaimAll={() =>
                                  void handleClaimSeason(
                                    data.graceSeason?.id,
                                    undefined,
                                    undefined,
                                    'grace',
                                  )
                                }
                              />
                            )}
                            {data.milestones?.rows.length ? (
                              <MilestonesCard
                                rows={data.milestones.rows}
                                rewardCatalog={data.rewardCatalog}
                                isPremium={data.isPremium}
                                claimingTrackId={claimingMilestoneId}
                                onClaim={handleClaimMilestone}
                              />
                            ) : null}
                            {data.moveToWeb && (
                              <MoveToWebCard
                                moveToWeb={data.moveToWeb}
                                rewardCatalog={data.rewardCatalog}
                                isPremium={data.isPremium}
                                claiming={claimingMoveToWeb}
                                onClaim={handleClaimMoveToWeb}
                              />
                            )}
                          </div>
                          <MoreBelowHint
                            waiting={[
                              data.graceSeason?.claimableCount ?? 0,
                              ...(data.milestones?.rows ?? []).map((row) => `${row.trackId}:${row.claimable}`),
                              !!data.moveToWeb?.claimable,
                            ].join()}
                            hidden={revealActive || openSeasonKind !== null}
                          />
                          </>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
              <SeasonPopup
                key={`${openSeasonKind}:${selectedSeason?.id}:${data?.isPremium}`}
                season={selectedSeason ?? null}
                open={openSeasonKind !== null}
                rewardCatalog={data?.rewardCatalog ?? {}}
                isPremium={data?.isPremium ?? false}
                claiming={claimingSeason}
                onClose={() => setOpenSeasonKind(null)}
                onClaim={(tier, lane) =>
                  void handleClaimSeason(selectedSeason?.id, tier, lane)
                }
                onUpgrade={openPlus}
                plusOpen={plusOpen}
                paused={revealActive}
              />
              <PlusUpgradeModal
                open={plusOpen}
                placement="season_plus_track"
                focus={plusFocus}
                onClose={() => setPlusOpen(false)}
              />
              <FrogPromptSheet
                open={!!promptTarget}
                questId={promptTarget?.questId ?? null}
                block={promptTarget?.block ?? null}
                frogName={data?.frogName}
                timezone={timezone}
                onClose={() => setPromptTarget(null)}
                onAnswered={async ({ rewardSummary }) => {
                  if (rewardSummary) {
                    queueRewardReveal(rewardSummary as QuestRewardSummary);
                  }
                  await refreshQuestData();
                }}
              />
      </>
    );
  };

  return (
    <>
      <div
        className="relative flex h-full w-full flex-col overflow-hidden bg-background md:h-auto md:overflow-visible"
        style={seasonPaletteVars(APP_QUEST_PALETTE)}
      >
        {renderContent()}
      </div>

    </>
  );
}

const SEASON_OPEN_BEAT_MS = 800;

function seasonFlyTile(freeTiers: number[] = [], plusTiers: number[] = []) {
  const keys = [...freeTiers.map((tier) => `free-${tier}`), ...plusTiers.map((tier) => `plus-${tier}`)];
  for (const key of keys) {
    const tile = document.querySelector(`[data-season-flies="${key}"]`);
    if (tile) return tile;
  }
  return null;
}

function QuestSeasonBanner({
  season,
  children,
}: {
  season: QuestSeasonView;
  children: React.ReactNode;
}) {
  const timeLeft = useSeasonCountdown(season.endsAt);

  return (
    <section className={SEASON_BANNER}>
      {hasSeasonCover(season.images) ? (
        <SeasonCoverImage images={season.images} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
      ) : (
        <span className="absolute inset-0 -z-10 bg-[linear-gradient(135deg,#f59e0b_0%,#10b981_55%,#0f766e_100%)]" />
      )}
      <div className={SEASON_TITLE}>
        <span className="pointer-events-none absolute inset-x-0 top-0 block h-[calc(5.5rem+env(safe-area-inset-top))] bg-[linear-gradient(to_bottom,rgba(15,23,42,0.28),transparent)]" />
        <span className="relative flex max-w-full flex-col items-center gap-1.5 px-6 md:gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/70 px-2.5 py-1 text-[12px] font-black tabular-nums leading-none text-white md:text-[13px]">
            Tier {season.tier} of {season.tierCount}
            <span aria-hidden className="mx-0.5 h-3 w-px bg-white/50" />
            <Clock className="h-3.5 w-3.5" strokeWidth={2.75} />
            {timeLeft}
          </span>
          <span
            className="block max-w-[20rem] text-balance text-center text-[23px] leading-none tracking-wide text-white drop-shadow-[0_3px_0_rgba(15,23,42,0.95)] md:max-w-[38rem] md:text-4xl"
            style={{
              fontFamily: 'var(--font-display), "Luckiest Guy", cursive',
              WebkitTextStroke: '2px rgba(15, 23, 42, 0.95)',
              paintOrder: 'stroke fill',
            }}
          >
            {season.name}
          </span>
        </span>
      </div>
      {children}
    </section>
  );
}

/**
 * The season just gone, for as long as its grace window runs. In `climb` mode
 * today's tasks still credit it, so this sits *beside* the new season rather
 * than delaying it — you climb both at once.
 */
function SeasonGraceCard({
  season,
  claiming,
  onOpen,
  onClaimAll,
}: {
  season: QuestSeasonView;
  claiming: boolean;
  onOpen: () => void;
  onClaimAll: () => void;
}) {
  const timeLeft = useSeasonCountdown(season.graceEndsAt);
  const canClimb = season.tier < season.tierCount;

  return (
    <div>
      <QuestSectionHeader
        title={`Finish ${season.name}`}
        right={
          <span className="inline-flex items-center gap-1 pr-1 text-[12px] font-black tabular-nums text-muted-foreground">
            <Clock className="h-3.5 w-3.5" strokeWidth={2.75} />
            {timeLeft}
          </span>
        }
      />
      <div
        data-reward-waiting={season.claimableCount || undefined}
        className={cn(
          QUEST_ROW_CARD,
          'flex items-center gap-3 py-3 pl-3 pr-3',
          season.claimableCount > 0 && 'bg-amber-50 dark:bg-amber-500/10',
        )}
      >
        <button
          type="button"
          onClick={onOpen}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-amber-400 bg-gradient-to-br from-amber-100 to-amber-50 text-amber-700 dark:from-amber-900/40 dark:to-amber-950/40 dark:text-amber-300"
          aria-label={`Open ${season.name}`}
        >
          <span className="text-lg font-black tabular-nums">{season.tier}</span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold leading-tight text-foreground">
            {season.claimableCount > 0
              ? `${season.claimableCount} reward${season.claimableCount > 1 ? 's' : ''} still waiting`
              : `Tier ${season.tier} of ${season.tierCount}`}
          </p>
          <p className="mt-1 text-[12.5px] font-semibold leading-snug text-muted-foreground">
            {canClimb ? 'Today’s tasks still count here' : 'Collect before it closes'}
          </p>
        </div>
        {season.claimableCount > 0 ? (
          <button
            type="button"
            onClick={onClaimAll}
            disabled={claiming}
            className="h-11 shrink-0 touch-manipulation rounded-[14px] bg-amber-500 px-4 text-[14px] font-black text-white dark:bg-amber-300 dark:text-amber-950 shadow-[0_3px_0_#b45309] transition active:translate-y-[3px] active:shadow-none disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
          >
            {claiming ? 'Claiming…' : `Claim ${season.claimableCount}`}
          </button>
        ) : (
          <QuestGoButton onPress={onOpen} label={`Open ${season.name}`} />
        )}
      </div>
    </div>
  );
}

function SeasonPassCard({
  season,
  palette,
  rewardCatalog,
  claiming,
  onOpen,
  onClaimAll,
}: {
  season: QuestSeasonView;
  palette: SeasonPalette;
  rewardCatalog: Record<string, ItemDef>;
  claiming: boolean;
  onOpen: () => void;
  onClaimAll: () => void;
}) {
  const ready = season.claimableCount;
  const focus = seasonFocusTier(season);
  const entry = season.rewardsByTier.find((row) => row.tier === focus);
  const freeReward = season.claimedFreeTiers.includes(focus) ? null : entry?.freeRewards[0] ?? null;
  const availablePlus = !season.claimedPlusTiers.includes(focus) ? entry?.premiumRewards[0] : null;
  const reward = freeReward ?? availablePlus ?? null;
  const lane: 'free' | 'plus' = freeReward ? 'free' : 'plus';
  const goal = seasonGoal(season);
  const showProgress = !ready && !goal.complete && !goal.doneToday;
  const status = ready > 0
    ? `${ready} ${ready === 1 ? 'reward' : 'rewards'} ready`
    : goal.complete ? 'All tiers reached' : goal.doneToday ? 'Today’s goal complete' : goal.action;
  const prize = reward?.type === 'FLIES'
    ? rewardLabel(reward, rewardCatalog, lane === 'plus')
    : reward ? seasonRewardName(reward, rewardCatalog) : '';
  const locked = lane === 'plus' && !season.isPremium;

  return (
    <section
      aria-label={`${season.name} rewards, tier ${season.tier} of ${season.tierCount}`}
      className={cn('relative mx-auto w-full px-3', ready ? 'max-w-[424px]' : 'max-w-[340px]')}
      style={seasonPaletteVars(palette)}
    >
      <div className="flex items-center rounded-[19px] bg-white text-[var(--season-band)] ring-2 ring-inset ring-white [background-image:linear-gradient(white,var(--season-tint))] shadow-[0_3px_0_var(--season-band-lip),0_5px_12px_-4px_rgba(15,23,42,0.4)]">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`View rewards for ${season.name}. ${status}. ${prize ? (locked ? 'Plus: ' : '') + prize : ''}`}
          className={cn(
            SEASON_REWARD_ROW,
            'touch-manipulation border-transparent active:translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current',
          )}
        >
          <span
            aria-hidden
            className={cn(SEASON_REWARD_ART, 'relative grid place-items-center border-2 border-[#fff2c2] bg-[#ffe39a] text-amber-900 shadow-[0_2px_0_#cb8c35]')}
          >
            {reward ? (
              <SeasonRewardPreview
                reward={reward}
                rewardCatalog={rewardCatalog}
                isPremium={lane === 'plus'}
                hideQuantityBadge={reward.type !== 'FLIES'}
                paused
                still
                bare
                dense
              />
            ) : (
              <Gift size={34} />
            )}
            {reward && locked && (
              <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-[var(--season-band)]">
                <PlusLock className="size-4" />
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold leading-tight narrow:text-sm">Season rewards</span>
            {showProgress ? (
              <span className="mt-1 flex items-center gap-2">
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--season-soft)]">
                  <span
                    className="block h-full origin-left rounded-full bg-[var(--season-accent)] motion-safe:transition-transform duration-500"
                    style={{ transform: `scaleX(${goal.done / goal.total})` }}
                  />
                </span>
                <span className="shrink-0 text-xs font-bold tabular-nums">
                  {goal.done}/{goal.total} tasks
                </span>
              </span>
            ) : (
              <span className="mt-1 block text-[13px] font-bold leading-tight text-[var(--season-soft-text)]">{status}</span>
            )}
          </span>
          {!ready && (
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--season-band)] text-white">
              <ChevronRight aria-hidden className="size-5" strokeWidth={3} />
            </span>
          )}
        </button>
        {ready > 0 && (
          <button
            type="button"
            onClick={onClaimAll}
            disabled={claiming}
            className="mr-2.5 h-11 shrink-0 touch-manipulation rounded-[14px] bg-amber-300 px-3 text-sm font-black text-amber-950 shadow-[0_3px_0_#cf8419] active:translate-y-0.5 active:shadow-none disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current narrow:px-2 narrow:disabled:text-xs"
          >
            {claiming ? 'Claiming…' : 'Claim'}
          </button>
        )}
      </div>
    </section>
  );
}

export function SeasonPlusButton({ count, onUpgrade, disabled }: {
  count: number;
  onUpgrade: () => void;
  disabled?: boolean;
}) {
  return (
    <PlusButton onClick={onUpgrade} disabled={disabled} className="mt-5" title="Unlock with Plus"
      sub={count ? `${count} ${count === 1 ? 'reward' : 'rewards'} ready for you` : 'Extra rewards as you climb'} />
  );
}

function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex items-center justify-center h-full p-6">
      <div className="w-full max-w-md rounded-[28px] border border-border/50 bg-card/90 p-8 text-center shadow-sm">
        <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 rounded-3xl bg-primary/10 text-primary">
          <ScrollText className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-black text-foreground">{title}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="mt-5 inline-flex h-11 touch-manipulation items-center justify-center rounded-[14px] bg-primary px-5 text-[14px] font-black text-primary-foreground shadow-[0_3px_0_#2c511a] transition-[transform,box-shadow] duration-100 active:translate-y-[3px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}


function PanelCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[26px] border border-border/50 bg-muted/30 px-5 py-5 text-sm text-muted-foreground">
      {children}
    </div>
  );
}
