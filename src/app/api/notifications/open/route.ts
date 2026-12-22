import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import NotificationVisit from '@/lib/models/NotificationVisit';
import UserModel from '@/lib/models/User';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import type { UserDoc } from '@/lib/types/UserDoc';
import { isCompletedOnDate, occursOnDate } from '@/lib/taskOccurrence';
import { boardingTasks, giftTasks, readyTasks } from '@/lib/notifications/goals';
import { clockFor, MINUTE } from '@/lib/notifications/policy';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { adventureStartedAt, buildAdventureStatus } from '@/lib/adventure/adventure';
import { storyEpisodeAt } from '@/lib/adventure/story';

export async function POST(req: NextRequest) {
  const userId = await requireUserId().catch(() => null);
  if (!userId) return NextResponse.json({}, { status: 401 });
  const body = await req.json().catch(() => null);
  const id = body?.visit;
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) return NextResponse.json({}, { status: 400 });
  await connectMongo();
  const now = new Date();
  const filter = { _id: id, userId, expiresAt: { $gt: now } };
  const visit = await NotificationVisit.findOne(filter).lean();
  if (!visit) return NextResponse.json({}, { status: 404 });
  const { destination, properties } = visit;
  const { type, path, day, targets = [], trip, episode, nextCount, mail } = destination;
  if (!visit.openedAt) {
    const first = await NotificationVisit.updateOne({ ...filter, openedAt: { $exists: false } }, { $set: { openedAt: now } });
    const platform = body.platform === 'ios' || body.platform === 'android' ? body.platform : 'web';
    if (first.modifiedCount) await recordAnalyticsEvent({ userId, name: 'notification_opened', platform, properties }).catch(() => {});
  }
  if (path !== '/') return NextResponse.json({ path });
  const user = await UserModel.findById(userId)
    .select('notificationPrefs.timezone adventure adventureBook adventureCharge wardrobe.flyDaily').lean<UserDoc>();
  if (!user) return NextResponse.json({}, { status: 404 });
  const clock = clockFor(user.notificationPrefs ?? {}, now);
  const { day: today, timezone } = clock;
  const stale = NextResponse.json({ path: '/', type: 'updated' });
  if (day && day !== today) return stale;
  if (type === 'adventure_back') {
    const record = user.adventure;
    if (!record || record.talk || adventureStartedAt(record) !== trip ||
      storyEpisodeAt(user.adventureBook?.story?.next ?? 0).id !== episode) return stale;
    return NextResponse.json({ path, type, trip, episode });
  }
  let tasks = targets.length ? await TaskModel.find({
    userId, id: { $in: targets.map(t => t.id) }, deletedAt: { $exists: false },
  }).lean<TaskDoc[]>() : [];
  if (type === 'train_ready') {
    const status = buildAdventureStatus({ record: user.adventure, charge: user.adventureCharge,
      flyDaily: user.wardrobe?.flyDaily, timezone, today, now: +now });
    tasks = boardingTasks(status, readyTasks(tasks, clock));
  } else if (type === 'leap_reminder') {
    tasks = await giftTasks(userId, clock, readyTasks(tasks, clock));
  }
  const items = targets.flatMap(({ id, date, key }) => {
    const task = tasks.find(t => t.id === id);
    if (!task || !occursOnDate(task, date, timezone)) return [];
    const done = isCompletedOnDate(task, date);
    if (!done && key && key !== `${date}:${id}:${task.startTime}:${task.reminder}`) return [];
    return [{ id, date, text: task.text, done }];
  });
  if (targets.length && !items.length && !nextCount) return stale;
  if (body.snooze) {
    const target = targets.find(t => t.id === body.snooze);
    if (!target?.key || type !== 'scheduled_task_reminder' ||
        !items.some(t => !t.done && t.id === target.id && t.date === today)) return stale;
    const due = new Date(+now + 10 * MINUTE);
    if (clockFor({ timezone }, due).day !== today) return NextResponse.json({ error: 'different_day' }, { status: 409 });
    await UserModel.updateOne({ _id: userId, 'notificationPrefs.snoozes.key': { $ne: target.key } },
      { $push: { 'notificationPrefs.snoozes': { ...target, due } } });
    return NextResponse.json({ snoozed: true });
  }
  return NextResponse.json({ path, type, day, items, nextCount, today, mail });
}
