'use client';

import { useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { LeagueShowcase } from './LeagueShowcase';
import { LeapLeaguesSheet } from './LeapLeaguesSheet';
import useSWR from 'swr';
import { ChevronRight, History } from 'lucide-react';
import type { LeapBoardEntry, LeapBoardView } from '@/lib/leap/board';
import { LEAP_PLACE_DAILY_CAP, LEAP_PLACE_LAST } from '@/lib/leap/place';
import { FlyMark } from '@/components/ui/FlyAmount';
import { BuddyFrogFace, LeagueFrogFace } from '@/components/ui/BuddyBadge';
import { FrogVisit } from '@/components/ui/friends/FrogVisit';
import type { FrogRef } from '@/lib/friends/profile';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { warmPacks } from '@/lib/packs/packRenderer';
import { ROOM_FROG, ROOM_FROG_STYLE, SHEET_LINE, SHEET_LINE_STYLE } from '@/components/room/RoomPoster';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/Skeleton';
import type { LeapView } from '@/lib/leap/types';
import { LeapWorld, leapMood, type LeapMood } from './world/LeapWorld';
import { LeapWeekCard, MEDAL_TONE } from './LeapWeekCard';
import { LeapSandboxContext } from './useLeapClaim';
import {
  tasksWord,
  leagueName,
  leagueTitle,
  leapTarget,
  weekdayOf,
} from './leapCopy';
import { useLeapView } from './useLeapView';

type LeapBoardResponse = { board: LeapBoardView | null };

const boardFetcher = (url: string) =>
  fetch(url).then((res) => {
    if (!res.ok) throw new Error('Could not load the board');
    return res.json() as Promise<LeapBoardResponse>;
  });

function useLeapBoard() {
  const sandbox = useContext(LeapSandboxContext);
  return useSWR<LeapBoardResponse>('/api/leap/board?near=1', boardFetcher, {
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
  | { kind: 'row'; key: string; rank: number; name: string; indices?: LeapBoardView['faces'][number]; hops: number; isMe: boolean; frog?: FrogRef }
  | { kind: 'gap'; key: string }
  | { kind: 'ghost'; key: string; hops: number };

const PODIUM = 3;
const WHOLE = 6;

const placeOf = (board: LeapBoardView) => (board.myHops > 0 ? board.myRank : board.top.length + 1);

function frogRef(entry: Partial<LeapBoardEntry>): FrogRef | undefined {
  const { userId, friend, frogName = 'Frog', indices, isMe } = entry;
  return userId && !isMe ? { userId, friend, name: frogName, indices } : undefined;
}

function boardItems(
  board: LeapBoardView,
  myIndices: LeapBoardView['faces'][number] | undefined,
  all: boolean,
): BoardItem[] {
  const rank = placeOf(board);
  const whole = all || rank <= WHOLE;
  const others = board.top.filter((entry) => !entry.isMe && (whole || entry.rank <= PODIUM));
  const seen = new Set(others.map((entry) => entry.rank));
  const around = (board.myHops > 0 ? board.near ?? [] : []).filter((entry) =>
    !seen.has(entry.rank) && (whole ? entry.rank > board.top.length : entry.rank <= rank + 2));
  const me = { rank, frogName: 'You', indices: myIndices, hops: board.myHops, isMe: true };
  const rows = [...others, ...around, me].sort((a, b) => a.rank - b.rank || Number(b.isMe) - Number(a.isMe));
  const items: BoardItem[] = [];
  rows.forEach((entry, i) => {
    if (i && entry.rank > rows[i - 1].rank + 1) items.push({ kind: 'gap', key: `gap${entry.rank}` });
    items.push({
      kind: 'row', key: entry.isMe ? 'me' : `r${entry.rank}`, rank: entry.rank, name: entry.frogName,
      indices: entry.indices, hops: entry.hops, isMe: entry.isMe, frog: frogRef(entry),
    });
  });
  if (board.lastWeekHops && whole) {
    const ghostHops = board.lastWeekHops;
    const at = items.findIndex((item) => item.kind === 'row' && item.hops < ghostHops);
    items.splice(at < 0 ? items.length : at, 0, { kind: 'ghost', key: 'ghost', hops: ghostHops });
  }
  return items;
}

const ROW_END = '-ml-1.5 -mr-1 size-4 shrink-0 text-muted-foreground/50';

function LeagueRow({
  rank,
  name,
  indices,
  hops,
  isMe,
  goalMet,
  onOpen,
}: {
  rank: number;
  name: string;
  indices?: LeapBoardView['faces'][number];
  hops: number;
  isMe: boolean;
  goalMet: boolean;
  onOpen?: () => void;
}) {
  const Row = onOpen ? 'button' : 'div';
  return (
    <Row
      {...(onOpen && { type: 'button', onClick: onOpen, 'aria-label': `Visit ${name}, number ${rank}, ${tasksWord(hops)}` })}
      className={cn(
        'flex w-full items-center gap-3 px-4 py-1.5 text-left',
        onOpen && 'touch-manipulation transition-colors [-webkit-tap-highlight-color:transparent] active:bg-primary/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary [@media(hover:hover)]:hover:bg-primary/[0.06]',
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
      <LeagueFrogFace indices={indices} />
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
      {onOpen ? <ChevronRight aria-hidden className={ROW_END} strokeWidth={3} /> : <span aria-hidden className={ROW_END} />}
    </Row>
  );
}

function LastWeekRow({ indices, hops }: { indices?: LeapBoardView['faces'][number]; hops: number }) {
  return (
    <div className="flex items-center gap-3 px-4 py-1.5">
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
      <span aria-hidden className={ROW_END} />
    </div>
  );
}

function LeagueStandings({ view, board }: { view: LeapView; board: LeapBoardView | null | undefined }) {
  const wide = useLeapWide();
  const { indices } = useWardrobeIndices(true);
  const target = leapTarget(view);
  const [all, setAll] = useState(false);
  const [visit, setVisit] = useState<FrogRef | null>(null);

  if (board === undefined) return <StandingsSkeleton />;

  const items = board ? boardItems(board, indices, all) : [];
  const folded = !!board && !all && placeOf(board) > WHOLE;
  const alone = !!board && board.top.every((entry) => entry.isMe);

  return (
    <section aria-label={`${leagueTitle(leagueName(view))} standings`}>
      {board?.placePrizes && (
        <p className="mb-2 flex items-center justify-center gap-2 px-4 text-[14.5px] font-bold">
          <FlyMark size={26} />
          The top {LEAP_PLACE_LAST} win flies on {weekdayOf(view.week.weekKey)}
        </p>
      )}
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
                  onOpen={item.frog && (() => setVisit(item.frog!))}
                />
              </li>
            ) : item.kind === 'ghost' ? (
              <li key={item.key}>
                <LastWeekRow indices={indices} hops={item.hops} />
              </li>
            ) : (
              <li key={item.key} className="flex justify-center">
                {folded ? (
                  <button type="button" onClick={() => setAll(true)}
                    className="min-h-10 px-4 text-[13.5px] font-semibold text-muted-foreground">
                    Show the top {board?.top.length}
                  </button>
                ) : <span aria-hidden className="py-1 text-[15px] font-bold leading-none text-muted-foreground/50">···</span>}
              </li>
            ),
          )}
        </ol>
      ) : null}
      {!!board && !alone && (
        <p className="mt-2 text-balance px-4 text-center text-[13px] font-semibold text-muted-foreground">
          {board.placePrizes && 'Reach your weekly goal to win. '}Up to {LEAP_PLACE_DAILY_CAP} tasks a day count.
        </p>
      )}
      {(alone || !board) && (
        <p className="mt-3 flex items-center justify-center gap-2 text-center text-[13px] font-semibold text-muted-foreground">
          {board?.faces.length ? <CrowdFaces faces={board.faces} size={20} /> : null}
          {crowdLine(board, leagueName(view))}
        </p>
      )}
      <FrogVisit frog={visit} source="league" onClose={() => setVisit(null)} />
    </section>
  );
}

function useLeapWide() {
  return !useContext(LeapSandboxContext);
}

function LeapLayout({ mood, header, children }: { mood: LeapMood; header: ReactNode; children: ReactNode }) {
  const wide = useLeapWide();
  return (
    <div style={{ ...SHEET_LINE_STYLE, ...ROOM_FROG_STYLE }} className={cn('leap-stage', SHEET_LINE, wide && ROOM_FROG, wide && 'lg:mx-auto lg:grid lg:max-w-[68rem] lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8 lg:pb-16 lg:pt-24')}>
      <header className={cn('leap-pond', wide && 'lg:sticky lg:top-24 lg:overflow-hidden lg:rounded-[32px] lg:shadow-[0_18px_40px_-20px_rgba(4,24,40,0.55)]')}>
        <LeapWorld mood={mood} art="wide">
          <div className={cn('mx-auto flex w-full max-w-[36rem] flex-col pb-12 pt-[calc(1.25rem+env(safe-area-inset-top))]', wide && 'h-[calc(var(--sheet-line)+1.5rem)] md:pb-14 md:pt-24 lg:h-auto lg:pb-8 lg:pt-6')}>
            {header}
          </div>
        </LeapWorld>
      </header>
      <div className={cn('relative z-10 -mt-6 rounded-t-[28px] bg-background shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)]', wide && 'lg:mt-0 lg:overflow-hidden lg:rounded-[28px] lg:bg-card lg:shadow-none lg:ring-1 lg:ring-border')}>
        <div className={cn('mx-auto flex w-full max-w-[36rem] flex-col gap-4 px-3 pb-12 pt-3', wide && 'md:px-6 md:pb-16 lg:max-w-none lg:px-0 lg:pb-4 lg:pt-4')}>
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
        <div key={width} className="flex items-center gap-3 px-4 py-1.5">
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
        mood="morning"
        header={
          <div aria-hidden className="flex min-h-0 flex-1 flex-col motion-safe:animate-pulse">
            <div className="mx-auto mt-2 h-7 w-44 rounded-full bg-white/20" />
            <div className="mx-auto mt-2 h-4 w-52 rounded-full bg-white/15" />
            <div className="mx-auto mt-auto h-[196px] w-[240px] bg-white/15 [clip-path:ellipse(50%_18%_at_50%_70%)]" />
          </div>
        }
      >
        <div className={cn(wide && 'lg:px-4')}>
          <div className="px-3 pb-1 pt-2">
            <div className="flex items-center gap-3">
              <Skeleton className="size-14 rounded-[18px]" />
              <div className="flex-1">
                <Skeleton className="h-[18px] w-28 rounded-full" />
                <Skeleton className="mt-2 h-3.5 w-40 rounded-full" />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-4">
              <Skeleton className="h-3.5 flex-1 rounded-full" />
              <Skeleton className="size-12 rounded-2xl" />
            </div>
          </div>
        </div>
        <div className="mx-3 h-px bg-border/70" />
        <StandingsSkeleton />
      </LeapLayout>
    </div>
  );
}

export function LeapLeaguePage() {
  const wide = useLeapWide();
  const { data: view, error } = useLeapView();
  const [showGoals, setShowGoals] = useState<number | null>(null);
  const [browsing, setBrowsing] = useState<number | null>(null);
  const enabled = !!view?.enabled && !!view.leagues.length;
  const { data: boardData, error: boardError } = useLeapBoard();
  const board = boardError ? null : boardData?.board;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      warmPacks();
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
      mood={leapMood(browsing ?? view.league)}
      header={
        <LeagueShowcase key={view.league} view={view} onOpen={setShowGoals} onBrowse={setBrowsing} expanded={showGoals !== null} />
      }
    >
      <div className={cn(wide && 'lg:px-4')}>
        <LeapWeekCard view={view} league={browsing ?? view.league} board={board}
          onGifts={() => setShowGoals(browsing ?? view.league)} />
      </div>
      <div aria-hidden className="mx-3 h-px bg-border/70" />
      <LeagueStandings view={view} board={board} />
      <LeapLeaguesSheet view={view} open={showGoals !== null} focus={showGoals ?? view.league} onClose={() => setShowGoals(null)} />
    </LeapLayout>
  );
}
