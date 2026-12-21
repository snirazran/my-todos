import type { TaskDoc } from '@/lib/models/Task';
import { habitGroupKey, occursOnDate } from '@/lib/taskOccurrence';
import { startOfWeekYMD, weekDatesFor, type WeekStartDay } from '@/lib/weekStart';

export const HOP_KEY_SEPARATOR = '|';

export const LEAP_TASK_FIELDS = {
  id: 1,
  type: 1,
  date: 1,
  completed: 1,
  dayOfWeek: 1,
  completedDates: 1,
  suppressedDates: 1,
  movedDates: 1,
  repeatGroupId: 1,
  habitKey: 1,
  repeatRule: 1,
  repeatStartDate: 1,
  repeatEndDate: 1,
  repeatMode: 1,
  repeatDayOfMonth: 1,
  createdAt: 1,
  isTutorial: 1,
  deletedAt: 1,
} as const;

export function leapTaskFilter(userId: string, first: string, last: string) {
  return {
    userId,
    deletedAt: { $exists: false },
    isTutorial: { $ne: true },
    isStarter: { $ne: true },
    $or: [
      { type: 'weekly' },
      { type: 'regular', date: { $gte: first, $lte: last } },
      { type: 'regular', completedDates: { $elemMatch: { $gte: first, $lte: last } } },
    ],
  };
}

export function weekKeyFor(dateKey: string, weekStartsOn: WeekStartDay) {
  return startOfWeekYMD(dateKey, weekStartsOn);
}

export function hopKey(groupKey: string, date: string) {
  return `${groupKey}${HOP_KEY_SEPARATOR}${date}`;
}

export function hopKeyDate(key: string) {
  const index = key.lastIndexOf(HOP_KEY_SEPARATOR);
  return index < 0 ? '' : key.slice(index + 1);
}

export type LeapLedger = ReturnType<typeof readLeapWeek>;

export function readLeapWeek(args: {
  tasks: TaskDoc[];
  weekKey: string;
  weekStartsOn: WeekStartDay;
  todayKey: string;
  timezone: string;
  bankedKeys?: string[];
}) {
  const { tasks, weekKey, weekStartsOn, todayKey, timezone } = args;
  const dates = weekDatesFor(weekKey, weekStartsOn);
  const dateSet = new Set(dates);
  const planned = new Set<string>();
  const done = new Set<string>();

  for (const task of tasks) {
    if (task.deletedAt || task.isTutorial || task.isStarter) continue;
    if (task.type === 'regular') {
      // Older one-offs only carry the boolean. A reschedule can leave the
      // completion on the original date, so prefer the recorded occurrence.
      const date = task.completedDates?.at(-1) ?? task.date;
      if (date && dateSet.has(date) && (task.completed || task.completedDates?.length)) {
        done.add(hopKey(`solo:${task.id}`, date));
      } else if (task.date && dateSet.has(task.date) && !task.completed) {
        planned.add(hopKey(`solo:${task.id}`, task.date));
      }
      continue;
    }
    if (task.type !== 'weekly') continue;
    // Keep existing hop identities when a repeating schedule is split or edited.
    const group = habitGroupKey(task);
    for (const date of dates) {
      const key = hopKey(group, date);
      if (task.completedDates?.includes(date)) done.add(key);
      else if (occursOnDate(task, date, timezone)) planned.add(key);
    }
  }

  // Banked hops survive deletes and undo. Re-checking an occurrence cannot
  // double-credit it or leave it in the count of tasks still open today.
  const credited = new Set(done);
  for (const key of args.bankedKeys ?? []) {
    if (dateSet.has(hopKeyDate(key))) credited.add(key);
  }
  const active = new Set<string>();
  credited.forEach((key) => {
    active.add(hopKeyDate(key));
    planned.delete(key);
  });
  const scheduledDates = new Set(active);
  let open = 0;
  let openToday = 0;
  planned.forEach((key) => {
    const date = hopKeyDate(key);
    scheduledDates.add(date);
    if (date >= todayKey) open++;
    if (date === todayKey) openToday++;
  });
  return {
    weekKey, dates,
    scheduled: credited.size + planned.size,
    hops: credited.size,
    activeDays: active.size,
    scheduledDays: scheduledDates.size,
    open, openToday,
    doneKeys: Array.from(done),
    hopKeys: Array.from(credited),
  };
}
