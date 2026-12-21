import { promotionProgress } from '@/lib/leap/targets';
import type { LeapView, LeapWeekResult } from '@/lib/leap/types';
import { LILY_LADDER_ART } from './LeapRail';

export function leapCompeting(view: LeapView) {
  return view.week.leap.available;
}

export function leagueName(view: LeapView, index = view.league) {
  return view.leagues[index]?.label ?? 'Lily';
}

export function nextLeagueName(view: LeapView) {
  return view.leagues[view.league + 1]?.label ?? null;
}

export function leagueProgress(view: LeapView) {
  return promotionProgress(
    view.leagues[view.league]?.weeksToAdvance ?? 0,
    view.leagueWeeks ?? 0,
    view.week.leap.reached,
  );
}

export function promotionName(view: LeapView) {
  return leagueProgress(view).finalWeek ? nextLeagueName(view) : null;
}

export function leagueArt(index: number) {
  return LILY_LADDER_ART[Math.min(Math.max(0, index), LILY_LADDER_ART.length - 1)];
}

export function weekdayOf(ymd: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return 'Monday';
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  });
}

export function weekEndDay(weekKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekKey)) return 'Sunday';
  const end = new Date(`${weekKey}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  return weekdayOf(end.toISOString().slice(0, 10));
}

export function leapTarget(view: LeapView) {
  return view.week.leap.available ? view.week.leap.target : 0;
}

export function leapLeft(view: LeapView) {
  return view.week.leap.reached ? 0 : Math.max(0, leapTarget(view) - view.week.hops);
}

export type LeapChestState = 'idle' | 'progress' | 'ready' | 'plusReady' | 'opened';

export function leapChestState(view: LeapView): LeapChestState {
  const { chest } = view.week;
  if (chest.landed) {
    if (!chest.claimed) return 'ready';
    if (view.isPremium && !chest.plusClaimed && chest.plusRewards.length > 0) return 'plusReady';
    return 'opened';
  }
  return leapCompeting(view) ? 'progress' : 'idle';
}

export function leapPlusChestWaiting(view: LeapView) {
  const { chest } = view.week;
  return !view.isPremium && chest.landed && !chest.plusClaimed && chest.plusRewards.length > 0;
}

export const tasksWord = (count: number) => `${count} task${count === 1 ? '' : 's'}`;

export function leagueTitle(label: string | null | undefined) {
  return `${label ?? 'Lily'} League`;
}

export function leapRule(view: LeapView): string {
  const next = nextLeagueName(view);
  if (view.week.leap.reached) {
    if (!next) return 'You won the top gift this week!';
    return leagueProgress(view).promotes ? `Next week we hop to ${next}!` : 'Weekly goal complete!';
  }
  const left = leapLeft(view);
  if (!view.week.leap.available) return 'A new weekly goal is coming soon.';
  if (!view.week.hops) return `Finish ${tasksWord(left)} this week to unlock your gift.`;
  return `Finish ${left} more task${left === 1 ? '' : 's'} to unlock your weekly gift.`;
}

export function resultFrogLine(result: LeapWeekResult): string {
  const short = (result.moveUpAt ?? 0) - result.hops;
  switch (result.outcome) {
    case 'up':
      return result.firstWeek
        ? 'Week one and we moved up!'
        : 'My legs hurt. Worth it!';
    case 'top':
      return 'I could get used to this.';
    case 'covered':
      return 'Phew! That was close.';
    case 'down':
      return "We'll hop back!";
    default:
      if (result.goalMet) return 'One week closer!';
      if (result.firstWeek) return 'Every hop counts!';
      if (short > 0 && result.hops > 0) return 'So close! This week?';
      return 'Fresh week, fresh hops!';
  }
}
