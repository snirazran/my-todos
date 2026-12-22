import { promotionProgress } from '@/lib/leap/targets';
import type { LeapView } from '@/lib/leap/types';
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

export function leagueLocked(view: LeapView, league: number) {
  if (league <= view.league) return false;
  return league > view.league + 1 || !leagueProgress(view).promotes;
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
