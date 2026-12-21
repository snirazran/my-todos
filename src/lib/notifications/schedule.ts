import type { TaskDoc } from '@/lib/models/Task';
import { getZonedYMD } from '@/lib/utils';
import { addDaysYMD, occursOnDate, isCompletedOnDate } from '@/lib/taskOccurrence';
import { taskReminderMinutes } from '@/lib/chatReminder';
import { MINUTE } from './policy';

export const LOOKBACK_MS = 10 * MINUTE;

export function candidateDates(now: Date, timezone: string, radius = 0) {
  const today = getZonedYMD(now, timezone);
  const horizon = getZonedYMD(new Date(+now + 60 * MINUTE + radius), timezone);
  const start = getZonedYMD(new Date(+now - LOOKBACK_MS - 30 * MINUTE - radius), timezone);
  if (start !== today) return [addDaysYMD(today, -1), today];
  return horizon === today ? [today] : [today, addDaysYMD(today, 1)];
}

function getTimeZoneOffsetMs(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    timeZoneName: 'shortOffset',
  }).formatToParts(date);
  const value = parts.find((part) => part.type === 'timeZoneName')?.value;
  const match = value?.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
  if (!match) return 0;

  const sign = match[1] === '-' ? -1 : 1;
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  return sign * (hours * 60 + minutes) * 60 * 1000;
}

function zonedWallTimeToUtc(dateYMD: string, hhmm: string, tz: string) {
  const [year, month, day] = dateYMD.split('-').map(Number);
  const [hour, minute] = hhmm.split(':').map(Number);
  const wallTimeMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const firstGuess = new Date(wallTimeMs);
  const firstOffset = getTimeZoneOffsetMs(firstGuess, tz);
  const secondGuess = new Date(wallTimeMs - firstOffset);
  const secondOffset = getTimeZoneOffsetMs(secondGuess, tz);
  return new Date(wallTimeMs - secondOffset);
}

export function occurrences(tasks: TaskDoc[], dates: string[], timezone: string) {
  return tasks.flatMap(task => {
    const offset = taskReminderMinutes(task.reminder);
    const time = task.startTime;
    if (!time || !task.reminder || offset === undefined) return [];
    return dates.flatMap(date => {
      if (!occursOnDate(task, date, timezone) || isCompletedOnDate(task, date)) return [];
      const start = +zonedWallTimeToUtc(date, time, timezone);
      const key = `${date}:${task.id}:${time}:${task.reminder}`;
      return [{ task, date, start, offset, due: start - offset * MINUTE, key, text: task.text }];
    });
  });
}

export type Occurrence = ReturnType<typeof occurrences>[number];

export function dueGroups<T extends Occurrence>(items: T[], now: number) {
  const groups = new Map<number, T[]>();
  for (const item of items) {
    if (!(now >= item.due && now - item.due <= LOOKBACK_MS)) continue;
    const group = groups.get(item.due) ?? [];
    group.push(item);
    groups.set(item.due, group);
  }
  return Array.from(groups.values());
}
