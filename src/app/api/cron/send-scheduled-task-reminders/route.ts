export const dynamic = 'force-dynamic';

import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import { dayCandidateFilter } from '@/lib/taskOccurrence';
import { taskNote } from '@/lib/notifications/frogVoice';
import type { NotificationPrefs } from '@/lib/types/UserDoc';
import { clockFor, MINUTE } from '@/lib/notifications/policy';
import { cursorUpdate, sendNote } from '@/lib/notifications/send';
import { candidateDates, occurrences, dueGroups } from '@/lib/notifications/schedule';

const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectMongo();

  const now = new Date();
  const users = await UserModel.find({
    'notificationPrefs.enabled': true,
    'notificationPrefs.fcmTokens': { $exists: true, $ne: [] },
  })
    .select('_id notificationPrefs')
    .lean<{ _id: unknown; notificationPrefs: NotificationPrefs }[]>()
    .exec();

  const results: Array<{ userId: string; sent: number; checked: number }> = [];

  // Fetch candidate tasks in bounded batches instead of issuing one query per user.
  const tasksByUser = new Map<string, TaskDoc[]>();
  for (let i = 0; i < users.length; i += 100) {
    const batch = users.slice(i, i + 100);
    const candidates = await TaskModel.find({
      $or: batch.flatMap((user) => {
        const userId = String(user._id);
        const prefs = user.notificationPrefs;
        return candidateDates(now, clockFor(prefs, now).timezone).map((date) =>
          dayCandidateFilter(userId, date),
        );
      }),
      startTime: { $exists: true, $ne: '' },
      reminder: { $exists: true, $ne: '' },
    }).lean<TaskDoc[]>().exec();
    for (const task of candidates) {
      const key = String(task.userId);
      const bucket = tasksByUser.get(key) ?? [];
      bucket.push(task);
      tasksByUser.set(key, bucket);
    }
  }

  for (const user of users) {
    const userId = String(user._id);
    const prefs = user.notificationPrefs;
    const { timezone } = clockFor(prefs, now);
    const tasks = tasksByUser.get(userId) ?? [];
    const snoozes = prefs.snoozes ?? [];
    const items = occurrences(tasks, candidateDates(now, timezone), timezone).map(item => {
      const snooze = snoozes.find(entry => entry.key === item.key);
      return snooze ? { ...item, due: +new Date(snooze.due), snoozed: true } : { ...item, snoozed: false };
    });
    const keyFor = (item: typeof items[number]) =>
      item.snoozed ? item.key + ':snooze:' + item.due : item.key;
    const due = dueGroups(items.filter(i => !i.task.reminderSentKeys?.includes(keyFor(i))), +now);
    const lease = randomUUID();
    if (due.length) {
      const claim = await UserModel.updateOne({
        _id: userId, 'notificationPrefs.enabled': true,
        $or: [
          { 'notificationPrefs.alarmLease': { $exists: false } },
          { 'notificationPrefs.alarmLease.until': { $lt: now } },
        ],
      }, { $set: { 'notificationPrefs.alarmLease': { id: lease, until: new Date(+now + 2 * MINUTE) } } });
      if (!claim.modifiedCount) continue;
    }
    let sentForUser = 0;
    try {
      const cursors = { ...prefs.copyCursor };
      const sentSnoozes = new Set<string>();
      for (const group of due) {
        const claimed: typeof items = [];
        let sent = false;
        try {
          for (const item of group.sort((a, b) => a.task.id.localeCompare(b.task.id))) {
            const { task } = item;
            const key = keyFor(item);
            const result = await TaskModel.updateOne({
              userId, id: task.id, reminder: task.reminder, startTime: task.startTime,
              deletedAt: { $exists: false }, completedDates: { $ne: item.date },
              ...(task.type === 'regular' && { completed: { $ne: true } }),
              reminderSentKeys: { $ne: key },
            }, { $addToSet: { reminderSentKeys: key } });
            if (result.modifiedCount === 1) claimed.push(item);
          }
          if (!claimed.length) continue;
          const note = taskNote(claimed, +now, timezone, prefs.taskPreviews === true, cursors);
          if (claimed.length === 1 && claimed[0].snoozed) {
            note.body = 'Ten minutes, as requested. I kept an eye on the clock.';
            note.template = 'snooze';
          }
          sent = await sendNote(userId, prefs.fcmTokens, note, {
            type: 'scheduled_task_reminder', path: '/',
            targets: claimed.map(({ task, date, key }) => ({ id: task.id, date, key })),
          }, 'scheduled', 30 * MINUTE);
          if (sent) {
            sentForUser++;
            claimed.filter(item => item.snoozed).forEach(item => sentSnoozes.add(item.key));
            if (note.bucket) cursors[note.bucket] = note.cursor!;
            await UserModel.updateOne({ _id: userId }, {
              $set: { 'notificationPrefs.lastScheduledAt': now, ...cursorUpdate(note) },
            });
          }
        } finally {
          if (!sent) await Promise.all(claimed.map(item => TaskModel.updateOne(
            { userId, id: item.task.id }, { $pull: { reminderSentKeys: keyFor(item) } },
          )));
        }
      }

      if (snoozes.length) {
        const day = clockFor(prefs, now).day;
        const clear = snoozes.filter(s => s.date < day || +new Date(s.due) < +now - 10 * MINUTE ||
          sentSnoozes.has(s.key));
        if (clear.length) await UserModel.updateOne({ _id: userId },
          { $pull: { 'notificationPrefs.snoozes': { key: { $in: clear.map(s => s.key) } } } });
      }
    } finally {
      if (due.length) await UserModel.updateOne(
        { _id: userId, 'notificationPrefs.alarmLease.id': lease },
        { $unset: { 'notificationPrefs.alarmLease': 1 } },
      );
    }
    results.push({ userId, sent: sentForUser, checked: tasks.length });
  }

  return NextResponse.json({
    ok: true,
    users: results.length,
    sent: results.reduce((sum, result) => sum + result.sent, 0),
    results,
  });
}
