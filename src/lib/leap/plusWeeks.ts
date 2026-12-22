import { promotionProgress } from './targets';
import type { BonusRewards, LeapView } from './types';

export type PlusWeek = { league: number; rewards: BonusRewards };

export function upcomingPlusWeeks(view: LeapView, count = 4): PlusWeek[] {
  const weeks: PlusWeek[] = [{ league: view.week.chest.league, rewards: view.week.chest.plusRewards }];
  let league = view.league;
  let banked = view.leagueWeeks;
  while (weeks.length < count) {
    const required = league < view.leagues.length - 1 ? view.leagues[league].weeksToAdvance : 0;
    const progress = promotionProgress(required, banked, true);
    league = progress.promotes ? league + 1 : league;
    banked = progress.promotes ? 0 : progress.earned;
    weeks.push({ league, rewards: view.leagues[league]?.plusWeekRewards ?? [] });
  }
  return weeks;
}

export function plusWeeksTotal(weeks: PlusWeek[]) {
  let gifts = 0;
  let flies = 0;
  for (const { rewards } of weeks) {
    for (const reward of rewards) {
      const amount = Math.max(1, Math.floor(reward.amount ?? 1));
      if (reward.type === 'FLIES') flies += amount;
      else gifts += amount;
    }
  }
  return { gifts, flies };
}
