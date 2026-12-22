import { reminderKey, reminderKeys } from '@/lib/chatReminder';
import { z } from 'zod';
import { NextResponse } from 'next/server';
import TaskModel from '@/lib/models/Task';
import UserModel from '@/lib/models/User';
import { normalizeRepeatRule } from '@/lib/taskOccurrence';

const state = z.object({
  title: z.string().trim().min(1).max(100),
  date: z.iso.date(),
  time: z.union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)]),
  days: z.array(z.number().int().min(0).max(6)).max(7),
  every: z
    .object({
      freq: z.enum(['daily', 'weekly', 'monthly']),
      interval: z.number().int().min(1).max(100),
      byMonthday: z.array(z.number().int().min(-1).max(31)).max(31).optional(),
      nthWeekday: z
        .object({
          nth: z.number().int().min(-1).max(4),
          weekday: z.number().int().min(0).max(6),
        })
        .optional(),
    })
    .optional(),
  tagId: z.string().max(128).optional(),
  reminder: z.union([z.boolean(), z.enum(reminderKeys)]).optional(),
  notes: z.string().max(3000).optional(),
});
const edit = z.object({
  batchId: z.uuid(),
  taskId: z.uuid(),
  before: state,
  after: state,
});

// Chat creates either a single dated task or a single custom weekly rule.
// Only edit those shapes. Never rewrite a progressed, split or shared series.
export async function editChatTask(userId: string, input: unknown) {
  const parsed = edit.safeParse(input);
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid goal' }, { status: 400 });
  const { before, after, batchId, taskId } = parsed.data;
  if (after.reminder && !after.time)
    return NextResponse.json(
      { error: 'Choose a reminder time' },
      { status: 400 },
    );
  if (
    after.tagId &&
    before.tagId !== after.tagId &&
    !(await UserModel.exists({ _id: userId, 'tags.id': after.tagId }))
  )
    return NextResponse.json({ error: 'Unknown tag' }, { status: 400 });
  const retagged = before.tagId !== after.tagId;
  const filter = {
    userId,
    id: taskId,
    creationBatchId: batchId,
    completed: { $ne: true },
    'completedDates.0': { $exists: false },
    'suppressedDates.0': { $exists: false },
    'movedDates.0': { $exists: false },
    'frogodoroSessions.0': { $exists: false },
    'checklist.0': { $exists: false },
    bondId: null,
    repeatGroupId: null,
    habitKey: null,
    deletedAt: null,
    repeatEndDate: null,
    text: before.title,
    startTime: before.time || null,
    endTime: null,
    reminder: reminderKey(before.reminder) ?? null,
    ...(before.notes !== after.notes ? { notes: before.notes ?? { $in: [null, ''] } } : {}),
    ...(retagged
      ? before.tagId
        ? { tags: [before.tagId] }
        : { $or: [{ 'tags.0': { $exists: false } }, { autoTagged: true }] }
      : {}),
    ...(before.every
      ? {
          type: 'weekly',
          repeatMode: 'custom',
          repeatStartDate: before.date,
          'repeatRule.freq': before.every.freq,
          'repeatRule.interval': before.every.interval,
          ...(before.every.freq === 'weekly' && before.days.length
            ? { 'repeatRule.byWeekday': before.days }
            : {}),
        }
      : before.days.length
        ? {
            type: 'weekly',
            repeatMode: 'custom',
            repeatStartDate: before.date,
            'repeatRule.freq': 'weekly',
            'repeatRule.interval': 1,
            'repeatRule.byWeekday': before.days,
          }
        : { type: 'regular', date: before.date }),
  };
  const days = Array.from(new Set(after.days)).sort();
  const rule = after.every
    ? normalizeRepeatRule(
        {
          ...after.every,
          ...(after.every.freq === 'weekly' && days.length ? { byWeekday: days } : {}),
        },
        after.date,
      )
    : days.length
      ? { freq: 'weekly' as const, interval: 1, byWeekday: days }
      : null;
  if (after.every && !rule)
    return NextResponse.json({ error: 'Invalid goal' }, { status: 400 });
  const updated = await TaskModel.updateOne(filter, {
    $set: {
      text: after.title,
      ...(retagged ? { tags: after.tagId ? [after.tagId] : [] } : {}),
      ...(after.time ? { startTime: after.time } : {}),
      ...(after.reminder ? { reminder: reminderKey(after.reminder) } : {}),
      ...(before.notes !== after.notes ? { notes: after.notes ?? '' } : {}),
      ...(rule
        ? {
            type: 'weekly',
            repeatMode: 'custom',
            repeatStartDate: after.date,
            repeatRule: rule,
          }
        : { type: 'regular', date: after.date }),
    },
    $unset: {
      ...(!after.time ? { startTime: 1 } : {}),
      ...(!after.reminder ? { reminder: 1 } : {}),
      ...(rule
        ? { date: 1, dayOfWeek: 1 }
        : { repeatMode: 1, repeatRule: 1, repeatStartDate: 1 }),
    },
  });
  if (!updated.matchedCount)
    return NextResponse.json(
      { error: 'Check the latest task on your board before editing.' },
      { status: 409 },
    );
  return NextResponse.json({ ok: true });
}
