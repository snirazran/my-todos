import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import {
  addDaysYMD,
  habitGroupKey,
  liveMoves,
  movedInOn,
  occursOnDate,
  repeatStartForDoc,
  siblingOccursOn,
} from '@/lib/taskOccurrence';
import type { TaskStreakAtRisk } from './types';

export const MAX_CONSECUTIVE_SKIPS = 2;

/**
 * How far back a completion may be ticked and still count toward a streak.
 * 1 = today plus yesterday: forgetting to log yesterday is recoverable all of
 * today, anything older records for history but cannot revive a streak.
 */
export const STREAK_CREDIT_WINDOW_DAYS = 1;

export function isWithinStreakCreditWindow(date: string, today: string) {
  return date >= addDaysYMD(today, -STREAK_CREDIT_WINDOW_DAYS);
}

function daysApart(from: string, to: string): number {
  return Math.abs(
    Math.round(
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
        86_400_000,
    ),
  );
}

/**
 * A repeating task forgives one missed day in every window of this many days,
 * automatically and with no shield spent. A single missed Tuesday should never
 * cost a 60-day habit, and shielding dozens of habits one by one would be both
 * farmable and exhausting to manage.
 */
export const FREE_SLIP_EVERY_DAYS = 30;

export type GroupStreakOptions = {
  protectedDays?: ReadonlySet<string>;
  /**
   * Set when `today` is a day that has already closed. The "not done yet"
   * grace only applies to a day still in progress — without this, asking for a
   * streak as of a past date silently forgives that date's miss.
   */
  todayIsOver?: boolean;
  /** Overrides the built-in free-slip window; 0 disables the mercy entirely. */
  freeSlipEveryDays?: number;
};

/**
 * Consecutive-completion streak for a repeating habit, as of `today`. A
 * daily/weekdays/weekend habit is stored as several sibling docs (one per
 * weekday, linked by repeatGroupId), each holding its own completedDates — so
 * the streak is computed across the WHOLE group: the habit is "scheduled" on a
 * date if any sibling is, and "done" if any sibling recorded it. Walks backward
 * from today until the first missed scheduled date.
 *
 * Four things bridge a scheduled date without breaking the run:
 * - today not being done yet (the day isn't over)
 * - a date in `protectedDays` (a Streak Freeze or ad rescue shielded that day)
 * - up to MAX_CONSECUTIVE_SKIPS suppressed/skipped occurrences in a row
 * Completions recorded outside the streak-credit window (lateCompletedDates)
 * are deliberately NOT treated as done — they are history, not streak fuel.
 */
export function computeGroupStreak(
  sibs: TaskDoc[],
  today: string,
  tz: string,
  options: GroupStreakOptions = {},
) {
  if (sibs.length === 0) return 0;
  const protectedDays = options.protectedDays;
  const completed = new Set<string>();
  const late = new Set<string>();
  const suppressed = new Set<string>();
  const movedAway = new Set<string>();
  const starts = new Map<TaskDoc, string | undefined>();
  let earliestStart: string | undefined;
  for (const s of sibs) {
    for (const d of s.completedDates ?? []) completed.add(d);
    for (const d of s.lateCompletedDates ?? []) late.add(d);
    for (const d of s.suppressedDates ?? []) suppressed.add(d);
    for (const m of liveMoves(s)) movedAway.add(m.from);
    const rs = repeatStartForDoc(s, tz);
    starts.set(s, rs);
    if (rs && (!earliestStart || rs < earliestStart)) earliestStart = rs;
  }
  const naturalOn = (s: TaskDoc, d: string) => {
    const rs = starts.get(s);
    return !(rs && d < rs) && siblingOccursOn(s, d);
  };
  const slipWindow = options.freeSlipEveryDays ?? FREE_SLIP_EVERY_DAYS;
  let lastSlip: string | null = null;
  let streak = 0;
  let skipRun = 0;
  let d = today;
  for (let guard = 0; guard < 2000; guard++) {
    if (earliestStart && d < earliestStart) break;
    const movedIn = sibs.some((s) => !!movedInOn(s, d));
    if (
      movedIn ||
      (!movedAway.has(d) && sibs.some((s) => naturalOn(s, d)))
    ) {
      if (completed.has(d) && !late.has(d)) {
        skipRun = 0;
        streak++;
      } else if (d === today && !options.todayIsOver) {
        skipRun = 0;
      } else if (protectedDays?.has(d)) {
        skipRun = 0;
      } else if (!movedIn && suppressed.has(d)) {
        skipRun++;
        if (skipRun > MAX_CONSECUTIVE_SKIPS) break;
      } else if (
        slipWindow > 0 &&
        (!lastSlip || daysApart(d, lastSlip) >= slipWindow)
      ) {
        // The free slip: bridges the day without crediting it, so a miss costs
        // the streak a day of growth but never the run itself.
        lastSlip = d;
        skipRun = 0;
      } else {
        break;
      }
    }
    d = addDaysYMD(d, -1);
  }
  return streak;
}

