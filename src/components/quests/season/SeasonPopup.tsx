'use client';

import { useEffect, useRef, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowUp, Check, Clock, Lock, Play, X } from 'lucide-react';
import { SeasonLanePill } from '@/components/quests/SeasonTrackParts';
import { seasonPeek, seasonPieceHome, type SeasonPick } from '@/components/quests/seasonPeek';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { sortStreakPrizes } from '@/components/ui/QuestCards';
import { useQuestRevealQueueLength } from '@/components/ui/questRewardReveal';
import { openPrizePeek, peekTile } from '@/components/ui/win/prizePeek';
import { seasonFocus, unclaimedPlusPrizes, type PlusFocus } from '@/lib/plus/rewards';
import { seasonGoal } from '@/lib/quests/seasonGoal';
import { seasonBigPrize, seasonNextPrize } from '@/lib/quests/seasonNextPrize';
import { seasonFocusTier } from '@/lib/quests/seasonLadder';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import type { QuestReward } from '@/lib/quests/types';
import type { ItemDef } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { SeasonCover, seasonPaletteVars, useSeasonCoverPalette } from './SeasonCover';
import { SeasonRewardTile, seasonRewardName, seasonRewardRarity } from './SeasonRewardTile';
import { SeasonNextPrizeBar } from './SeasonNextPrizeBar';
import { useSeasonCountdown } from './useSeasonCountdown';
import { scrollToRow, useSeasonTour } from './useSeasonTour';

function seasonLaneStatus(
  season: QuestSeasonView,
  tier: number,
  lane: 'free' | 'plus',
): 'CLAIMED' | 'READY' | 'LOCKED' | 'LOCKED_PREMIUM' {
  const claimed =
    lane === 'free'
      ? season.claimedFreeTiers.includes(tier)
      : season.claimedPlusTiers.includes(tier);
  if (claimed) return 'CLAIMED';
  // A Plus rung stays visible-but-locked for free players at every tier: the
  // sunk progress behind you is the pitch, so it must never read as "missed".
  if (lane === 'plus' && !season.isPremium) return 'LOCKED_PREMIUM';
  return tier <= season.tier ? 'READY' : 'LOCKED';
}

const SEASON_SPARKLES = [
  { className: '-right-3 -top-2 h-4 w-4', delay: '0s' },
  { className: '-left-3 top-1/3 h-3 w-3', delay: '0.6s' },
  { className: '-right-2 bottom-3 h-2.5 w-2.5', delay: '1.1s' },
];

export function SeasonSparkles() {
  return (
    <>
      {SEASON_SPARKLES.map((sparkle) => (
        <svg
          key={sparkle.delay}
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={cn(
            'pointer-events-none absolute z-30 fill-amber-400 motion-reduce:hidden',
            sparkle.className,
          )}
          style={{
            animation: `plus-sparkle 1.8s ease-in-out ${sparkle.delay} infinite`,
          }}
        >
          <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
        </svg>
      ))}
    </>
  );
}

