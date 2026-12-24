// src/app/api/notifications/track-activity/route.ts
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';

import { clockFor, elapsed, HOUR } from '@/lib/notifications/policy';
import type { NotificationPrefs } from '@/lib/types/UserDoc';

export async function POST(req: NextRequest) {
  let uid: string;
  try {
    uid = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  await connectMongo();
  const user = await UserModel.findById(uid).select('notificationPrefs').lean<{ notificationPrefs?: NotificationPrefs }>();
  const prefs: Partial<NotificationPrefs> = user?.notificationPrefs ?? {};
  const now = new Date();
  const { minute, day, timezone } = clockFor({ timezone: body.timezone || prefs.timezone }, now);
  const history = prefs.eveningActivity ?? [];
  const sample = minute >= 17 * 60 && minute < 22 * 60 &&
    !history.some(entry => entry.day === day) &&
    [prefs.lastNotifiedAt, prefs.lastScheduledAt, prefs.lastBuddyAt].every(at => elapsed(+now, at) >= 2 * HOUR);
  await UserModel.updateOne({ _id: uid }, {
    $set: {
      'notificationPrefs.timezone': timezone,
      'notificationPrefs.lastActiveAt': now,
      ...(prefs.helloSent?.ignored && elapsed(+now, prefs.helloSent.at) < 3 * HOUR &&
        { 'notificationPrefs.helloSent.ignored': 0 }),
      ...(sample && { 'notificationPrefs.eveningActivity': [...history.slice(-13), { day, minute }] }),
    },
  });
  return NextResponse.json({ ok: true });
}
