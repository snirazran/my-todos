'use client';

import { leapFocus } from '@/lib/plus/rewards';
import { useContext, useEffect, useRef, type ReactNode } from 'react';
import useSWR from 'swr';
import {
  ArrowBigDown,
  ArrowBigUp,
  Check,
  ChevronRight,
  History,
  Clock,
  Lock,
  Play,
} from 'lucide-react';
import type { LeapBoardView } from '@/lib/leap/board';
import { Icon } from '@/components/ui/Icon';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { openShieldSheet } from '@/hooks/useShields';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { preloadGiftFile } from '@/lib/riveLoader';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';
import type { BonusRewards, LeapView } from '@/lib/leap/types';
import { LeapPondArt, usePreloadLeapPond } from './LeapPondArt';
import { LeapPrizeTile } from './LeapPrizeTile';
import { LeapSandboxContext, useLeapClaim } from './useLeapClaim';
import {
  habitsWord,
  leagueArt,
  leagueName,
  leagueTitle,
  leapCompeting,
  leapChestRewards,
  leapChestState,
  leapHasHabits,
  leapPlusChestWaiting,
  leapRepeating,
  leapRule,
  leapStatus,
  leapStayMark,
  leapTarget,
  nextLeagueName,
  weekdayOf,
  weekEndDay,
} from './leapCopy';
import { useLeapView } from './useLeapView';

function mergedChestRewards(rewards: BonusRewards): BonusRewards {
  const flies = rewards.reduce(
    (sum, reward) => (reward.type === 'FLIES' ? sum + Math.max(0, reward.amount ?? 0) : sum),
    0,
  );
  return [
    ...(flies > 0 ? [{ type: 'FLIES' as const, amount: flies }] : []),
    ...rewards.filter((reward) => reward.type !== 'FLIES'),
  ];
}

function nextChestDay(view: LeapView) {
  return weekdayOf(view.week.weekKey);
}

function chestPrizes(view: LeapView) {
  const merged = mergedChestRewards(leapChestRewards(view));
  return [
    ...merged.filter((reward) => reward.type !== 'FLIES'),
    ...merged.filter((reward) => reward.type === 'FLIES'),
  ].slice(0, 2);
}

