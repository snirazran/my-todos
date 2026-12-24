import UserModel from '@/lib/models/User';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import { dayCandidateFilter, habitGroupKey, isCompletedOnDate, occursOnDate } from '@/lib/taskOccurrence';
import { hopKey } from '@/lib/leap/week';
import { roomConceptFor } from '@/lib/room/conceptServer';
import { buildAdventureStatus, type AdventureStatus } from '@/lib/adventure/adventure';
import type { UserDoc } from '@/lib/types/UserDoc';
import type { Clock } from './policy';

export function readyTasks(tasks: TaskDoc[], { timezone, day, minute }: Clock) {
  return tasks.filter(t => {
    if (t.isStarter || t.isTutorial || t.reminder || !occursOnDate(t, day, timezone) || isCompletedOnDate(t, day)) return false;
    if (!t.startTime) return true;
    const [h, m] = t.startTime.split(':').map(Number);
    return h * 60 + m <= minute;
  });
}

export function boardingTasks(status: AdventureStatus, tasks: TaskDoc[]) {
  return status.phase === 'charging' && status.energy === status.max - 1
    ? tasks.filter(t => !status.counted.includes(t.id)) : [];
}

export async function giftTasks(userId: string, clock: Clock, tasks: TaskDoc[]) {
  if (!tasks.length) return [];
  const { loadLeapContext } = await import('@/lib/leap/sync');
  const { weekTargets } = await import('@/lib/leap/hop');
  const ctx = await loadLeapContext({ userId, timezone: clock.timezone });
  if (!ctx || !ctx.ledger.openToday || ctx.todayKey !== clock.day || ctx.weekDoc.marks?.includes('leap')) return [];
  const leap = weekTargets(ctx).find(mark => mark.id === 'leap');
  if (!leap?.available || leap.target - ctx.ledger.hops !== 1) return [];
  const credited = new Set(ctx.ledger.hopKeys);
  return tasks.filter(task => {
    const group = task.type === 'regular' ? `solo:${task.id}` : habitGroupKey(task);
    return !credited.has(hopKey(group, clock.day));
  });
}

export async function nearGoal(userId: string, clock: Clock, habits: string[]) {
  const user = await UserModel.findById(userId)
    .select('email adventure adventureCharge wardrobe.flyDaily').lean<UserDoc>();
  if (!user) return;
  const tasks = readyTasks(await TaskModel.find(dayCandidateFilter(userId, clock.day)).lean<TaskDoc[]>(), clock);
  const pick = (list: TaskDoc[]) => habits.length ? list.find(task => habits.includes(task.id)) : list[0];
  const gift = pick(await giftTasks(userId, clock, tasks));
  if (gift) return { kind: 'gift' as const, id: gift.id, text: gift.text };
  if (!habits.length || !roomConceptFor(user.email)) return;
  const train = pick(boardingTasks(buildAdventureStatus({
    record: user.adventure, charge: user.adventureCharge, flyDaily: user.wardrobe?.flyDaily,
    today: clock.day, timezone: clock.timezone, now: clock.now,
  }), tasks));
  if (train) return { kind: 'train' as const, id: train.id, text: train.text };
}
