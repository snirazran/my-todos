import type { TaskDoc } from '@/lib/models/Task';
import { activeSeries, currentSchedule, type ScheduleStatus } from './frequency';
import type { UserTag } from '@/lib/types/UserDoc';
import { habitGroupKey, isCompletedOnDate, occursOnDate } from '@/lib/taskOccurrence';
import { dowFromYMD, shiftYMD, startOfWeekYMD, type WeekStartDay } from '@/lib/weekStart';

export type RangeDays = 7 | 30 | 90;
export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function reportRange(today: string, startsOn: WeekStartDay, days: RangeDays) {
  const endExclusive = days === 7 ? startOfWeekYMD(today, startsOn) : today;
  const from = shiftYMD(endExclusive, -days);
  const previousFrom = shiftYMD(from, -days);
  const patternDays = days === 7 ? 56 : days;
  const patternFrom = shiftYMD(endExclusive, -patternDays);
  return {
    days, from, to: shiftYMD(endExclusive, -1), previousFrom, previousTo: shiftYMD(from, -1),
    patternDays, patternFrom, historyStart: patternFrom < previousFrom ? patternFrom : previousFrom,
  };
}

type Day = { date: string; planned: number; completed: number; focusSeconds: number };
const percent = (n: number, total: number) => total ? Math.round(100 * n / total) : 0;

function summarize(days: Day[]) {
  let planned = 0, completed = 0, focusSeconds = 0, activeDays = 0, bestRun = 0, run = 0;
  for (const day of days) {
    planned += day.planned;
    completed += day.completed;
    focusSeconds += day.focusSeconds;
    if (day.completed || day.focusSeconds) activeDays++;
    run = day.completed ? run + 1 : 0;
    bestRun = Math.max(bestRun, run);
  }
  return { planned, completed, focusSeconds, activeDays, bestRun, completionRate: percent(completed, planned) };
}

export function buildReport(tasks: TaskDoc[], tags: UserTag[], range: ReturnType<typeof reportRange>, zone: string, today?: string) {
  const dates = new Map<string, Day>();
  for (let date = range.historyStart; date <= range.to; date = shiftYMD(date, 1)) {
    dates.set(date, { date, planned: 0, completed: 0, focusSeconds: 0 });
  }
  const local = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const hour = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' });
  const times = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  const areas = new Map(tags.map(tag => [tag.id, { name: tag.name, completed: 0, planned: 0 }]));
  const habits = new Map<string, { title: string; completed: number; planned: number }>();
  const schedules = new Map<string, TaskDoc[]>();
  const all = Array.from(dates.values());
  for (const original of tasks) {
    if (today && original.type === 'weekly') {
      const key = habitGroupKey(original);
      const rows = schedules.get(key) ?? [];
      rows.push(original);
      schedules.set(key, rows);
    }
    // Resolve legacy start dates once per series without changing the original rule.
    const task = original.type === 'weekly' && !original.repeatStartDate
      ? { ...original, repeatStartDate: original.createdAt ? local.format(original.createdAt) : range.historyStart }
      : original;
    for (const session of task.frogodoroSessions ?? []) {
      const point = dates.get(session.date);
      if (point) point.focusSeconds += Math.max(0, session.focusTime || 0);
    }
    if (task.type !== 'weekly' && task.type !== 'regular') continue;
    const deleted = task.deletedAt && local.format(task.deletedAt);
    const candidates = task.type === 'weekly' ? all : [dates.get(task.date ?? '')];
    for (const point of candidates) {
      if (!point || (deleted && deleted <= point.date) || !occursOnDate(task, point.date, zone)) continue;
      const done = Number(isCompletedOnDate(task, point.date));
      point.planned++;
      point.completed += done;
      const stamp = done && task.completedAtByDate?.[point.date];
      if (point.date >= range.patternFrom && stamp && Number.isFinite(+new Date(stamp))) {
        const h = Number(hour.format(new Date(stamp)));
        times[h < 5 || h >= 22 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening']++;
      }
      if (point.date < range.from) continue;
      for (const tag of task.tags ?? []) {
        const area = areas.get(tag);
        if (area) { area.planned++; area.completed += done; }
      }
      if (task.type === 'weekly' || task.repeatGroupId) {
        const id = habitGroupKey(task);
        const habit = habits.get(id) ?? { title: task.text, completed: 0, planned: 0 };
        habit.planned++;
        habit.completed += done;
        habits.set(id, habit);
      }
    }
  }
  const daily = all.slice(-range.days);
  const previous = summarize(all.slice(-2 * range.days, -range.days));
  const pattern = all.slice(-range.patternDays).filter(d => d.planned);
  const loads = pattern.map(d => d.planned).sort((a, b) => a - b);
  const typical = loads[Math.floor((loads.length - 1) / 2)] ?? 0;
  const group = (days: Day[]) => {
    const { completed, planned, completionRate } = summarize(days);
    return { days: days.length, completed, planned, rate: completionRate };
  };
  const timeRank = Object.entries(times).sort((a, b) => b[1] - a[1]);
  const timed = Object.values(times).reduce((a, b) => a + b, 0);
  const size = range.days === 7 ? 1 : 7;
  const timeline = [];
  for (let i = 0; i < daily.length; i += size) {
    const slice = daily.slice(i, i + size);
    timeline.push({ from: slice[0].date, to: slice[slice.length - 1].date, ...summarize(slice) });
  }
  return {
    range, daily, timeline, summary: summarize(daily), previous,
    habits: Array.from(habits, ([key, habit]) => {
      const from = today && shiftYMD(today, 1);
      const rows = from ? activeSeries(schedules.get(key) ?? [], from) : [];
      const status: ScheduleStatus | undefined = from ? currentSchedule(rows, from) : undefined;
      return { ...habit, key, title: rows[0]?.text ?? habit.title, status };
    }).sort((a, b) => b.planned - a.planned || b.completed - a.completed),
    areas: Array.from(areas.values()).filter(a => a.planned).sort((a, b) => b.completed - a.completed),
    patterns: {
      typical,
      short: group(pattern.filter(d => d.planned <= typical)),
      long: group(pattern.filter(d => d.planned > typical)),
      focus: group(pattern.filter(d => d.focusSeconds > 0)),
      other: group(pattern.filter(d => !d.focusSeconds)),
      weekdays: weekdays.map((name, i) => ({ name, ...group(pattern.filter(d => dowFromYMD(d.date) === i)) })),
      time: timed >= 8 && timeRank[0][1] > timeRank[1][1] && timeRank[0][1] >= timed * .4
        ? { label: timeRank[0][0], count: timeRank[0][1], timed } : null,
    },
  };
}

export type InsightData = ReturnType<typeof buildReport>;
