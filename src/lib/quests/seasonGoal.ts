import type { QuestSeasonView } from './seasons';

// A banked step survives undoing a task. Today's bar must agree with the server.
export function seasonGoal(season: Pick<QuestSeasonView,
  'dailyTaskGoal' | 'tasksToday' | 'stepsToday' | 'maxStepsPerDay' |
  'tier' | 'tierCount' | 'stepsIntoTier' | 'stepsPerTier'
>) {
  const total = Math.max(1, season.dailyTaskGoal);
  const capped = season.stepsToday >= season.maxStepsPerDay;
  const done = capped ? total : Math.min(total, season.tasksToday);
  const left = total - done;
  const next = Math.min(season.tierCount, season.tier + 1);
  const complete = season.tier >= season.tierCount;
  const action = complete
    ? 'All tiers reached'
    : left === 0
      ? `Finish ${total} ${total === 1 ? 'task' : 'tasks'} tomorrow`
      : `Finish ${left}${done ? ' more' : ''} ${left === 1 ? 'task' : 'tasks'} today`;
  const target = season.stepsPerTier > 1
    ? `Step ${season.stepsIntoTier + 1} of ${season.stepsPerTier} toward tier ${next}`
    : `Tier ${next}`;
  return { total, done, complete, doneToday: left === 0, action, target };
}
