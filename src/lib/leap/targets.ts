import type { LeapConfigView, LeapMarkId } from './types';

export type MarkTarget = {
  id: LeapMarkId;
  target: number;
  minDays: number;
  available: boolean;
};

// One completed task is one hop. Planning or rescheduling never moves the goal.
export function markTargets(config: LeapConfigView, league: number): MarkTarget[] {
  const index = Math.min(Math.max(0, league), config.leagues.length - 1);
  const target = config.leagues[index].taskGoal;
  return [
    { id: 'hold', target: 0, minDays: 0, available: false },
    { id: 'leap', target, minDays: 1, available: true },
  ];
}

export function marksMet(targets: MarkTarget[], hops: number): LeapMarkId[] {
  return targets.filter((mark) => mark.available && hops >= mark.target).map((mark) => mark.id);
}

// Only settled weeks are persisted. Preview this week's win exactly once.
export function promotionProgress(required: number, banked: number, goalMet: boolean) {
  const finalWeek = required > 0 && banked + 1 >= required;
  return {
    required,
    earned: Math.min(required, banked + Number(goalMet)),
    finalWeek,
    promotes: finalWeek && goalMet,
  };
}

export function leagueAfterWeek(
  config: LeapConfigView,
  league: number,
  banked: number,
  goalMet: boolean,
  hops: number,
) {
  const top = league === config.leagues.length - 1;
  const progress = promotionProgress(top ? 0 : config.leagues[league].weeksToAdvance, banked, goalMet);
  return {
    progress,
    league: progress.promotes ? league + 1 : league,
    leagueWeeks: progress.promotes ? 0 : progress.earned,
    outcome: !goalMet && !hops ? 'quiet' : progress.promotes ? 'up' : top && goalMet ? 'top' : 'stay',
  } as const;
}
