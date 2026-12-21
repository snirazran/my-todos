import type { TaskDoc } from '@/lib/models/Task';
import { habitGroupKey, normalizeRepeatRule, ruleOccursOn } from '@/lib/taskOccurrence';
import { dowFromYMD, shiftYMD } from '@/lib/weekStart';

export type ScheduleChoice = {
  mode: NonNullable<TaskDoc['repeatMode']>;
  rule: TaskDoc['repeatRule'] | null;
  endDate: string | null;
};
export type Schedule = ScheduleChoice & {
  taskId: string;
  from: string;
  anchor: string;
  revision: string;
  skipped: string[];
};
export type ScheduleStatus = { schedule: Schedule } | { reason: string };

export function activeSeries(tasks: TaskDoc[], from: string) {
  return tasks.filter(t => t.type === 'weekly' && !t.deletedAt && !t.isTutorial &&
    (!t.repeatEndDate || t.repeatEndDate >= from)).sort((a, b) => a.id.localeCompare(b.id));
}

// A habit may have many historical versions and one row per weekday.
// Only active versions are candidates for a change.
export function currentSchedule(rows: TaskDoc[], from: string): ScheduleStatus {
  const first = rows[0];
  if (!first) return { reason: 'No upcoming repeat' };
  if (rows.some(t => t.bondId || t.buddyUserId)) return { reason: 'Shared task · request a change from the task' };
  if (rows.some(t => t.calendarEventId)) return { reason: 'Managed in your calendar' };
  if (rows.some(t => t.repeatEndDate !== first.repeatEndDate || (t.repeatStartDate && t.repeatStartDate > from))) {
    return { reason: 'A different schedule is already planned' };
  }
  // Combining weekdays into one custom rule must not discard day-specific content.
  if (rows.length > 1) {
    const settings = (t: TaskDoc) => JSON.stringify([t.text, t.notes || '', t.startTime, t.endTime, t.reminder,
      t.sectionId, t.tags ?? [], t.checklist?.map(item => [item.text, item.reward]) ?? [], t.frogodoroSettings]);
    const template = settings(first);
    if (rows.some(t => settings(t) !== template)) return { reason: 'Different settings by day · edit in the planner' };
  }
  if (rows.some(t => t.movedDates?.some(m => m.from >= from || m.to >= from) ||
      t.completedDates?.some(d => d >= from) || t.frogodoroSessions?.some(f => f.date >= from) ||
      Object.keys(t.checklistDoneByDate ?? {}).some(d => d >= from) ||
      Object.keys(t.checklistBudgetByDate ?? {}).some(d => d >= from))) {
    return { reason: 'Review future moves or check-offs in the planner first' };
  }
  const days = Array.from(new Set(rows.flatMap(t => typeof t.dayOfWeek === 'number' ? [t.dayOfWeek] : []))).sort();
  let mode: ScheduleChoice['mode'] = 'custom';
  let rule: ScheduleChoice['rule'] = first.repeatRule ?? null;
  if (rows.length === 1 && first.repeatMode === 'monthly' && !rule) {
    rule = { freq: 'monthly', interval: 1, byMonthday: [first.repeatDayOfMonth ?? Number((first.repeatStartDate ?? from).slice(-2))] };
  } else if (days.length === rows.length && rows.every(t => !t.repeatRule)) {
    if (days.length === 7) mode = 'daily';
    else if (days.join('') === '12345') mode = 'weekdays';
    else if (days.join('') === '06') mode = 'weekend';
    else rule = { freq: 'weekly', interval: 1, byWeekday: days };
  } else if (!rule || rows.length > 1) return { reason: 'Multiple schedules · open the task to edit' };
  return { schedule: {
    skipped: rows.flatMap(t => t.suppressedDates ?? []).filter(d => d >= from),
    taskId: first.id, from, anchor: first.repeatStartDate ?? from, mode, rule, endDate: first.repeatEndDate ?? null,
    revision: JSON.stringify(rows.map(t => [t.id, t.updatedAt ? +new Date(t.updatedAt) : 0])),
  } };
}

export function futureRule(choice: ScheduleChoice, from: string) {
  switch (choice.mode) {
    case 'none': return null;
    case 'daily': return { freq: 'daily' as const, interval: 1 };
    case 'weekly': return { freq: 'weekly' as const, interval: 1, byWeekday: [dowFromYMD(from)] };
    case 'weekdays': return { freq: 'weekly' as const, interval: 1, byWeekday: [1,2,3,4,5] };
    case 'weekend': return { freq: 'weekly' as const, interval: 1, byWeekday: [0,6] };
    case 'monthly': return { freq: 'monthly' as const, interval: 1, byMonthday: [Number(from.slice(-2))] };
    case 'custom': return normalizeRepeatRule(choice.rule, from);
  }
}

export function sameFrequency(choice: ScheduleChoice, current: Schedule) {
  return JSON.stringify(futureRule(choice, current.from)) === JSON.stringify(futureRule(current, current.from));
}

export function previewDates(choice: ScheduleChoice, from: string, skipped: string[] = [], anchor = from) {
  const rule = futureRule(choice, from);
  if (!rule) return [];
  const task = { type: 'weekly', repeatStartDate: anchor, repeatRule: rule } as TaskDoc;
  const next: string[] = [];
  for (let i = 0; i < 1100 && next.length < 3; i++) {
    const date = shiftYMD(from, i);
    if (choice.endDate && date > choice.endDate) break;
    if (!skipped.includes(date) && ruleOccursOn(task, date, 'UTC')) next.push(date);
  }
  return next;
}

// Close the old rows in place. Each new row starts with fresh progress,
// while habitKey keeps the streak, analytics and split series together.
export function futureRows(rows: TaskDoc[], choice: ScheduleChoice, from: string, newId: () => string) {
  if (choice.mode === 'none') return [];
  const rule = futureRule(choice, from);
  if (!rule) throw new Error('Invalid repeat schedule');
  const group = ['daily', 'weekdays', 'weekend'].includes(choice.mode) ? newId() : undefined;
  const days = choice.mode === 'daily' ? [0,1,2,3,4,5,6] : choice.mode === 'weekdays' ? [1,2,3,4,5]
    : choice.mode === 'weekend' ? [0,6] : [rule.byWeekday?.[0] ?? dowFromYMD(from)];
  const suppressedDates = Array.from(new Set(rows.flatMap(t => t.suppressedDates ?? []).filter(d => d >= from)));
  const orderOverrides = Object.fromEntries(rows.flatMap(t =>
    Object.entries(t.orderOverrides ?? {}).filter(([date]) => date >= from)));
  return days.map(day => {
    const base = rows.find(t => t.dayOfWeek === day) ?? rows[0];
    return {
      userId: base.userId, id: newId(), type: 'weekly' as const, habitKey: habitGroupKey(base),
      text: base.text, order: base.order, tags: base.tags, notes: base.notes,
      startTime: base.startTime, endTime: base.endTime, reminder: base.reminder,
      sectionId: base.sectionId, frogodoroSettings: base.frogodoroSettings, isSeededPlan: base.isSeededPlan,
      checklist: base.checklist?.map(item => ({ ...item, done: false })),
      repeatStartDate: from, repeatEndDate: choice.endDate ?? undefined, repeatGroupId: group,
      repeatMode: choice.mode, suppressedDates, orderOverrides,
      ...(choice.mode === 'custom' ? { repeatRule: rule } : choice.mode === 'monthly'
        ? { repeatDayOfMonth: Number(from.slice(-2)) } : { dayOfWeek: day }),
    };
  });
}