function GiftReadyBanner({ view }: { view: LeapView }) {
  const { claim, busy, error } = useLeapClaim();
  const ref = useRef<HTMLDivElement | null>(null);
  const state = leapChestState(view);
  if (state !== 'ready' && state !== 'plusReady') return null;
  const plus = state === 'plusReady';
  return (
    <div
      ref={ref}
      className="flex items-center gap-3 rounded-[22px] bg-[#fff6dc] py-3 pl-3 pr-3 ring-1 ring-[#f2d27a] shadow-[0_3px_0_#efd389] dark:bg-amber-400/[0.1] dark:ring-amber-400/35 dark:shadow-[0_3px_0_rgba(180,120,20,0.4)] narrow:gap-2.5 narrow:pl-2.5"
    >
      <span className="flex shrink-0 items-center gap-1.5 pt-2.5">
        {chestPrizes(view).map((reward, index) => (
          <LeapPrizeTile
            key={index}
            reward={reward}
            view={view}
            size="md"
            offset={index}
            lane={plus ? 'plus' : 'free'}
            compact
            className={cn('w-12', index > 0 && 'narrow:hidden')}
          />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-black leading-tight text-[#5c3b00] dark:text-amber-50 narrow:text-[15px]">
          {plus ? 'Plus gift ready!' : 'Gift ready!'}
        </span>
        {error ? (
          <span role="alert" className="mt-0.5 block text-[12.5px] font-semibold leading-tight text-destructive">
            {error}
          </span>
        ) : (
          <span className="mt-0.5 block truncate text-[12.5px] font-bold leading-tight text-[#8a6413] dark:text-amber-200/75">
            {plus ? 'Your Plus perk' : 'Weekly goal hit'}
          </span>
        )}
      </span>
      <button
        type="button"
        onClick={() => void claim({ source: ref.current })}
        disabled={busy}
        className="h-11 shrink-0 touch-manipulation rounded-[14px] bg-primary px-5 text-[15px] font-black text-primary-foreground shadow-[0_3px_0_#34631f] transition-[transform,box-shadow] duration-100 ease-out active:translate-y-[3px] active:shadow-none disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 narrow:px-4"
      >
        {busy ? 'Opening…' : 'Open'}
      </button>
    </div>
  );
}

function LeapStatusRow({ view }: { view: LeapView }) {
  const startHintGuide = useUIStore((state) => state.startHintGuide);
  if (leapHasHabits(view) && leapCompeting(view)) return null;
  const state = leapChestState(view);
  if (state === 'ready' || state === 'plusReady' || state === 'opened') return null;
  const repeating = leapRepeating(view);
  return (
    <div className="flex items-center gap-3 rounded-[22px] bg-muted/60 px-4 py-3">
      <span className="min-w-0 flex-1 text-[14px] font-bold leading-snug text-foreground">{leapStatus(view)}</span>
      {!repeating && (
        <button
          type="button"
          onClick={() => startHintGuide('take-leap')}
          className="inline-flex h-9 shrink-0 touch-manipulation items-center gap-1.5 rounded-xl bg-primary px-3 text-[13px] font-black text-primary-foreground shadow-[0_3px_0_0_#34631f] transition-[transform,box-shadow] duration-150 active:translate-y-[2px] active:shadow-none"
        >
          <Play className="h-3 w-3 fill-current" />
          Show me
        </button>
      )}
    </div>
  );
}

function PromotionZone({ view, label }: { view: LeapView; label: string }) {
  const wide = useLeapWide();
  const setPremiumModalOpen = useUIStore((state) => state.setPremiumModalOpen);
  const state = leapChestState(view);
  const opened = state === 'opened';
  const won = opened || state === 'ready' || state === 'plusReady';
  const prizes = chestPrizes(view);
  const plusWaiting = leapPlusChestWaiting(view);
  const left = Math.max(0, leapTarget(view) - view.week.hops);
  if (!prizes.length) return <ZoneLine tone="up" label={label} />;

  const title = opened ? 'Gift opened' : won ? 'You crossed the line!' : 'Cross the line to win';
  const note = opened
    ? `Next gift ${nextChestDay(view)}`
    : won
      ? 'Open your gift above'
      : left > 0
        ? `${habitsWord(left)} to go`
        : 'Almost there';

  return (
    <div className={cn('relative mx-3 mb-3 mt-5 rounded-[22px] border-2 border-primary/30 bg-primary/[0.06] px-3 pb-3 pt-6 narrow:px-2.5', wide && 'md:mx-6 lg:mx-4')}>
      <span className="absolute -top-[13px] left-1/2 inline-flex h-6 -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-primary px-3 text-[12px] font-black uppercase tracking-[0.06em] text-primary-foreground shadow-[0_2px_0_#34631f]">
        <ArrowBigUp className="h-3.5 w-3.5 fill-current" strokeWidth={2} aria-hidden />
        {label}
        <ArrowBigUp className="h-3.5 w-3.5 fill-current" strokeWidth={2} aria-hidden />
      </span>
      <div className="flex items-center gap-3 narrow:gap-2">
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-black leading-tight text-foreground narrow:text-[14.5px]">{title}</span>
          <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-muted-foreground">{note}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2 pt-2.5 narrow:gap-1.5">
          {prizes.map((reward, index) => (
            <LeapPrizeTile key={index} reward={reward} view={view} size="md" offset={index} compact done={won} className="narrow:w-12" />
          ))}
        </span>
      </div>
      {plusWaiting && (
        <button
          type="button"
          onClick={() => setPremiumModalOpen(true, 'leap_leagues', leapFocus(view))}
          className={cn(
            'mt-2.5 inline-flex h-8 touch-manipulation items-center gap-1 rounded-full pl-1 pr-2.5 text-[12.5px] font-black leading-none transition-transform duration-150 ease-out active:scale-[0.97]',
            'plus-club',
          )}
        >
          <Icon name="frogPlus" label="Plus" className="h-6 w-6 shrink-0" />
          Your Plus gift is waiting
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" strokeWidth={3} aria-hidden />
        </button>
      )}
    </div>
  );
}

type LeapBoardResponse = { board: LeapBoardView | null };

const boardFetcher = (url: string) =>
  fetch(url).then((res) => {
    if (!res.ok) throw new Error('Could not load the board');
    return res.json() as Promise<LeapBoardResponse>;
  });

function useLeapBoard() {
  const sandbox = useContext(LeapSandboxContext);
  return useSWR<LeapBoardResponse>('/api/leap/board', boardFetcher, {
    revalidateOnFocus: false,
    refreshInterval: sandbox ? 0 : 60_000,
  });
}

function CrowdFaces({ faces, size = 26 }: { faces: LeapBoardView['faces']; size?: number }) {
  if (!faces.length) return null;
  return (
    <span className="flex shrink-0 items-center">
      {faces.map((indices, i) => (
        <span key={i} className={cn('relative', i > 0 && '-ml-2.5')} style={{ zIndex: faces.length - i }}>
          <BuddyFrogFace indices={indices} size={size} className="ring-2 ring-card" />
        </span>
      ))}
    </span>
  );
}

function crowdLine(board: LeapBoardView | null | undefined, league: string) {
  if (!board) return `Leaping in ${league}`;
  if (board.total !== null) {
    return `${board.total.toLocaleString()} frogs leaping in ${league}`;
  }
  const others = board.top.filter((entry) => !entry.isMe).map((entry) => entry.frogName);
  if (!others.length) {
    return board.myHops > 0 ? `You’re leading ${league}` : `Be the first frog leaping in ${league}`;
  }
  if (others.length === 1) return `${others[0]} is leaping with you`;
  if (others.length === 2) return `${others[0]} and ${others[1]} are leaping with you`;
  return `${others[0]}, ${others[1]} and others are leaping`;
}

type BoardItem =
  | { kind: 'row'; key: string; rank: number; name: string; indices?: LeapBoardView['faces'][number]; hops: number; isMe: boolean }
  | { kind: 'gap'; key: string }
  | { kind: 'ghost'; key: string; hops: number }
  | { kind: 'line'; key: string; tone: 'up' | 'down'; label: string };

function boardItems(
  board: LeapBoardView,
  myIndices: LeapBoardView['faces'][number] | undefined,
  lines: Array<{ tone: 'up' | 'down'; at: number; label: string }>,
): BoardItem[] {
  const items: BoardItem[] = board.top.map((entry) => ({
    kind: 'row',
    key: `r${entry.rank}`,
    rank: entry.rank,
    name: entry.frogName,
    indices: entry.isMe ? myIndices : entry.indices,
    hops: entry.hops,
    isMe: entry.isMe,
  }));
  if (!board.top.some((entry) => entry.isMe)) {
    const rank = board.myHops > 0 ? board.myRank : board.top.length + 1;
    if (rank > board.top.length + 1) items.push({ kind: 'gap', key: 'gap' });
    items.push({ kind: 'row', key: 'me', rank, name: 'You', indices: myIndices, hops: board.myHops, isMe: true });
  }
  if (board.lastWeekHops) {
    const ghostHops = board.lastWeekHops;
    const at = items.findIndex((item) => item.kind === 'row' && item.hops < ghostHops);
    items.splice(at < 0 ? items.length : at, 0, { kind: 'ghost', key: 'ghost', hops: ghostHops });
  }
  lines
    .slice()
    // Markers sharing a gap are inserted in order before the same lower score.
    .sort((a, b) => b.at - a.at)
    .forEach((line) => {
      let index = items.findIndex((item) => (item.kind === 'row' || item.kind === 'ghost') && item.hops < line.at);
      if (index < 0) index = items.length;
      else if (index > 0 && items[index - 1].kind === 'gap') index -= 1;
      items.splice(index, 0, { kind: 'line', key: `l-${line.tone}`, tone: line.tone, label: line.label });
    });
  return items;
}

const MEDAL_TONE = [
  'bg-[#ffc531] text-[#7a4b00] shadow-[inset_0_-2px_0_#e0a100]',
  'bg-[#d5dde6] text-[#4a5868] shadow-[inset_0_-2px_0_#aab6c3]',
  'bg-[#f2a66b] text-[#6e3611] shadow-[inset_0_-2px_0_#d07f40]',
];

function LeagueRow({
  rank,
  name,
  indices,
  hops,
  isMe,
  promoted,
}: {
  rank: number;
  name: string;
  indices?: LeapBoardView['faces'][number];
  hops: number;
  isMe: boolean;
  promoted: boolean;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 px-4 py-2.5',
        isMe && 'bg-primary/[0.09] dark:bg-primary/[0.16]',
      )}
    >
      <span className="grid w-7 shrink-0 place-items-center">
        {rank <= 3 ? (
          <span className={cn('grid h-7 w-7 place-items-center rounded-full text-[13px] font-black tabular-nums', MEDAL_TONE[rank - 1])}>
            {rank}
          </span>
        ) : (
          <span
            className={cn(
              'text-[15px] font-black tabular-nums',
              promoted ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            {rank}
          </span>
        )}
      </span>
      <BuddyFrogFace indices={indices} size={44} zoom={1.9} centerY={0.54} className="bg-[radial-gradient(circle_at_50%_30%,#eaf6e4,#c9e3c0)] ring-2 ring-background dark:bg-[radial-gradient(circle_at_50%_30%,#2f4a33,#1f3324)]" />
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-[15.5px] font-bold',
          isMe ? 'text-primary' : 'text-foreground',
        )}
      >
        {isMe ? 'You' : name}
      </span>
      <span
        className={cn(
          'shrink-0 text-[14px] font-black tabular-nums',
          isMe ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        {hops} {hops === 1 ? 'habit' : 'habits'}
      </span>
    </div>
  );
}

function LastWeekRow({ indices, hops }: { indices?: LeapBoardView['faces'][number]; hops: number }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <span aria-hidden className="grid w-7 shrink-0 place-items-center text-muted-foreground/60">
        <History className="h-4 w-4" strokeWidth={2.5} />
      </span>
      <span aria-hidden className="rounded-full border-2 border-dashed border-muted-foreground/35 p-[2px]">
        <BuddyFrogFace indices={indices} size={38} zoom={1.9} centerY={0.54} className="bg-muted opacity-55 grayscale" />
      </span>
      <span className="min-w-0 flex-1 truncate text-[15.5px] font-bold text-muted-foreground">
        You last week
      </span>
      <span className="shrink-0 text-[14px] font-black tabular-nums text-muted-foreground/70">
        {hops} {hops === 1 ? 'habit' : 'habits'}
      </span>
    </div>
  );
}

function ZoneLine({ tone, label }: { tone: 'up' | 'down'; label: string }) {
  const up = tone === 'up';
  const Arrow = up ? ArrowBigUp : ArrowBigDown;
  return (
    <div className="flex items-center gap-2 px-4 py-3">
      <span aria-hidden className={cn('flex-1 border-t-2 border-dashed', up ? 'border-primary/35' : 'border-rose-400/45')} />
      <span
        className={cn(
          'inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-3 text-[12px] font-black uppercase tracking-[0.06em] text-white',
          up ? 'bg-primary shadow-[0_2px_0_#34631f]' : 'bg-rose-500 shadow-[0_2px_0_#9f1239]',
        )}
      >
        <Arrow className="h-3.5 w-3.5 fill-current" strokeWidth={2} aria-hidden />
        {label}
        <Arrow className="h-3.5 w-3.5 fill-current" strokeWidth={2} aria-hidden />
      </span>
      <span aria-hidden className={cn('flex-1 border-t-2 border-dashed', up ? 'border-primary/35' : 'border-rose-400/45')} />
    </div>
  );
}

function LeagueStandings({ view, board }: { view: LeapView; board: LeapBoardView | null | undefined }) {
  const wide = useLeapWide();
  const { indices } = useWardrobeIndices(true);
  const competing = leapHasHabits(view) && leapCompeting(view);
  const target = competing ? leapTarget(view) : 0;
  const stay = competing ? leapStayMark(view) : undefined;
  const next = nextLeagueName(view);
  const lines: Array<{ tone: 'up' | 'down'; at: number; label: string }> = [];
  if (target > 0) lines.push({ tone: 'up', at: target, label: next ? 'Promotion zone' : 'Top prize zone' });
  if (stay && view.league > 0) lines.push({ tone: 'down', at: stay, label: 'Demotion zone' });

  if (board === undefined) {
    return (
      <div aria-busy="true" className="-mx-3 md:-mx-6">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center gap-3 px-4 py-2.5">
            <span className="h-7 w-7 animate-pulse rounded-full bg-muted" />
            <span className="h-11 w-11 animate-pulse rounded-full bg-muted" />
            <span className="h-3.5 w-28 animate-pulse rounded-full bg-muted" />
          </div>
        ))}
      </div>
    );
  }

  const items = board ? boardItems(board, indices, lines) : [];
  const alone = !!board && board.top.every((entry) => entry.isMe);

  return (
    <section aria-label={`${leagueTitle(leagueName(view))} standings`}>
      {items.length ? (
        <ol className={cn('-mx-3', wide && 'md:-mx-6 lg:mx-0')}>
          {items.map((item) =>
            item.kind === 'row' ? (
              <li key={item.key} aria-current={item.isMe ? 'true' : undefined}>
                <LeagueRow
                  rank={item.rank}
                  name={item.name}
                  indices={item.indices}
                  hops={item.hops}
                  isMe={item.isMe}
                  promoted={target > 0 && item.hops >= target}
                />
              </li>
            ) : item.kind === 'ghost' ? (
              <li key={item.key}>
                <LastWeekRow indices={indices} hops={item.hops} />
              </li>
            ) : item.kind === 'gap' ? (
              <li key={item.key} aria-hidden className="py-1 text-center text-[15px] font-black leading-none text-muted-foreground/50">
                ···
              </li>
            ) : (
              <li key={item.key}>
                {item.tone === 'up' ? (
                  <PromotionZone view={view} label={item.label} />
                ) : (
                  <ZoneLine tone={item.tone} label={item.label} />
                )}
              </li>
            ),
          )}
        </ol>
      ) : null}
      {(alone || !board) && (
        <p className="mt-3 flex items-center justify-center gap-2 text-center text-[13px] font-semibold text-muted-foreground">
          {board?.faces.length ? <CrowdFaces faces={board.faces} size={20} /> : null}
          {crowdLine(board, leagueName(view))}
        </p>
      )}
    </section>
  );
}

