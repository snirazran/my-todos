'use client';

import { useRef, type ReactNode } from 'react';
import { Check, ChevronRight, Clock } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { useUIStore } from '@/lib/uiStore';
import { leapFocus } from '@/lib/plus/rewards';
import type { LeapBoardView } from '@/lib/leap/board';
import type { BonusRewards, LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { GiftImage, LivePack } from './moments/pieces';
import { leagueLocked, leagueName, leapChestState, leapLeft, leapPlusChestWaiting, leapTarget, tasksWord, weekdayOf } from './leapCopy';
import { useLeapClaim } from './useLeapClaim';

export const MEDAL_TONE = [
  'bg-[#ffc531] text-[#7a4b00] shadow-[inset_0_-2px_0_#e0a100]',
  'bg-[#d5dde6] text-[#4a5868] shadow-[inset_0_-2px_0_#aab6c3]',
  'bg-[#f2a66b] text-[#6e3611] shadow-[inset_0_-2px_0_#d07f40]',
];

function placeLine(view: LeapView, board: LeapBoardView) {
  if (!board.myHops) return 'Finish a task to get on the board';
  if (board.myRank === 1) return `You’re leading ${leagueName(view)}`;
  const ahead = [...(board.near ?? []), ...board.top]
    .filter((entry) => !entry.isMe && entry.hops > board.myHops)
    .sort((a, b) => a.hops - b.hops)[0];
  return ahead ? `${tasksWord(ahead.hops - board.myHops)} to catch ${ahead.frogName}` : leagueName(view);
}

function Place({ view, board }: { view: LeapView; board: LeapBoardView | null | undefined }) {
  const { daysLeft } = view.week;
  const placed = !!board && board.myHops > 0;
  return (
    <div className="flex items-center gap-3">
      <span className={cn('grid h-14 min-w-14 shrink-0 place-items-center rounded-[18px] px-2.5 text-[23px] font-bold tabular-nums tracking-tight',
        placed && board.myRank <= 3 ? MEDAL_TONE[board.myRank - 1] : 'bg-primary/[0.12] text-primary dark:bg-primary/20')}>
        {placed ? `#${board.myRank}` : <Icon name="leap" className="size-9" />}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[18px] font-bold leading-tight tracking-tight">{placed ? 'Your place' : 'This week'}</h2>
        <p className="mt-0.5 truncate text-[14px] font-semibold text-muted-foreground">{board === undefined ? ' ' : board ? placeLine(view, board) : leagueName(view)}</p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 self-start pt-1 text-[13px] font-semibold text-muted-foreground">
        <Clock aria-hidden className="size-3.5" strokeWidth={2.5} />
        {daysLeft <= 1 ? 'Last day' : `${daysLeft} days`}
      </span>
    </div>
  );
}

const ROW_PACK = 'h-[72px] w-[49px] narrow:h-[60px] narrow:w-[41px]';

function GiftRow({ onClick, label, view, rewards, plusRewards, children }: {
  onClick: () => void;
  label: string;
  view: LeapView;
  rewards: BonusRewards;
  plusRewards: BonusRewards;
  children: ReactNode;
}) {
  const pair = plusRewards.length > 0;
  return (
    <button type="button" onClick={onClick} aria-haspopup="dialog" aria-label={label}
      className="flex w-full items-center gap-3 rounded-2xl text-left focus-visible:outline-offset-4 active:opacity-80">
      <span className="min-w-0 flex-1">{children}</span>
      <span aria-hidden className={cn('flex shrink-0', pair ? 'w-[88px] narrow:w-[72px]' : 'w-[49px] narrow:w-[41px]')}>
        <LivePack view={view} rewards={rewards} className={cn(ROW_PACK, pair && '[rotate:-6deg]')} />
        {pair && <LivePack view={view} rewards={plusRewards} className={cn(ROW_PACK, '-ml-2.5 [rotate:6deg]')} />}
      </span>
      <span aria-hidden className="-ml-1 flex shrink-0 flex-col items-center gap-1">
        {pair && <Icon name="frogPlus" className="size-6" />}
        <ChevronRight className="size-4 text-muted-foreground/60" strokeWidth={3} />
      </span>
    </button>
  );
}

export function LeapWeekCard({ view, league, board, onGifts }: {
  view: LeapView;
  league: number;
  board: LeapBoardView | null | undefined;
  onGifts: () => void;
}) {
  const setPremiumModalOpen = useUIStore((state) => state.setPremiumModalOpen);
  const { claim, busy, error } = useLeapClaim();
  const ref = useRef<HTMLDivElement>(null);
  const { hops, chest, weekKey } = view.week;
  const entry = view.leagues[league];

  const state = leapChestState(view);
  const target = leapTarget(view);
  const left = leapLeft(view);
  const ready = state === 'ready' || state === 'plusReady';
  const waiting = leapPlusChestWaiting(view);
  return (
    <section aria-label="Your week" className="overflow-x-clip px-3 pb-1 pt-2">
      <Place view={view} board={board} />
      <div ref={ref} className="mt-4 flex min-h-14 flex-col justify-center">
        {league !== view.league ? (
          <GiftRow onClick={onGifts} label={`See the gifts in ${entry.label}`}
            view={view} rewards={entry.weekRewards} plusRewards={entry.plusWeekRewards}>
            <span className="block text-[15.5px] font-bold leading-tight">{entry.label} gifts</span>
            <span className="mt-1 block text-[14px] font-semibold text-muted-foreground">{leagueLocked(view, league) ? 'Unlock the league first' : `Finish ${tasksWord(entry.taskGoal)} a week`}</span>
          </GiftRow>
        ) : ready ? (
          <button type="button" disabled={busy} onClick={() => void claim({ source: ref.current })}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[17px] font-bold text-primary-foreground shadow-[0_4px_0_#2c511a] active:translate-y-0.5 active:shadow-none disabled:opacity-60">
            <GiftImage view={view} rewards={state === 'plusReady' ? chest.plusRewards : chest.rewards} className="-my-2 size-11 object-contain" />
            {busy ? 'Opening…' : state === 'plusReady' ? 'Open your Plus gift' : 'Open your weekly gift'}
          </button>
        ) : state === 'opened' ? (
          <div className="flex items-center gap-3">
            <Check aria-hidden strokeWidth={3.5} className="size-6 shrink-0 rounded-full bg-primary p-1 text-primary-foreground" />
            <p className="min-w-0 flex-1 text-[14.5px] font-semibold text-muted-foreground">
              Goal reached. Next gift from {weekdayOf(weekKey)}.
            </p>
            {waiting && (
              <PlusButton shape="small" title="One more" aria-label="Get one more gift with Plus" className="shrink-0"
                onClick={() => setPremiumModalOpen(true, 'leap_leagues', leapFocus(view, league))} />
            )}
          </div>
        ) : target > 0 ? (
          <GiftRow onClick={onGifts} label={`${tasksWord(left)} to this week’s gift. See the gifts`}
            view={view} rewards={chest.rewards} plusRewards={chest.plusRewards}>
            <span className="block text-[14.5px] font-semibold text-muted-foreground">
              <b className="font-bold text-foreground">{tasksWord(left)}</b> to your gift
            </span>
            <span className="mt-2 block h-3.5 overflow-hidden rounded-full bg-foreground/[0.09]"
              role="progressbar" aria-label="Weekly task goal" aria-valuemin={0} aria-valuemax={target}
              aria-valuenow={Math.min(hops, target)} aria-valuetext={`${hops} of ${target} tasks completed`}>
              <span className="block h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${Math.max(hops ? 7 : 0, Math.min(100, (hops / target) * 100))}%` }} />
            </span>
          </GiftRow>
        ) : (
          <p className="text-[14.5px] font-semibold text-muted-foreground">A new goal is coming soon.</p>
        )}
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-destructive">{error}</p>}
      </div>
    </section>
  );
}
