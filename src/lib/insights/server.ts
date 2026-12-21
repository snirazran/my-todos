import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import UserModel from '@/lib/models/User';
import { getZonedToday } from '@/lib/utils';
import { normalizeWeekStart } from '@/lib/weekStart';
import { buildReport, reportRange, type RangeDays } from './report';

function reportClock(timezone: string | null) {
  let zone = 'UTC';
  try {
    if (timezone) zone = new Intl.DateTimeFormat('en', { timeZone: timezone }).resolvedOptions().timeZone;
  } catch { /* Invalid device zone. */ }
  return { zone, today: getZonedToday(zone) };
}

export async function reportContext(userId: string, timezone: string | null, days: RangeDays, { zone, today } = reportClock(timezone)) {
  const user = await UserModel.findById(userId, { tags: 1, weekStartsOn: 1, premiumUntil: 1 }).lean();
  const range = reportRange(today, normalizeWeekStart(user?.weekStartsOn), days);
  const isPlus = !!user?.premiumUntil && new Date(user.premiumUntil) > new Date();
  return { userId, zone, isPlus, range, tags: user?.tags ?? [] };
}

function reportTasks(userId: string, range: Pick<ReturnType<typeof reportRange>, 'historyStart' | 'to'>, editable = false) {
  const date = { $gte: range.historyStart, $lte: range.to };
  const seriesFields = editable
    ? ' updatedAt bondId buddyUserId calendarEventId checklistDoneByDate checklistBudgetByDate notes startTime endTime reminder sectionId checklist.text checklist.reward frogodoroSettings'
    : '';
  return TaskModel.find(
    { userId, isTutorial: { $ne: true }, $or: [
      { type: 'weekly' }, { type: 'regular', date }, { frogodoroSessions: { $elemMatch: { date } } },
    ] },
    'id text type date dayOfWeek completed completedDates completedAtByDate suppressedDates movedDates habitKey repeatStartDate repeatEndDate createdAt deletedAt tags repeatMode repeatGroupId repeatDayOfMonth repeatRule frogodoroSessions' + seriesFields,
  ).lean<TaskDoc[]>();
}

export async function readReport({ userId, zone, tags, range }: Awaited<ReturnType<typeof reportContext>>) {
  return buildReport(await reportTasks(userId, range), tags, range, zone);
}

// Fetch tasks alongside preferences on page loads. Until the preference arrives,
// include both potential week boundaries. buildReport counts only the chosen range.
export async function loadPatterns(userId: string, timezone: string | null, days: RangeDays) {
  const clock = reportClock(timezone);
  const sunday = reportRange(clock.today, 0, days);
  const monday = reportRange(clock.today, 1, days);
  const [context, tasks] = await Promise.all([
    reportContext(userId, timezone, days, clock),
    reportTasks(userId, {
      historyStart: sunday.historyStart < monday.historyStart ? sunday.historyStart : monday.historyStart,
      to: sunday.to > monday.to ? sunday.to : monday.to,
    }, true),
  ]);
  return buildReport(tasks, context.tags, context.range, clock.zone, clock.today);
}
