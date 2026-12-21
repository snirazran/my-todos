import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSessionAuth } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import { getZonedToday } from '@/lib/utils';
import { shiftYMD } from '@/lib/weekStart';
import { habitGroupKey, habitKeyFilter } from '@/lib/taskOccurrence';
import { notifyTaskChanged } from '@/lib/taskSync';
import { activeSeries, currentSchedule, futureRows, previewDates, sameFrequency } from '@/lib/insights/frequency';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d => {
  const stamp = Date.parse(d);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().startsWith(d);
});
const input = z.object({
  taskId: z.string().min(1).max(256),
  revision: z.string().max(4096),
  timezone: z.string().max(100),
  from: date,
  mode: z.enum(['none', 'daily', 'weekdays', 'weekend', 'weekly', 'monthly', 'custom']),
  endDate: date.nullable(),
  rule: z.object({
    freq: z.enum(['daily', 'weekly', 'monthly']),
    interval: z.number().int().min(1).max(100),
    byWeekday: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    byMonthday: z.array(z.number().int().min(-1).max(31).refine(n => n !== 0)).max(32).optional(),
    nthWeekday: z.object({ nth: z.number().int().min(-1).max(4).refine(n => n !== 0), weekday: z.number().int().min(0).max(6) }).optional(),
  }).nullable(),
});
const conflict = () => NextResponse.json({ error: 'Schedule changed. Refresh and review it again.' }, { status: 409 });

export async function POST(request: Request) {
  const sessionUser = await requireSessionAuth().catch(() => null);
  if (!sessionUser) return new NextResponse(null, { status: 401 });
  const userId = sessionUser.uid;
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const choice = parsed.data;
  let today: string;
  try {
    const zone = new Intl.DateTimeFormat('en', { timeZone: choice.timezone }).resolvedOptions().timeZone;
    today = getZonedToday(zone);
  } catch { return new NextResponse(null, { status: 400 }); }
  if (shiftYMD(today, 1) !== choice.from) return conflict();

  await connectMongo();
  try {
    const saved = await TaskModel.db.transaction(async session => {
      const source = await TaskModel.findOne({ userId, id: choice.taskId, type: 'weekly' }).session(session).lean<TaskDoc>();
      if (!source) return false;
      const key = habitGroupKey(source);
      const siblings = await TaskModel.find({ userId, type: 'weekly', ...habitKeyFilter(key) }).session(session).lean<TaskDoc[]>();
      const rows = activeSeries(siblings.filter(t => habitGroupKey(t) === key), choice.from);
      const status = currentSchedule(rows, choice.from);
      if (!('schedule' in status) || status.schedule.revision !== choice.revision ||
          status.schedule.taskId !== choice.taskId) return false;
      const same = sameFrequency(choice, status.schedule);
      if (choice.mode !== 'none' && !previewDates(choice, choice.from, status.schedule.skipped,
        same ? status.schedule.anchor : choice.from).length) return false;
      const filter = { userId, _id: { $in: rows.map(t => t._id!) } };
      // Changing just the end must not restart an every-other-week interval.
      if (same) {
        if (choice.endDate === status.schedule.endDate) return true;
        const update = choice.endDate ? { $set: { repeatEndDate: choice.endDate } } : { $unset: { repeatEndDate: 1 } };
        const result = await TaskModel.updateMany(filter, update, { session });
        if (result.matchedCount !== rows.length) throw new Error('Series changed');
        return true;
      }
      const result = await TaskModel.updateMany(filter, {
        $set: { repeatEndDate: today, habitKey: key }, $unset: { repeatGroupId: 1 },
      }, { session });
      if (result.matchedCount !== rows.length) throw new Error('Series changed');
      const replacements = futureRows(rows, choice, choice.from, randomUUID);
      if (replacements.length) await TaskModel.insertMany(replacements, { session });
      return true;
    });
    if (!saved) return conflict();
  } catch (error) {
    console.error('Could not change repeat schedule', error);
    return new NextResponse(null, { status: 500 });
  }
  await notifyTaskChanged(userId).catch(error => console.error('Task sync failed', error));
  return NextResponse.json({ ok: true });
}
