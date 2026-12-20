export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import { getAdminMessaging } from '@/lib/firebaseAdmin';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { getZonedYMD } from '@/lib/utils';
import {
  addDaysYMD,
  dayCandidateFilter,
  isCompletedOnDate,
  occursOnDate,
} from '@/lib/taskOccurrence';
import {
  taskReminderLine,
  type CopyCursors,
} from '@/lib/notifications/frogVoice';
import type { NotificationPrefs } from '@/lib/types/UserDoc';
import { taskReminderMinutes } from '@/lib/chatReminder';

const CRON_SECRET = process.env.CRON_SECRET;
const LOOKBACK_MS = 10 * 60 * 1000;

// Advance alerts can precede midnight and follow-ups can cross into tomorrow.
function candidateDates(now: Date, timezone: string) {
  const today = getZonedYMD(now, timezone);
  const horizon = getZonedYMD(new Date(now.getTime() + 3600000), timezone);
  const start = getZonedYMD(new Date(now.getTime() - LOOKBACK_MS - 30 * 60_000), timezone);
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

async function sendTaskReminder({
  userId,
  tokens,
  task,
  body,
}: {
  userId: string;
  tokens: string[];
  task: TaskDoc;
  body: string;
}) {
  if (!tokens.length) return 0;

  const messaging = getAdminMessaging();
  const invalidTokens: string[] = [];
  let sent = 0;
  const title = task.text;

  for (const token of tokens) {
    try {
      await messaging.send({
        token,
        notification: { title, body },
        data: {
          type: 'scheduled_task_reminder',
          taskId: task.id,
          path: '/',
        },
        android: {
          priority: 'high' as const,
          notification: {
            channelId: 'task_reminders',
            icon: 'ic_notification',
            color: '#4CAF50',
          },
        },
        apns: {
          payload: {
            aps: {
              alert: { title, body },
              sound: 'default',
            },
          },
        },
      });
      sent++;
    } catch (error) {
      const err = error as { code?: string; message?: string } | undefined;
      if (
        err?.code === 'messaging/registration-token-not-registered' ||
        err?.code === 'messaging/invalid-registration-token'
      ) {
        invalidTokens.push(token);
      }
      console.error('FCM scheduled task reminder failed:', err?.message);
    }
  }

  if (invalidTokens.length > 0) {
    await UserModel.updateOne(
      { _id: userId },
      { $pull: { 'notificationPrefs.fcmTokens': { $in: invalidTokens } } },
    );
  }

  if (sent > 0) {
    await recordAnalyticsEvent({
      userId,
      name: 'notification_sent',
      properties: { notification_type: 'scheduled_task_reminder' },
    });
  }

  return sent;
}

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
        return candidateDates(now, prefs.timezone || 'UTC').map((date) =>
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
    const timezone = prefs.timezone || 'UTC';
    const dates = candidateDates(now, timezone);

    const tasks = tasksByUser.get(userId) ?? [];

    let sentForUser = 0;
    const cursors: CopyCursors = { ...(prefs.copyCursor ?? {}) };
    const cursorWrites: Record<string, number> = {};

    for (const task of tasks) {
      const reminder = task.reminder ?? 'at_time';
      const offset = taskReminderMinutes(reminder);
      if (offset === undefined || !task.startTime) continue;

      const reminderDate = dates.find((date) => {
        if (!occursOnDate(task, date, timezone) || isCompletedOnDate(task, date)) return false;
        const startAt = zonedWallTimeToUtc(date, task.startTime!, timezone);
        const elapsed = now.getTime() - (startAt.getTime() - offset * 60_000);
        return elapsed >= 0 && elapsed <= LOOKBACK_MS;
      });
      if (!reminderDate) continue;

      const reminderKey = `${reminderDate}:${task.id}:${task.startTime}:${reminder}`;
      const claim = await TaskModel.updateOne(
        {
          userId,
          id: task.id,
          reminder,
          startTime: task.startTime,
          reminderSentKeys: { $ne: reminderKey },
        },
        { $addToSet: { reminderSentKeys: reminderKey } },
      );

      if (claim.modifiedCount !== 1) continue;

      const line = taskReminderLine(reminder, cursors);
      cursors[line.bucket] = line.cursor;
      cursorWrites[`notificationPrefs.copyCursor.${line.bucket}`] = line.cursor;

      sentForUser += await sendTaskReminder({
        userId,
        tokens: prefs.fcmTokens ?? [],
        task,
        body: line.body,
      });
    }

    if (Object.keys(cursorWrites).length > 0) {
      await UserModel.updateOne({ _id: userId }, { $set: cursorWrites });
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
