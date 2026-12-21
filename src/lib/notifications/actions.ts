import UserModel from '@/lib/models/User';
import NotificationVisit from '@/lib/models/NotificationVisit';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { clockFor, HOUR } from './policy';

type Action =
  | { kind: 'visit'; day: string; count: number }
  | { kind: 'task'; id: string; date: string }
  | { kind: 'story'; trip: number; episode: string };

export async function recordNotificationAction(userId: string, action: Action) {
  try {
    const now = new Date();
    const match = action.kind === 'task'
      ? { 'destination.targets': { $elemMatch: { id: action.id, date: action.date } } }
      : action.kind === 'story'
        ? { 'destination.trip': action.trip, 'destination.episode': action.episode }
        : { 'destination.day': action.day, 'destination.nextCount': action.count };
    const row = await NotificationVisit.findOneAndUpdate({
      userId, createdAt: { $gte: new Date(+now - 2 * HOUR) }, actionAt: { $exists: false }, ...match,
    }, { $set: { actionAt: now } }, { sort: { createdAt: -1 }, projection: { properties: 1 } }).lean();
    if (row) await recordAnalyticsEvent({
      userId, name: 'notification_action', properties: { ...row.properties, moment: action.kind },
    });
  } catch {
    console.error('Could not record notification outcome');
  }
}

export async function recordTaskTime(userId: string, timezone: string) {
  const now = new Date();
  const { day, minute } = clockFor({ timezone }, now);
  const cutoff = new Date(+now - 2 * HOUR);
  try {
    await UserModel.updateOne({ _id: userId, 'notificationPrefs.enabled': true }, {
      $set: { 'notificationPrefs.lastActiveAt': now, 'notificationPrefs.reminderIgnoredCount': 0 },
    });
    if (minute < 1020 || minute >= 1320) return;
    await UserModel.updateOne({
      _id: userId, 'notificationPrefs.enabled': true,
      'notificationPrefs.eveningTasks.day': { $ne: day },
      $nor: ['lastNotifiedAt', 'lastScheduledAt', 'lastBuddyAt']
        .map(key => ({ [`notificationPrefs.${key}`]: { $gte: cutoff } })),
    }, { $push: { 'notificationPrefs.eveningTasks': { $each: [{ day, minute }], $slice: -14 } } });
  } catch {
    console.error('Could not record reminder timing');
  }
}