export const MISSED_RUN_LOOKBACK_DAYS = 21;

export function computeMissedRun(sibs: TaskDoc[], today: string, tz: string) {
  if (sibs.length === 0) return 0;
  const completed = new Set<string>();
  const movedAway = new Set<string>();
  const starts = new Map<TaskDoc, string | undefined>();
  let earliestStart: string | undefined;
  for (const s of sibs) {
    for (const d of s.completedDates ?? []) completed.add(d);
    for (const m of liveMoves(s)) movedAway.add(m.from);
    const rs = repeatStartForDoc(s, tz);
    starts.set(s, rs);
    if (rs && (!earliestStart || rs < earliestStart)) earliestStart = rs;
  }
  let missed = 0;
  let d = addDaysYMD(today, -1);
  for (let step = 0; step < MISSED_RUN_LOOKBACK_DAYS; step += 1) {
    if (earliestStart && d < earliestStart) break;
    const due =
      sibs.some((s) => !!movedInOn(s, d)) ||
      (!movedAway.has(d) &&
        sibs.some((s) => {
          const rs = starts.get(s);
          return !(rs && d < rs) && siblingOccursOn(s, d);
        }));
    if (due) {
      if (completed.has(d)) break;
      missed += 1;
    }
    d = addDaysYMD(d, -1);
  }
  return missed;
}

const STREAK_SELECT = {
  id: 1,
  text: 1,
  type: 1,
  dayOfWeek: 1,
  completedDates: 1,
  lateCompletedDates: 1,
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
} as const;

function groupSiblings(docs: TaskDoc[]) {
  const groups = new Map<string, TaskDoc[]>();
  for (const doc of docs) {
    const key = habitGroupKey(doc);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(doc);
  }
  return groups;
}

/**
 * Habit streaks that `missedDayKey` is about to break: scheduled that day,
 * not completed, not skipped, not already shielded, and carrying a live streak
 * going into it. Used to build the one-tap rescue offer.
 */
export async function findTaskStreaksAtRisk(args: {
  userId: string;
  missedDayKey: string;
  timezone: string;
  protectedDays: ReadonlySet<string>;
  minStreak: number;
  /** Defaults to the built-in window; pass the configured one where known. */
  freeSlipEveryDays?: number;
}): Promise<TaskStreakAtRisk[]> {
  const { userId, missedDayKey, timezone, protectedDays, minStreak } = args;
  if (protectedDays.has(missedDayKey)) return [];

  const docs = await TaskModel.find(
    { userId, type: 'weekly', deletedAt: { $exists: false } },
    STREAK_SELECT,
  )
    .lean<TaskDoc[]>()
    .exec();
  if (docs.length === 0) return [];

  const dayBefore = addDaysYMD(missedDayKey, -1);
  const atRisk: TaskStreakAtRisk[] = [];

  for (const sibs of Array.from(groupSiblings(docs).values())) {
    const occurrence = sibs.find((s) => occursOnDate(s, missedDayKey, timezone));
    if (!occurrence) continue;
    if (sibs.some((s) => (s.completedDates ?? []).includes(missedDayKey)))
      continue;

    const count = computeGroupStreak(sibs, dayBefore, timezone, {
      protectedDays,
      todayIsOver: true,
    });
    if (count < minStreak) continue;

    // The free slip may already cover this miss. Offering a shield for a day
    // the task forgives on its own would be selling something free.
    const survives = computeGroupStreak(sibs, missedDayKey, timezone, {
      protectedDays,
      todayIsOver: true,
      freeSlipEveryDays: args.freeSlipEveryDays,
    });
    if (survives >= count) continue;

    atRisk.push({
      taskId: occurrence.id,
      text: occurrence.text,
      count,
    });
  }

  return atRisk.sort((a, b) => b.count - a.count).slice(0, 12);
}
