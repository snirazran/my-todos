'use client';

import { leapFocus } from '@/lib/plus/rewards';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { LeagueShowcase } from './LeagueShowcase';
import { LeapLeaguesSheet } from './LeapLeaguesSheet';
import { LeagueWeeks, LeapTaskTrail } from './LeapTaskTrail';
import useSWR from 'swr';
import {
  Check,
  History,
  Clock,
} from 'lucide-react';
import type { LeapBoardView } from '@/lib/leap/board';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { preloadGiftFile } from '@/lib/riveLoader';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/Skeleton';
import type { LeapView } from '@/lib/leap/types';
import { LeapPondArt, usePreloadLeapPond } from './LeapPondArt';
import { LeapChestLanes } from './LeapChestLanes';
import { LeapSandboxContext, useLeapClaim } from './useLeapClaim';
import {
  tasksWord,
  leagueName,
  leagueTitle,
  leapChestState,
  leapTarget,
  leapLeft,
  weekdayOf,
} from './leapCopy';
import { useLeapView } from './useLeapView';

function WeeklyGifts({ view }: { view: LeapView }) {
  const setPremiumModalOpen = useUIStore((state) => state.setPremiumModalOpen);
  const { claim, busy, error } = useLeapClaim();
  const ref = useRef<HTMLDivElement>(null);
  const state = leapChestState(view);
  return (
    <section aria-label="Weekly gifts" ref={ref} className="flex flex-col gap-2">
      <LeapChestLanes
        compactOffer
        view={view}
        onPlus={() => setPremiumModalOpen(true, 'leap_leagues', leapFocus(view))}
        action={
          <button type="button" disabled={busy} onClick={() => void claim({ source: ref.current })}
            className="h-11 shrink-0 rounded-[14px] bg-amber-300 px-4 text-sm font-black text-amber-950 shadow-[0_3px_0_#cf8419] active:translate-y-0.5 active:shadow-none disabled:opacity-60 narrow:px-3">
            {busy ? 'Opening…' : 'Open gift'}
          </button>
        }
      />
      {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
      {state === 'opened' && (
        <p className="text-center text-xs font-semibold text-muted-foreground">
          Next gift on {weekdayOf(view.week.weekKey)}
        </p>
      )}
    </section>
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
  | { kind: 'line'; key: string; label: string };

function boardItems(
  board: LeapBoardView,
  myIndices: LeapBoardView['faces'][number] | undefined,
  target: number,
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
  if (target > 0) {
    let index = items.findIndex((item) => (item.kind === 'row' || item.kind === 'ghost') && item.hops < target);
    if (index < 0) index = items.length;
    else if (index > 0 && items[index - 1].kind === 'gap') index -= 1;
    items.splice(index, 0, { kind: 'line', key: 'gift', label: `Weekly goal · ${tasksWord(target)}` });
  }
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
  goalMet,
}: {
  rank: number;
  name: string;
  indices?: LeapBoardView['faces'][number];
  hops: number;
  isMe: boolean;
  goalMet: boolean;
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
              goalMet ? 'text-primary' : 'text-muted-foreground',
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
        {tasksWord(hops)}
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
        {tasksWord(hops)}
      </span>
    </div>
  );
}

function GiftLine({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 px-4 py-3">
      <span aria-hidden className="flex-1 border-t-2 border-dashed border-primary/35" />
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-bold text-primary">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/LilyPad.svg" alt="" className="size-8" />
        {label}
      </span>
      <span aria-hidden className="flex-1 border-t-2 border-dashed border-primary/35" />
    </div>
  );
}

function LeagueStandings({ view, board }: { view: LeapView; board: LeapBoardView | null | undefined }) {
  const wide = useLeapWide();
  const { indices } = useWardrobeIndices(true);
  const target = leapTarget(view);

  if (board === undefined) return <StandingsSkeleton />;

  const items = board ? boardItems(board, indices, target) : [];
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
                  goalMet={target > 0 && item.hops >= target}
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
                <GiftLine label={item.label} />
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

function TaskTrail({ view }: { view: LeapView }) {
  const { hops, daysLeft, leap } = view.week;
  const target = leapTarget(view);
  const goal = !target ? 'A new weekly goal is coming soon'
    : leap.reached ? 'Weekly goal complete!'
    : `${tasksWord(leapLeft(view))} to unlock your gift`;

  return (
    <div className="mx-auto mt-2 max-w-[23rem] text-white">
      <h2 aria-live="polite" className="text-balance text-center text-xl font-bold leading-tight tracking-tight narrow:text-lg">
        {goal}
      </h2>
      <div className="mt-4 flex items-center justify-between gap-2 text-sm font-bold tabular-nums">
        <span>
          {!target || leap.reached ? `${tasksWord(hops)} this week` : `${hops} of ${tasksWord(target)}`}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[13px]">
          <Clock className="size-4 text-[#ffda77]" strokeWidth={2.75} />
          {daysLeft <= 1 ? 'Last day' : `${daysLeft} days left`}
        </span>
      </div>
      {target > 0 && (
        <>
          <LeapTaskTrail score={hops} target={target} reached={leap.reached} />
          <LeagueWeeks view={view} pond />
        </>
      )}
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
        <LeapPondArt shade="marsh" className="-z-20" />
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,#00475015,#06455199_22%,#043a3fc4_47%,#053837aa_72%,#0d474055)]" />
        <div className={cn('mx-auto w-full max-w-[36rem] pb-12 pt-[calc(0.5rem+env(safe-area-inset-top))]', wide && 'md:pb-14 md:pt-20 lg:pb-8 lg:pt-5')}>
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

function StandingsSkeleton() {
  const wide = useLeapWide();
  return (
    <div aria-busy="true" className={cn('-mx-3 [&_.skeleton]:bg-foreground/[0.08] dark:[&_.skeleton]:bg-foreground/10', wide && 'md:-mx-6 lg:mx-0')}>
      {['w-24', 'w-32', 'w-20', 'w-28'].map((width) => (
        <div key={width} className="flex items-center gap-3 px-4 py-2.5">
          <Skeleton className="size-7 shrink-0 rounded-full" />
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <Skeleton className={cn('h-3.5 rounded-full', width)} />
          <Skeleton className="ml-auto h-3.5 w-14 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function LeapPageSkeleton() {
  const wide = useLeapWide();
  return (
    <div role="status" aria-busy="true" className="[&_.skeleton]:bg-foreground/[0.08] dark:[&_.skeleton]:bg-foreground/10">
      <span className="sr-only">Loading your league</span>
      <LeapLayout
        header={
          <div aria-hidden className="px-5 motion-safe:animate-pulse">
            <div className="mx-auto h-[142px] w-[164px] bg-white/20 [clip-path:ellipse(36%_28%_at_50%_62%)]" />
            <div className="mx-auto mt-2 h-11 w-48 rounded-full bg-white/20" />
            <div className="mx-auto mt-3 max-w-[23rem]">
              <div className="flex h-[25px] items-center justify-center narrow:h-7">
                <div className="h-5 w-56 max-w-full rounded-full bg-white/25" />
              </div>
              <div className="mt-4 flex h-5 items-center justify-between">
                <div className="h-3.5 w-20 rounded-full bg-white/20" />
                <div className="h-3.5 w-24 rounded-full bg-white/20" />
              </div>
              <div className="mx-4 mt-4 h-3 rounded-full bg-white/20" />
              <div className="mx-auto mt-5 flex h-5 w-3/4 items-center gap-2">
                <div className="size-5 rounded-full bg-white/20" />
                <div className="h-3 flex-1 rounded-full bg-white/20" />
              </div>
            </div>
          </div>
        }
      >
        <div className={cn('flex flex-col gap-2', wide && 'lg:px-4')}>
          <div className="rounded-[18px] bg-primary/[0.065] px-4 py-3 narrow:px-3">
            <Skeleton className="my-0.5 h-[15px] w-24 rounded-full" />
            <div className="mt-1 flex h-11 items-center gap-2">
              <Skeleton className="size-10 rounded-xl" />
              <Skeleton className="h-3 w-1/4 rounded-full" />
              <Skeleton className="ml-3 size-10 rounded-full" />
              <Skeleton className="h-3 w-1/5 rounded-full" />
            </div>
            <Skeleton className="mt-1.5 h-3.5 w-3/5 rounded-full" />
          </div>
          <Skeleton className="h-[52px] w-full rounded-2xl" />
        </div>
        <div className={cn('flex items-center justify-between border-t border-border/60 px-2 pt-4', wide && 'lg:mx-4')}>
          <Skeleton className="my-1 h-[18px] w-36 rounded-full" />
          <Skeleton className="h-3.5 w-16 rounded-full" />
        </div>
        <StandingsSkeleton />
      </LeapLayout>
    </div>
  );
}

export function LeapLeaguePage() {
  const wide = useLeapWide();
  const { data: view, error } = useLeapView();
  const [showGoals, setShowGoals] = useState<number | null>(null);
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

  return (
    <LeapLayout
      header={
        <>
          <LeagueShowcase key={view.league} view={view} onOpen={setShowGoals} expanded={showGoals !== null} />
          <div className="px-5">
            <TaskTrail view={view} />
          </div>
        </>
      }
    >
      <div className={cn('flex flex-col gap-4 empty:hidden', wide && 'lg:px-4')}>
        <WeeklyGifts view={view} />
      </div>
      <div className={cn('flex items-center justify-between gap-2 border-t border-border/60 px-2 pt-4', wide && 'lg:mx-4')}>
        <h2 className="text-[17px] font-black tracking-tight">League standings</h2>
        {board && board.myHops > 0 && <span className="text-sm font-bold text-primary">Rank #{board.myRank}</span>}
      </div>
      <LeagueStandings view={view} board={board} />
      <LeapLeaguesSheet view={view} open={showGoals !== null} focus={showGoals ?? view.league} onClose={() => setShowGoals(null)} />
    </LeapLayout>
  );
}
