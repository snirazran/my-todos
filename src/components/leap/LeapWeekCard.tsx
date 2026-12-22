'use client';

import { useRef, type ReactNode } from 'react';
import { Check, Clock } from 'lucide-react';
import { FlyIcon, RewardFly } from '@/components/ui/FlyAmount';
import { Icon } from '@/components/ui/Icon';
import { useUIStore } from '@/lib/uiStore';
import { leapFocus } from '@/lib/plus/rewards';
import type { BonusRewards, LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { LeapPrizeTile } from './LeapPrizeTile';
import { GiftImage, rewardLabel } from './moments/pieces';
import { leapChestState, leapLeft, leapPlusChestWaiting, leapTarget, tasksWord, weekdayOf } from './leapCopy';
import { useLeapClaim } from './useLeapClaim';

function Prizes({ view, rewards, small = false }: { view: LeapView; rewards: BonusRewards; small?: boolean }) {
  const ordered = [...rewards].sort((a, b) => Number(a.type === 'FLIES') - Number(b.type === 'FLIES'));
  return (
    <ul className={cn('flex', small ? 'flex-wrap gap-x-2.5' : 'mt-3 gap-2')}>
      {ordered.map((reward, i) => (
        <li key={i} className={cn('flex min-w-0 items-center',
          small ? 'gap-1 whitespace-nowrap text-[13px] font-bold' : 'flex-1 flex-col gap-1 rounded-2xl bg-foreground/[0.045] px-1 pb-2 pt-2.5 text-center text-[12.5px] font-bold leading-tight dark:bg-white/[0.06]')}>
          <span aria-hidden className={cn('grid shrink-0 place-items-center', small ? 'size-6' : 'size-12')}>
            {reward.type === 'FLIES' ? small ? <FlyIcon textPx={15} /> : <RewardFly size={56} className="size-full -translate-y-1" />
              : reward.type === 'BOX' ? <GiftImage view={view} rewards={[reward]} className="size-full object-contain" />
              : <LeapPrizeTile reward={reward} view={view} compact className="!w-full" />}
          </span>
          <span className={cn(!small && 'max-w-full [overflow-wrap:anywhere]')}>{rewardLabel(view, reward)}</span>
        </li>
      ))}
    </ul>
  );
}

function PlusStrip({ view, rewards, title, action, onClick }: {
  view: LeapView;
  rewards: BonusRewards;
  title: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="flex items-center gap-3 border-t border-border/70 px-4 py-3 narrow:gap-2 narrow:px-3">
      <Icon name="frogPlus" label="Plus" className="size-9 shrink-0" />
      <div className="min-w-0 flex-1">
        <h3 className="text-[13.5px] font-bold leading-tight">{title}</h3>
        <div className="mt-0.5 text-muted-foreground"><Prizes view={view} rewards={rewards} small /></div>
      </div>
      {action && (
        <button type="button" onClick={onClick}
          className="plus-upgrade-button plus-club min-h-10 shrink-0 rounded-xl px-3.5 text-[13.5px] font-black">
          {action}
        </button>
      )}
    </div>
  );
}

function Card({ label, children, plus }: { label: string; children: ReactNode; plus?: ReactNode }) {
  return (
    <section aria-label={label} className="overflow-hidden rounded-[22px] bg-card ring-1 ring-border/80">
      <div className="p-4 narrow:p-3">{children}</div>
      {plus}
    </section>
  );
}

export function LeapWeekCard({ view, league }: { view: LeapView; league: number }) {
  const setPremiumModalOpen = useUIStore((state) => state.setPremiumModalOpen);
  const { claim, busy, error } = useLeapClaim();
  const ref = useRef<HTMLDivElement>(null);
  const { hops, daysLeft, chest, weekKey } = view.week;
  const state = leapChestState(view);
  const target = leapTarget(view);
  const left = leapLeft(view);
  const explore = () => setPremiumModalOpen(true, 'leap_leagues', leapFocus(view, league));

  if (league !== view.league) {
    const entry = view.leagues[league];
    return (
      <Card label={`Gifts in ${entry.label}`} plus={entry.plusWeekRewards.length > 0 && (
        <PlusStrip view={view} rewards={entry.plusWeekRewards} title={view.isPremium ? 'Your Plus gift adds' : 'Plus adds every week'}
          action={view.isPremium ? undefined : 'Get Plus'} onClick={explore} />
      )}>
        <h2 className="text-[17px] font-black leading-tight tracking-tight">Gifts in {entry.label}</h2>
        <p className="mt-1 text-[13.5px] font-semibold text-muted-foreground">
          Every week you finish {tasksWord(entry.taskGoal)}.
        </p>
        <Prizes view={view} rewards={entry.weekRewards} />
      </Card>
    );
  }

  const ready = state === 'ready' || state === 'plusReady';
  const opened = state === 'opened';
  const waiting = leapPlusChestWaiting(view);
  const shown = state === 'plusReady' ? chest.plusRewards : chest.rewards;
  const plusLeft = chest.plusRewards.length > 0 && !chest.plusClaimed && state !== 'plusReady';
  return (
    <Card label="This week" plus={plusLeft && (
      <PlusStrip view={view} rewards={chest.plusRewards}
        title={view.isPremium ? 'Your Plus gift adds' : waiting ? 'Also yours with Plus' : 'Plus adds every week'}
        action={view.isPremium ? undefined : waiting ? 'Unlock' : 'Get Plus'} onClick={explore} />
    )}>
      <div ref={ref}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-black leading-tight tracking-tight">
            {!target ? 'A new goal is coming soon' : ready ? 'You reached your goal!' : opened ? 'Done for this week' : 'This week'}
          </h2>
          <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-bold text-muted-foreground">
            <Clock aria-hidden className="size-3.5" strokeWidth={2.75} />
            {daysLeft <= 1 ? 'Last day' : `${daysLeft} days left`}
          </span>
        </div>
        {target > 0 && (
          <div className="mt-3 flex items-center gap-3">
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-foreground/[0.09]"
              role="progressbar" aria-label="Weekly task goal" aria-valuemin={0} aria-valuemax={target}
              aria-valuenow={Math.min(hops, target)} aria-valuetext={`${hops} of ${target} tasks completed`}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${Math.max(hops ? 5 : 0, Math.min(100, (hops / target) * 100))}%` }} />
            </div>
            <span className="shrink-0 text-[14px] font-black tabular-nums">{hops > target ? tasksWord(hops) : `${hops} of ${target}`}</span>
          </div>
        )}
        {opened ? (
          <p className="mt-3 flex items-center gap-2 text-[14px] font-semibold text-muted-foreground">
            <Check aria-hidden strokeWidth={3.5} className="size-5 shrink-0 rounded-full bg-primary p-1 text-primary-foreground" />
            Gift opened. The next one starts on {weekdayOf(weekKey)}.
          </p>
        ) : target > 0 && (
          <>
            <p className="mt-3 text-[14px] font-semibold text-muted-foreground">
              {state === 'plusReady' ? 'Your Plus gift is ready to open.' : ready ? 'These are yours now.'
                : <>Finish <b className="font-black text-foreground">{left} more {left === 1 ? 'task' : 'tasks'}</b> to get:</>}
            </p>
            <Prizes view={view} rewards={shown} />
          </>
        )}
        {ready && (
          <button type="button" disabled={busy} onClick={() => void claim({ source: ref.current })}
            className="mt-3.5 min-h-12 w-full rounded-2xl bg-primary text-[15.5px] font-black text-primary-foreground shadow-[0_3px_0_#2c511a] active:translate-y-0.5 active:shadow-none disabled:opacity-60">
            {busy ? 'Opening…' : 'Open gift'}
          </button>
        )}
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-destructive">{error}</p>}
      </div>
    </Card>
  );
}