const ROW_ART = 'clamp(100px, 30cqi, 132px)';
const SIDE_ART = 'clamp(66px, 21cqi, 92px)';

function useDragScroll(ref: { current: HTMLDivElement | null }) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let startX = 0;
    let startScroll = 0;
    let dragging = false;
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      dragging = true;
      startX = event.clientX;
      startScroll = el.scrollLeft;
      el.style.scrollSnapType = 'none';
      el.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (!dragging) return;
      el.scrollLeft = startScroll - (event.clientX - startX);
    };
    const onUp = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
      el.style.scrollSnapType = '';
    };
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      if (el.scrollWidth <= el.clientWidth) return;
      event.preventDefault();
      el.scrollBy({ left: event.deltaY, behavior: 'smooth' });
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
    };
  }, [ref]);
}

function LeagueBadgeRow({ view }: { view: LeapView }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const best = Math.max(view.bestLeague, view.league);
  useDragScroll(ref);

  useEffect(() => {
    const el = ref.current;
    const current = el?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!el || !current) return;
    el.scrollLeft = current.offsetLeft + current.offsetWidth / 2 - el.clientWidth / 2;
  }, [view.league]);

  return (
    <div className="[container-type:inline-size]">
      <div
        ref={ref}
        className="no-scrollbar -mb-8 -mt-3 cursor-grab snap-x snap-proximity overflow-x-auto overscroll-x-contain pb-8 pt-3 active:cursor-grabbing"
      >
        <ol
          className="flex w-max items-end gap-3"
          style={{ paddingInline: `calc(50cqi - ${ROW_ART} / 2)` }}
        >
          {view.leagues.map((league, index) => {
            const current = index === view.league;
            const locked = index > best;
            const state = current ? 'your league' : index < view.league ? 'passed' : locked ? 'locked' : 'reached before';
            return (
              <li
                key={index}
                aria-current={current ? 'true' : undefined}
                aria-label={`${leagueTitle(league.label)}, ${state}`}
                className={cn('relative shrink-0 snap-center select-none', !current && 'pb-3')}
              >
                {current && (
                  <span aria-hidden className="pointer-events-none absolute inset-x-[4%] bottom-[-7%] h-[32%]">
                    <span className="leap-pad-ripple absolute inset-0 rounded-[50%] border-2 border-white/45" />
                    <span className="leap-pad-ripple absolute inset-0 rounded-[50%] border-2 border-white/45 [animation-delay:-1.8s]" />
                  </span>
                )}
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute inset-x-[14%] h-[20%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(3,38,48,0.55),rgba(3,38,48,0))]',
                    current ? 'leap-pad-shadow bottom-[-5%]' : 'bottom-[calc(0.75rem-5%)]',
                    locked && 'opacity-50',
                  )}
                />
                <span className={cn('relative block', current && 'leap-pond-bob')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={leagueArt(index)}
                    alt=""
                    draggable={false}
                    className={cn(
                      'pointer-events-none block max-w-none',
                      locked && 'opacity-60 brightness-[1.3] contrast-[0.7] grayscale',
                    )}
                    width={500}
                    height={430}
                    decoding="async"
                    style={{ width: current ? ROW_ART : SIDE_ART, height: 'auto' }}
                  />
                  {locked && (
                    <span className="absolute bottom-0.5 right-0 grid h-6 w-6 place-items-center rounded-full bg-white text-[#24505c] shadow-[0_2px_0_rgba(4,24,40,0.35)]">
                      <Lock className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function StatCell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 px-2 py-2.5">
      <span className="text-[11px] font-black uppercase tracking-[0.08em] text-white/70">{label}</span>
      <span className="inline-flex items-center gap-1.5 text-[16px] font-black tabular-nums leading-none text-white">{children}</span>
    </div>
  );
}

function useLeapWide() {
  return !useContext(LeapSandboxContext);
}

function LeapLayout({ header, children }: { header: ReactNode; children: ReactNode }) {
  usePreloadLeapPond();
  const wide = useLeapWide();
  return (
    <div className={cn('leap-stage', wide && 'lg:mx-auto lg:grid lg:max-w-[68rem] lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8 lg:pb-16 lg:pt-24')}>
      <header className={cn('leap-pond relative isolate overflow-hidden ', wide && 'lg:sticky lg:top-24 lg:rounded-[32px] lg:shadow-[0_18px_40px_-20px_rgba(4,24,40,0.55)]')}>
        <LeapPondArt className="-z-10" />
        <div className={cn('mx-auto w-full max-w-[36rem] pb-11 pt-[calc(1rem+env(safe-area-inset-top))]', wide && 'md:pb-14 md:pt-24 lg:pb-8 lg:pt-8')}>
          {header}
        </div>
      </header>
      <div className={cn('relative z-10 -mt-6 rounded-t-[28px] bg-background shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)]', wide && 'lg:mt-0 lg:overflow-hidden lg:rounded-[28px] lg:bg-card lg:shadow-none lg:ring-1 lg:ring-border')}>
        <div className={cn('mx-auto flex w-full max-w-[36rem] flex-col gap-4 px-3 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-3', wide && 'md:px-6 md:pb-16 lg:max-w-none lg:px-0 lg:pb-4 lg:pt-4')}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function LeapPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your league">
      <LeapLayout
        header={
          <>
            <div className="[container-type:inline-size]">
              <div className="flex items-end justify-center gap-3 pt-3">
                <span className="mb-3 aspect-[500/430] animate-pulse bg-white/15" style={{ width: SIDE_ART, clipPath: 'ellipse(36% 28% at 50% 72%)' }} />
                <span className="aspect-[500/430] animate-pulse bg-white/20" style={{ width: ROW_ART, clipPath: 'ellipse(36% 28% at 50% 72%)' }} />
                <span className="mb-3 aspect-[500/430] animate-pulse bg-white/15" style={{ width: SIDE_ART, clipPath: 'ellipse(36% 28% at 50% 72%)' }} />
              </div>
            </div>
            <div className="mt-2 flex flex-col items-center px-5">
              <span className="mt-1.5 h-6 w-48 animate-pulse rounded-full bg-white/25" />
              <span className="mt-2.5 h-3.5 w-64 max-w-full animate-pulse rounded-full bg-white/15" />
              <span className="mt-4 h-[62px] w-full max-w-[21rem] rounded-2xl bg-[rgba(6,44,56,0.34)] ring-1 ring-white/20" />
            </div>
          </>
        }
      >
        <div className="flex flex-col">
          <span className="mx-auto my-2 h-4 w-40 animate-pulse rounded-full bg-muted" />
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="flex items-center gap-3 px-1 py-2.5 lg:px-4">
              <span className="h-7 w-7 animate-pulse rounded-full bg-muted" />
              <span className="h-11 w-11 animate-pulse rounded-full bg-muted" />
              <span className="h-3.5 w-28 animate-pulse rounded-full bg-muted" />
              <span className="ml-auto h-3.5 w-14 animate-pulse rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </LeapLayout>
    </div>
  );
}

export function LeapLeaguePage() {
  const wide = useLeapWide();
  const { data: view, error } = useLeapView();
  const enabled = !!view?.enabled && !!view.leagues.length;
  const { data: boardData, error: boardError } = useLeapBoard();
  const board = boardError ? null : boardData?.board;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void preloadGiftFile();
    }, 600);
    return () => window.clearTimeout(timer);
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-[28rem] px-6 pt-[calc(6rem+env(safe-area-inset-top))] text-center">
        <h1 className="text-[22px] font-black tracking-tight text-foreground">Couldn’t load your league</h1>
        <p className="mt-2 text-[14px] font-semibold text-muted-foreground">Check your connection and open this page again.</p>
      </div>
    );
  }
  if (!view) return <LeapPageSkeleton />;
  if (!enabled) {
    return (
      <div className="mx-auto max-w-[28rem] px-6 pt-[calc(6rem+env(safe-area-inset-top))] text-center">
        <h1 className="text-[22px] font-black tracking-tight text-foreground">Weekly Leap is resting</h1>
        <p className="mt-2 text-[14px] font-semibold text-muted-foreground">Your league will be back soon.</p>
      </div>
    );
  }

  const competing = leapHasHabits(view) && leapCompeting(view);
  const target = leapTarget(view);

  return (
    <LeapLayout
      header={
        <>
          <LeagueBadgeRow view={view} />
          <div className="mt-2 px-5 text-center">
            <h1 className="text-[27px] font-black leading-tight tracking-tight text-white [text-shadow:0_2px_0_rgba(6,38,48,0.25)]">
              {leagueTitle(leagueName(view))}
            </h1>
            <p className="mx-auto mt-0.5 max-w-[22rem] text-balance text-[14.5px] font-semibold leading-snug text-white/85">
              {leapRule(view)}
            </p>
            <div className="mx-auto mt-4 grid max-w-[21rem] grid-cols-2 divide-x divide-white/20 rounded-2xl bg-[rgba(6,44,56,0.34)] ring-1 ring-white/20 backdrop-blur-[3px]">
              <StatCell label="Time left">
                <Clock className="h-4 w-4 text-[#ffd76a]" strokeWidth={3} />
                {view.week.daysLeft <= 1 ? 'Last day' : `${view.week.daysLeft} days`}
              </StatCell>
              <StatCell label="This week">
                {competing && target > 0 ? `${view.week.hops} / ${habitsWord(target)}` : habitsWord(view.week.hops)}
              </StatCell>
            </div>
            {view.shields.count > 0 && (
              <div className="mt-3 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => openShieldSheet(null, 'leap')}
                  aria-label={`${view.shields.count} Lily ${view.shields.count === 1 ? 'Pad' : 'Pads'}`}
                  className="inline-flex h-8 touch-manipulation items-center gap-1 rounded-full bg-white/[0.16] pl-0.5 pr-3 text-[12.5px] font-black tabular-nums text-white ring-1 ring-white/15 transition-transform duration-150 ease-out active:scale-95"
                >
                  <Icon name="lilyPad" className="h-7 w-7" />
                  {view.shields.count}
                </button>
              </div>
            )}
          </div>
        </>
      }
    >
          <div className={cn('flex flex-col gap-4 empty:hidden', wide && 'lg:px-4')}>
            <GiftReadyBanner view={view} />
            <LeapStatusRow view={view} />
          </div>
          <LeagueStandings view={view} board={board} />
    </LeapLayout>
  );
}
