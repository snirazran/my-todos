import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import UserModel from '@/lib/models/User';
import { normalizeWeekStart, startOfWeekYMD } from '@/lib/weekStart';
import {
  addDaysYMD,
  habitGroupKey,
  isCompletedOnDate,
  occursOnDate,
} from '@/lib/taskOccurrence';
import { getZonedToday } from '@/lib/utils';
import type { BoardTask } from '@/components/ui/quick-add/chat/commands';

const PAST_DAYS = 14;
const AHEAD_DAYS = 60;
const UPCOMING = 14;
export const BOARD_LIMIT = 80;

const FIELDS =
  'id type text date order completed completedDates suppressedDates movedDates habitKey repeatMode repeatGroupId repeatStartDate repeatEndDate repeatDayOfMonth repeatRule dayOfWeek startTime reminder bondId notes checklist.id createdAt weekStart';

const base = (doc: TaskDoc): BoardTask => ({
  id: doc.id,
  title: doc.text,
  time: doc.startTime ?? '',
  ...(doc.reminder ? { reminder: doc.reminder } : {}),
  ...(doc.bondId ? { shared: true } : {}),
  ...(doc.notes?.trim() ? { hasNotes: true } : {}),
  ...(doc.checklist?.length ? { steps: doc.checklist.length } : {}),
});

function upcomingOf(doc: TaskDoc, today: string, tz: string) {
  const dates: string[] = [];
  for (let n = 0; n <= AHEAD_DAYS && dates.length < UPCOMING; n++) {
    const date = addDaysYMD(today, n);
    if (occursOnDate(doc, date, tz) && !isCompletedOnDate(doc, date)) dates.push(date);
  }
  return dates.map((date) => ({ id: doc.id, date }));
}

export async function loadBoardTasks(userId: string, tz: string): Promise<BoardTask[]> {
  const today = getZonedToday(tz);
  const user = await UserModel.findById(userId).select('weekStartsOn').lean<{ weekStartsOn?: unknown }>();
  const weekStart = startOfWeekYMD(today, normalizeWeekStart(user?.weekStartsOn));
  const docs = await TaskModel.find({
    userId,
    deletedAt: { $exists: false },
    $or: [
      { type: 'weekly' },
      { type: 'backlog', weekStart },
      { type: 'regular', completed: { $ne: true }, date: { $gte: addDaysYMD(today, -PAST_DAYS) } },
    ],
  })
    .select(FIELDS)
    .sort({ date: 1, order: 1 })
    .limit(600)
    .lean<TaskDoc[]>();

  const rows: BoardTask[] = [];
  const series = new Map<string, BoardTask>();
  docs.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  for (const doc of docs) {
    if (doc.type === 'backlog') {
      if (!doc.completed) rows.push({ ...base(doc), saved: true });
    } else if (doc.type === 'regular') {
      if (doc.date && !isCompletedOnDate(doc, doc.date) && !doc.suppressedDates?.includes(doc.date))
        rows.push({ ...base(doc), date: doc.date });
    } else {
      const upcoming = upcomingOf(doc, today, tz);
      if (!upcoming.length) continue;
      const key = habitGroupKey(doc);
      const known = series.get(key);
      if (known) known.upcoming = known.upcoming!.concat(upcoming);
      else {
        const row = { ...base(doc), repeats: true, upcoming };
        series.set(key, row);
        rows.push(row);
      }
    }
  }
  for (const row of rows) {
    if (!row.upcoming) continue;
    row.upcoming = row.upcoming.sort((a, b) => a.date.localeCompare(b.date)).slice(0, UPCOMING);
    row.id = row.upcoming[0].id;
    row.date = row.upcoming[0].date;
  }
  const rank = (row: BoardTask) =>
    !row.date ? '2' : row.date < today ? '1' : '0' + row.date;
  return rows.sort((a, b) => rank(a).localeCompare(rank(b))).slice(0, BOARD_LIMIT);
}

export async function loadTaskDetails(userId: string, taskId: string) {
  const doc = await TaskModel.findOne({ userId, id: taskId, deletedAt: { $exists: false } })
    .select('id type date notes checklist startTime endTime reminder')
    .lean<TaskDoc>();
  return doc && {
    type: doc.type,
    date: doc.date,
    notes: doc.notes ?? '',
    checklist: (doc.checklist ?? []).map(({ id, text, done }) => ({ id, text, done })),
    startTime: doc.startTime ?? '',
    endTime: doc.endTime ?? '',
    reminder: doc.reminder ?? '',
  };
}
