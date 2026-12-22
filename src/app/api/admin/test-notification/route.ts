// src/app/api/admin/test-notification/route.ts
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUserId as requireUserId } from '@/lib/adminAuth';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import {
  dayCandidateFilter,
  isCompletedOnDate,
  occursOnDate,
} from '@/lib/taskOccurrence';
import { getAdminMessaging } from '@/lib/firebaseAdmin';
import type { NotificationPrefs } from '@/lib/types/UserDoc';

import { companionNote, frogTitle, streakNote, trainNote } from '@/lib/notifications/frogVoice';
import { storyEpisodeAt } from '@/lib/adventure/story';

const NOTIFICATION_TEMPLATES = [
  { id: 'streak', label: 'Streak · day eight', template: () => streakNote('', 7, [], false).body },
  { id: 'story', label: 'Train story', template: () => trainNote('', storyEpisodeAt(0), 0).body },
  { id: 'train', label: 'Ready to board', template: () => companionNote('', 'train').body },
  { id: 'gift', label: 'Weekly gift', template: () => companionNote('', 'gift').body },
  { id: 'game', label: 'Thorn Hop', template: () => companionNote('', 'game').body },
];

function getTodayInTz(tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')!.value;
    const m = parts.find((p) => p.type === 'month')!.value;
    const d = parts.find((p) => p.type === 'day')!.value;
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

/**
 * GET /api/admin/test-notification
 * Returns available templates and the user's task count
 */
export async function GET() {
  let uid: string;
  try {
    uid = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectMongo();

  const user = await UserModel.findById(uid, { notificationPrefs: 1, frogName: 1 }).lean();
  const prefs = (user as any)?.notificationPrefs as
    | NotificationPrefs
    | undefined;
  const tz = prefs?.timezone || 'UTC';
  const todayYMD = getTodayInTz(tz);

  const tasks = await TaskModel.find(dayCandidateFilter(uid, todayYMD))
    .lean<TaskDoc[]>()
    .exec();

  const uncompleted = tasks.filter(
    (t) => occursOnDate(t, todayYMD, tz) && !isCompletedOnDate(t, todayYMD),
  );

  const templates = NOTIFICATION_TEMPLATES.map((t) => ({
    id: t.id,
    label: t.label,
    preview: t.template(),
  }));

  return NextResponse.json({
    taskCount: uncompleted.length,
    hasTokens: !!prefs?.fcmTokens?.length,
    tokenCount: prefs?.fcmTokens?.length ?? 0,
    templates,
  });
}

/**
 * POST /api/admin/test-notification
 * Body: { templateId: string }
 * Sends a test notification to the current user's registered devices
 */
export async function POST(req: NextRequest) {
  let uid: string;
  try {
    uid = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { templateId } = body;

  await connectMongo();

  const user = await UserModel.findById(uid, { notificationPrefs: 1, frogName: 1 }).lean();
  const prefs = (user as any)?.notificationPrefs as
    | NotificationPrefs
    | undefined;

  if (!prefs?.fcmTokens?.length) {
    return NextResponse.json(
      {
        error:
          'No FCM tokens registered. Open the app on a mobile device first.',
      },
      { status: 400 },
    );
  }

  const template = NOTIFICATION_TEMPLATES.find((t) => t.id === templateId);
  if (!template) {
    return NextResponse.json({ error: 'Invalid template' }, { status: 400 });
  }

  const messageBody = template.template();
  const messaging = getAdminMessaging();
  let sentCount = 0;
  const errors: string[] = [];

  for (const token of prefs.fcmTokens) {
    try {
      await messaging.send({
        token,
        notification: {
          title: frogTitle(user?.frogName),
          body: messageBody,
        },
        data: { type: 'test_notification' },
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
              alert: { title: frogTitle(user?.frogName), body: messageBody },
              sound: 'default',
            },
          },
        },
      });
      sentCount++;
    } catch {
      errors.push('Push provider rejected the test.');
    }
  }

  return NextResponse.json({
    ok: true,
    sent: sentCount,
    totalTokens: prefs.fcmTokens.length,
    message: messageBody,
    errors: errors.length ? errors : undefined,
  });
}