function SeasonSetRow({
  season,
  rewardCatalog,
  onPeek,
}: {
  season: QuestSeasonView;
  rewardCatalog: Record<string, ItemDef>;
  onPeek: (pick: SeasonPick, from: Element | null) => void;
}) {
  const set = season.set;
  const pieces = (set?.ids ?? []).filter((id) => !!rewardCatalog[id]);
  if (!set || pieces.length < 2) return null;
  const owned = new Set(set.ownedIds);
  const have = pieces.filter((id) => owned.has(id)).length;
  const complete = have === pieces.length;
  return (
    <section
      aria-label={`${season.name} set, ${have} of ${pieces.length} collected`}
      className="relative mx-3 mt-5 rounded-[22px] bg-white/60 px-4 pb-4 pt-3.5 dark:bg-white/[0.06] md:mx-5"
    >
      <div className="flex items-baseline justify-between gap-3 text-[15px] font-black text-[var(--season-band)] dark:text-white">
        <h3 className="truncate">{season.name} set</h3>
        <span className="shrink-0 tabular-nums">{complete ? 'Complete!' : `${have} of ${pieces.length}`}</span>
      </div>
      <ul className="mt-3 grid grid-cols-4 gap-x-3 gap-y-3.5">
        {pieces.map((id) => {
          const got = owned.has(id);
          const home = seasonPieceHome(season, id);
          return (
            <li key={id} className="relative">
              <div className={cn(!got && 'opacity-55')}>
                <SeasonRewardTile
                  reward={{ type: 'ITEM', itemId: id, amount: 1 }}
                  rewardCatalog={rewardCatalog}
                  lane="free"
                  board
                  paused
                  compact
                />
              </div>
              {got && (
                <span className="absolute -right-1 -top-1 z-20 grid size-5 place-items-center rounded-full bg-[var(--season-accent)] text-white">
                  <Check className="size-3" strokeWidth={4} />
                </span>
              )}
              <button
                type="button"
                disabled={!home}
                onClick={(event) => home && onPeek(home, event.currentTarget.parentElement)}
                aria-label={`${rewardCatalog[id].name}, ${got ? 'collected' : 'not collected yet'}`}
                className="absolute inset-0 z-30 touch-manipulation rounded-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--season-band)]"
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const COVER_LETTERS = 'font-black leading-none text-white [-webkit-text-stroke:3px_rgba(15,23,42,0.95)] [paint-order:stroke_fill]';
const STEP_CHIP = 'grid size-11 shrink-0 -rotate-2 place-items-center rounded-[15px] bg-white text-[20px] font-black tabular-nums text-[var(--season-band)]';
const LANES = 'grid grid-cols-[minmax(0,1fr)_3.75rem_minmax(0,1fr)] items-center justify-items-center px-3 md:px-5';
const TILTS = ['-rotate-2', 'rotate-2', '-rotate-1', 'rotate-[1.5deg]'];

function SeasonTierRow({
  season,
  entry,
  first,
  last,
  current,
  rewardCatalog,
  paused,
  onClaim,
  onPeek,
  ref,
}: {
  season: QuestSeasonView;
  entry: QuestSeasonView['rewardsByTier'][number];
  first: boolean;
  last: boolean;
  current: boolean;
  rewardCatalog: Record<string, ItemDef>;
  paused: boolean;
  onClaim: (tier: number, lane: 'free' | 'plus') => void;
  onPeek: (pick: SeasonPick, from: Element | null) => void;
  ref?: Ref<HTMLDivElement>;
}) {
  const reached = entry.tier <= season.tier;
  const onward = entry.tier < season.tier;
  return (
    <div
      ref={ref}
      data-tier={entry.tier}
      className={cn(
        LANES,
        'relative scroll-mt-[calc(var(--tile)*0.55+2.75rem)] py-[0.9375rem]',
        !last && 'border-b-2 border-[var(--board-line)]',
        current && 'bg-white/45 dark:bg-white/[0.06]',
      )}
    >
      {!first && (
        <span aria-hidden className={cn('absolute left-1/2 top-0 h-1/2 w-1.5 -translate-x-1/2', reached ? 'bg-[var(--season-accent)]' : 'bg-[var(--board-line)]')} />
      )}
      {!last && (
        <span aria-hidden className={cn('absolute -bottom-0.5 left-1/2 top-1/2 w-1.5 -translate-x-1/2', onward ? 'bg-[var(--season-accent)]' : 'bg-[var(--board-line)]')} />
      )}
      <SeasonPrize lane="free" {...{ season, entry, current, rewardCatalog, paused, onClaim, onPeek }} />
      <span
        data-tier-chip
        className={cn(
          'relative z-20 flex size-[3.25rem] flex-col items-center justify-center rounded-[17px] leading-none',
          entry.tier % 2 ? '-rotate-2' : 'rotate-2',
          reached
            ? 'bg-[var(--season-accent)] text-[var(--season-on-accent)]'
            : current
              ? 'bg-[var(--season-band)] text-white ring-4 ring-white dark:ring-white/80'
              : 'bg-[var(--season-fill)] text-[var(--season-band)]',
        )}
      >
        <span className="text-[11px] font-bold">Tier</span>
        <span className="mt-0.5 text-[20px] font-black tabular-nums">{entry.tier}</span>
      </span>
      <SeasonPrize lane="plus" {...{ season, entry, current, rewardCatalog, paused, onClaim, onPeek }} />
    </div>
  );
}

function SeasonPrize({
  season,
  entry,
  lane,
  current,
  rewardCatalog,
  paused,
  onClaim,
  onPeek,
}: {
  season: QuestSeasonView;
  entry: QuestSeasonView['rewardsByTier'][number];
  lane: 'free' | 'plus';
  current: boolean;
  rewardCatalog: Record<string, ItemDef>;
  paused: boolean;
  onClaim: (tier: number, lane: 'free' | 'plus') => void;
  onPeek: (pick: SeasonPick, from: Element | null) => void;
}) {
  const laneRewards = lane === 'free' ? entry.freeRewards : entry.premiumRewards;
  if (laneRewards.length === 0) {
    return (
      <div
        aria-hidden="true"
        className="aspect-square w-[var(--tile)] rounded-[22px] border-[3px] border-dashed border-[var(--board-line)]"
      />
    );
  }
  const sorted = sortStreakPrizes(laneRewards, rewardCatalog);
  const status = seasonLaneStatus(season, entry.tier, lane);
  const ready = status === 'READY';
  const names = sorted
    .map((reward) => {
      const rarity = seasonRewardRarity(reward, rewardCatalog);
      const name = seasonRewardName(reward, rewardCatalog);
      return rarity ? `${RARITY_CONFIG[rarity].label} ${name}` : name;
    })
    .join(' + ');
  const label =
    status === 'READY'
      ? `Claim tier ${entry.tier}: ${names}`
      : status === 'LOCKED_PREMIUM'
        ? `Preview Plus reward, tier ${entry.tier}: ${names}`
        : status === 'CLAIMED'
          ? `Collected, tier ${entry.tier}: ${names}`
          : `Preview tier ${entry.tier}: ${names}`;
  const wearable = (reward: QuestReward) =>
    reward.type === 'ITEM' &&
    !!rewardCatalog[reward.itemId ?? '']?.slot &&
    rewardCatalog[reward.itemId ?? '']?.slot !== 'container';
  const [main, ...extra] = [
    ...sorted.filter(wearable),
    ...sorted.filter((reward) => !wearable(reward) && reward.type === 'BOX'),
    ...sorted.filter((reward) => !wearable(reward) && reward.type !== 'BOX'),
  ];
  const tile = { rewardCatalog, lane, board: true, inviting: status !== 'CLAIMED' };
  return (
    <div
      ref={peekTile(...laneRewards)}
      data-season-prizes={lane}
      data-season-star={laneRewards.some(({ type }) => type === 'ITEM') || undefined}
      data-season-flies={
        laneRewards.some((reward) => reward.type === 'FLIES')
          ? `${lane}-${entry.tier}`
          : undefined
      }
      className={cn(
        'relative aspect-square w-[var(--tile)] transition-transform duration-150 has-[button:active]:scale-95 [@media(hover:hover)]:hover:-translate-y-0.5',
        extra.length > 0 && '-translate-x-3',
      )}
    >
      <div aria-hidden className="contents">
        {lane === 'plus' && (ready || status === 'LOCKED_PREMIUM') && <SeasonSparkles />}
        <div className={cn('relative size-full', TILTS[(entry.tier + (lane === 'plus' ? 1 : 0)) % TILTS.length])}>
          {extra.length > 0 && (
            <div className="absolute -right-9 -top-3 w-[82%] rotate-[8deg]">
              <SeasonRewardTile {...tile} reward={extra[0]} paused />
              {extra.length > 1 && (
                <span className="absolute -right-1 -top-1 z-20 grid h-6 min-w-6 place-items-center rounded-full bg-[var(--season-band)] px-1 text-[11px] font-black text-white">
                  +{extra.length - 1}
                </span>
              )}
            </div>
          )}
          <SeasonRewardTile {...tile} reward={main} paused={paused || !current} />
        </div>
        {status === 'CLAIMED' && (
          <span className="absolute -bottom-2 -right-2 z-20 grid size-7 place-items-center rounded-full bg-[var(--season-accent)] ring-[3px] ring-[var(--board)]">
            <Check className="size-4 text-white" strokeWidth={4} />
          </span>
        )}
        {status === 'LOCKED_PREMIUM' && (
          <span className="absolute -bottom-2 -right-2 z-20 grid size-7 place-items-center rounded-full bg-[#b8701c] ring-[3px] ring-[var(--board)]">
            <Lock className="size-3.5 text-white" strokeWidth={3.5} />
          </span>
        )}
        {ready && (
          <span className="absolute -bottom-3 left-1/2 z-20 -translate-x-1/2">
            <span className="claim-wobble inline-flex">
              <span className="inline-flex h-8 items-center rounded-[11px] bg-[#ffc23d] px-4 text-[14px] font-black text-[#3b2b0c] shadow-[0_3px_0_#b8791a]">
                Claim
              </span>
            </span>
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={(event) => {
          if (ready) onClaim(entry.tier, lane);
          else onPeek({ tier: entry.tier, lane, rewards: sorted }, event.currentTarget.parentElement);
        }}
        aria-label={label}
        className="absolute inset-0 z-30 touch-manipulation rounded-[22px] after:absolute after:-inset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--season-band)] focus-visible:ring-offset-4 focus-visible:ring-offset-[var(--board)]"
      />
    </div>
  );
}

const TOUR_ROWS = 10;

function seasonTourStart(season: QuestSeasonView, catalog: Record<string, ItemDef>, from: number) {
  const ahead = season.rewardsByTier.filter(({ tier }) => tier > from + 3 && tier <= from + TOUR_ROWS);
  const prizes = ahead.flatMap((entry) => {
    const prize = seasonBigPrize({ isPremium: true }, entry, catalog);
    return prize ? [{ tier: entry.tier, reward: prize.reward }] : [];
  });
  const items = prizes.filter(({ reward }) => reward.type === 'ITEM');
  return items[items.length - 1] ?? prizes[prizes.length - 1] ?? null;
}

export function SeasonPopup({
  season,
  plusOpen,
  open,
  rewardCatalog,
  isPremium,
  claiming,
  onClose,
  onClaim,
  onUpgrade,
  paused = false,
  covered = false,
  previewIn = null,
}: {
  season: QuestSeasonView | null;
  open: boolean;
  rewardCatalog: Record<string, ItemDef>;
  isPremium: boolean;
  claiming: boolean;
  onClose: () => void;
  onClaim: (tier?: number, lane?: 'free' | 'plus') => void;
  onUpgrade: (focus: PlusFocus) => void;
  plusOpen: boolean;
  paused?: boolean;
  covered?: boolean;
  previewIn?: HTMLElement | null;
}) {
  const timeLeft = useSeasonCountdown(
    season?.ended ? season?.graceEndsAt : season?.endsAt,
  );
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const currentTierRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [todayInView, setTodayInView] = useState(true);
  const [currentAbove, setCurrentAbove] = useState(true);
  const reduceMotion = !!useReducedMotion();
  const palette = useSeasonCoverPalette(season);

  const nextFocusTier = season ? seasonFocusTier(season) : 1;
  const [focusTier, setFocusTier] = useState(nextFocusTier);
  const followedTierRef = useRef(focusTier);
  const rewardsInFlight = useQuestRevealQueueLength() > 0;

  useEffect(() => {
    if (!rewardsInFlight) setFocusTier(nextFocusTier);
  }, [nextFocusTier, rewardsInFlight]);

  const tourStart = season ? seasonTourStart(season, rewardCatalog, focusTier) : null;
  const landed = useSeasonTour({
    open: open && !!season,
    still: reduceMotion,
    areaRef: scrollAreaRef,
    trackRef,
    homeTier: focusTier,
    farTier: tourStart?.tier ?? focusTier,
  });
  const smooth = reduceMotion ? 'auto' : 'smooth';
  const scrollToCurrent = () => scrollToRow(scrollAreaRef.current, currentTierRef.current, smooth);
  const scrollToTier = (tier: number) => {
    const row = trackRef.current?.querySelector<HTMLElement>(`[data-tier="${tier}"]`);
    scrollToRow(scrollAreaRef.current, row, smooth);
    return row;
  };

  useEffect(() => {
    if (followedTierRef.current === focusTier) return;
    followedTierRef.current = focusTier;
    if (open) scrollToRow(scrollAreaRef.current, currentTierRef.current, reduceMotion ? 'auto' : 'smooth');
  }, [focusTier, open, reduceMotion]);

  useEffect(() => {
    if (!open || previewIn) return;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !plusOpen) {
        onClose();
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, open, plusOpen, previewIn]);

  useEffect(() => {
    if (!open) return;
    const root = scrollAreaRef.current;
    const target = currentTierRef.current;
    if (!root || !target) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setTodayInView(entry.isIntersecting);
        const rootTop = entry.rootBounds?.top ?? 0;
        setCurrentAbove(entry.boundingClientRect.top < rootTop);
      },
      { root, threshold: 0.5 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [open, landed, focusTier, season?.tierCount]);

  if (!open || !season || typeof document === 'undefined') return null;

  const endsSoon =
    new Date(season.ended ? season.graceEndsAt : season.endsAt).getTime() -
      Date.now() <
    86_400_000;
  const seasonComplete =
    season.tier >= season.tierCount && season.claimableCount === 0;
  const waitingPlusRewards = unclaimedPlusPrizes(season);
  const readyPlus = waitingPlusRewards.length;
  const focus = !isPremium ? seasonFocus(season, rewardCatalog) : undefined;
  const upgrade = focus ? () => onUpgrade(focus) : undefined;
  const peek = (pick: SeasonPick, from: Element | null) =>
    !previewIn && openPrizePeek({
      from,
      entries: seasonPeek(season, rewardCatalog, pick, {
        onUpgrade: (selected) => {
          const chosen = seasonFocus(season, rewardCatalog, selected);
          if (chosen) onUpgrade(chosen);
        },
        onClaim: () => onClaim(pick.tier, pick.lane),
      }),
    });
  const seasonMonth = new Date(season.startsAt)
    .toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })
    .toUpperCase();
  const goal = seasonGoal(season);
  const doneToday = !season.ended && !goal.complete && goal.doneToday;
  const { total: dailyGoal, done: dailyDone } = goal;
  const climbing = !seasonComplete && !season.claimable && !season.ended && !goal.complete;
  const nextTier = Math.min(season.tierCount, season.tier + 1);
  const nextPrize = seasonNextPrize(season, rewardCatalog);
  const bandTitle = seasonComplete
    ? 'Season complete!'
    : season.claimable
      ? `${season.claimableCount} ${season.claimableCount === 1 ? 'reward' : 'rewards'} ready`
      : season.ended
        ? 'Season ended'
        : season.tier >= season.tierCount
          ? `All ${season.tierCount} tiers reached`
          : '';
  const bandSub = seasonComplete
    ? `All ${season.tierCount} tiers collected`
    : season.claimable
      ? `Tier ${season.tier} of ${season.tierCount}`
      : season.ended
        ? season.tier < season.tierCount
          ? 'Today’s tasks still count here'
          : 'Collect before it closes'
        : 'Every prize is yours';
  const progress = doneToday ? 100 : (dailyDone / dailyGoal) * 100;
  const stepNote = season.stepsPerTier > 1
    ? ` · step ${season.stepsIntoTier + (doneToday ? 0 : 1)} of ${season.stepsPerTier}`
    : '';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="season-pass-title"
      className={cn(
        'fixed inset-0 z-[1200] flex flex-col overflow-hidden bg-[var(--board)]',
        '[--board:color-mix(in_srgb,var(--season-fill)_46%,white)] [--board-line:color-mix(in_srgb,var(--season-fill)_88%,white)] [--board-edge:color-mix(in_srgb,var(--season-accent)_58%,white)] [--board-lip:color-mix(in_srgb,var(--season-accent)_82%,white)]',
        'dark:[--board:color-mix(in_srgb,var(--season-accent)_14%,#0f1512)] dark:[--board-line:color-mix(in_srgb,var(--season-accent)_30%,#0f1512)]',
        covered && 'invisible',
      )}
      style={seasonPaletteVars(palette)}
    >
      <div className="relative h-[calc(11.25rem+env(safe-area-inset-top))] shrink-0 overflow-hidden md:h-[13rem] [@media(max-height:820px)]:md:h-[11rem] [@media(max-height:720px)]:h-[calc(10rem+env(safe-area-inset-top))] [@media(max-height:720px)]:md:h-[9rem]">
        <SeasonCover season={season} rewardCatalog={rewardCatalog} padsAt="3.75rem" alt={season.name} />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(9,30,48,0.34),transparent_45%,transparent_60%,rgba(9,30,48,0.3))]" />
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-[calc(0.5rem+env(safe-area-inset-top))] z-20 grid size-11 touch-manipulation place-items-center rounded-full text-white transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:right-4 md:top-4"
          aria-label="Close season pass"
        >
          <span className="grid size-9 place-items-center rounded-full bg-black/45">
            <X className="size-5" strokeWidth={2.75} />
          </span>
        </button>
        <div className="pointer-events-none absolute inset-x-14 top-[calc(0.625rem+env(safe-area-inset-top))] flex flex-col items-center gap-1 md:top-5 [@media(max-height:720px)]:md:top-3">
          <span className={cn(COVER_LETTERS, 'text-[12px] tracking-[0.08em]')}>{seasonMonth} SEASON</span>
          <h2
            id="season-pass-title"
            className={cn(
              'max-w-[20rem] text-balance text-center leading-none tracking-wide text-white drop-shadow-[0_3px_0_rgba(15,23,42,0.95)] md:max-w-none md:whitespace-nowrap md:text-4xl [@media(max-height:720px)]:md:text-3xl',
              season.name.length > 18 ? 'text-[20px]' : 'text-[26px]',
            )}
            style={{
              fontFamily: 'var(--font-display), "Luckiest Guy", cursive',
              WebkitTextStroke: '3px rgba(15, 23, 42, 0.95)',
              paintOrder: 'stroke fill',
            }}
          >
            {season.name}
          </h2>
        </div>
        <div className="absolute inset-x-0 bottom-3 mx-auto flex max-w-[36rem] items-end justify-between gap-2 px-3 [@media(min-width:400px)]:px-4">
          <div className={cn(
            'inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[14px] pl-2 pr-3.5 narrow:pl-3',
            endsSoon ? 'bg-amber-400 text-amber-950' : 'bg-[var(--season-band)] text-white',
          )}>
            <span className={cn(
              'grid size-7 shrink-0 place-items-center rounded-full narrow:hidden',
              endsSoon ? 'bg-amber-950 text-amber-300' : 'bg-white text-[var(--season-band)]',
            )}>
              <Clock className="size-[18px]" strokeWidth={3} />
            </span>
            <span className="flex flex-col gap-0.5 leading-none">
              <span className="text-[11px] font-bold opacity-80">{season.ended ? 'Closes in' : 'Ends in'}</span>
              <span className="text-[14px] font-black tabular-nums">{timeLeft}</span>
            </span>
          </div>
          {upgrade && (
            <PlusButton shape="small" onClick={upgrade} className="shrink-0"
              title="Unlock with Plus"
              sub={readyPlus > 0
                ? `${readyPlus} ${readyPlus === 1 ? 'reward' : 'rewards'} waiting`
                : 'Extra season rewards'} />
          )}
          {isPremium && (
            <span className="inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-[var(--season-band)] pl-1.5 pr-3.5 text-[13px] font-black text-white">
              <Icon name="frogPlus" className="size-8" />
              Plus active
            </span>
          )}
        </div>
      </div>

      <div className="relative z-50 shrink-0 bg-[var(--season-band)] text-white">
        <div className="mx-auto flex h-14 w-full max-w-[36rem] items-center gap-2.5 px-4">
          {climbing ? (
            <>
              <Icon name="quests" className="size-8 shrink-0" />
              <div
                role="progressbar"
                aria-label={`${dailyDone} of ${dailyGoal} tasks completed today`}
                aria-valuemin={0}
                aria-valuemax={dailyGoal}
                aria-valuenow={dailyDone}
                className="relative h-7 min-w-0 flex-1 overflow-hidden rounded-full bg-white p-[3px]"
              >
                <div
                  className={cn(
                    'relative h-full rounded-full transition-[width] duration-500 after:absolute after:inset-x-2.5 after:top-[3px] after:h-[4px] after:rounded-full after:bg-white/45',
                    doneToday ? 'bg-[#7ccf5b]' : 'bg-[#ffc23d]',
                    dailyDone === 0 && !doneToday && 'opacity-0',
                  )}
                  style={{ width: `${progress}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center gap-1 truncate px-2 text-[13px] font-black tabular-nums text-[#3b2b0c]">
                  {doneToday ? (
                    <><Check className="size-4 shrink-0" strokeWidth={4} />Done! More tomorrow</>
                  ) : (
                    <>{dailyDone} / {dailyGoal} tasks today{stepNote}</>
                  )}
                </span>
              </div>
              <Play aria-hidden className="size-3.5 shrink-0 fill-white" />
              <button
                type="button"
                onClick={scrollToCurrent}
                aria-label={`Next up: tier ${nextTier}`}
                className={cn(STEP_CHIP, 'touch-manipulation transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white')}
              >
                {nextTier}
              </button>
            </>
          ) : (
            <>
              <span className={STEP_CHIP}>{season.tier}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-black leading-tight">{bandTitle}</p>
                <p className="truncate text-[12.5px] font-bold text-white/80">{bandSub}</p>
              </div>
              {season.claimable && (
                <button
                  type="button"
                  onClick={() => onClaim()}
                  disabled={claiming}
                  className="inline-flex h-10 shrink-0 touch-manipulation items-center rounded-[14px] bg-[#ffc23d] px-4 text-[14px] font-black text-[#3b2b0c] shadow-[0_3px_0_#b8791a] transition active:translate-y-[3px] active:shadow-none disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {claiming ? 'Claiming…' : 'Claim all'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="relative min-h-0 flex-1 [--tile:clamp(4.5rem,22vw,5.5rem)] md:[--tile:6rem]">
        <div
          ref={scrollAreaRef}
          className="no-scrollbar relative h-full select-none overflow-y-auto overflow-x-hidden overscroll-none [overflow-anchor:none]"
        >
          <div className="relative mx-auto w-full max-w-[36rem] pb-20">
            <div className={cn(LANES, 'sticky top-0 z-40 h-11 border-b-2 border-[var(--board-line)] bg-[var(--board)]')}>
              <SeasonLanePill lane="free" />
              <span />
              <SeasonLanePill lane="plus" isPremium={isPremium} onUpgrade={upgrade} />
            </div>

            <div ref={trackRef}>
              {season.rewardsByTier.map((entry, index) => (
                <SeasonTierRow
                  key={entry.tier}
                  ref={entry.tier === focusTier ? currentTierRef : undefined}
                  season={season}
                  entry={entry}
                  first={index === 0}
                  last={index === season.rewardsByTier.length - 1}
                  current={entry.tier === focusTier}
                  rewardCatalog={rewardCatalog}
                  paused={paused}
                  onClaim={onClaim}
                  onPeek={peek}
                />
              ))}
              <SeasonSetRow season={season} rewardCatalog={rewardCatalog} onPeek={peek} />
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <AnimatePresence>
            {landed && !todayInView && (
              <motion.button
                key="back-to-tier"
                type="button"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.9 }}
                whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                transition={{ type: 'tween', duration: 0.18, ease: 'easeOut' }}
                onClick={scrollToCurrent}
                className="pointer-events-auto inline-flex h-11 touch-manipulation items-center gap-1.5 rounded-[14px] bg-[var(--season-band)] pl-3 pr-4 text-[14px] font-black text-white shadow-[0_3px_0_var(--season-band-lip)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {currentAbove ? <ArrowUp className="size-4" strokeWidth={3.5} /> : <ArrowDown className="size-4" strokeWidth={3.5} />}
                Back to tier {focusTier}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {nextPrize && (
        <SeasonNextPrizeBar
          prize={nextPrize}
          tier={season.tier}
          rewardCatalog={rewardCatalog}
          tasksLeft={dailyGoal - dailyDone}
          teaser={landed || !tourStart ? null : seasonRewardName(tourStart.reward, rewardCatalog)}
          still={reduceMotion}
          onOpen={() => {
            const row = scrollToTier(nextPrize.tier);
            row?.querySelector(`[data-season-prizes="${nextPrize.lane}"]`)?.animate(
              [{ scale: 1 }, { scale: 1.14, offset: 0.4 }, { scale: 1 }],
              { duration: 480, delay: reduceMotion ? 0 : 320, easing: 'ease-out' },
            );
          }}
        />
      )}
    </div>,
    previewIn ?? document.body,
  );
}
