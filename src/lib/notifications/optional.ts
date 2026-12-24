import { randomUUID } from 'node:crypto';
import UserModel from '@/lib/models/User';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import { dayCandidateFilter } from '@/lib/taskOccurrence';
import type { Destination } from '@/lib/models/NotificationVisit';
import type { NotificationPrefs } from '@/lib/types/UserDoc';
import { canInterrupt, clockFor, DAILY_NOTES, HOUR, MINUTE, notesToday, paceAllows } from './policy';
import { publicPreferences } from './preferences';
import { candidateDates, occurrences } from './schedule';
import type { Note } from './frogVoice';
import { cursorUpdate, sendNote } from './send';

export async function nearAlarm(userId: string, now: Date, timezone: string) {
  const radius = 30 * MINUTE;
  const dates = candidateDates(now, timezone, radius);
  const tasks = await TaskModel.find({
    $or: dates.map(date => dayCandidateFilter(userId, date)),
    startTime: { $exists: true, $ne: '' }, reminder: { $exists: true, $ne: '' },
  }).lean<TaskDoc[]>();
  return occurrences(tasks, dates, timezone).some(item => Math.abs(item.due - +now) <= radius);
}

type Request = {
  userId: string;
  category: 'dailyHello' | 'streaks' | 'trainStories' | 'giftsWaiting' | 'savedDeals' | 'buddyUpdates' | 'flyCatch' | 'weeklyRecap';
  news?: boolean;
  day: string;
  note: Note;
  destination: Destination;
  filter?: Record<string, unknown>;
  writes?: Record<string, unknown>;
  ttl?: number;
};

export async function sendOptional({ userId, category, news = false, day, note, destination, filter, writes, ttl }: Request) {
  const now = new Date();
  const lease = randomUUID();
  const buddy = category === 'buddyUpdates';
  const daily = category !== 'flyCatch';
  const optIn = category === 'savedDeals' || category === 'flyCatch';
  const user = await UserModel.findOneAndUpdate({
    _id: userId, 'notificationPrefs.enabled': true,
    [`notificationPrefs.${category}`]: optIn ? true : { $ne: false },
    ...(daily && { $nor: [{
      'notificationPrefs.lastOptionalDay': day,
      'notificationPrefs.optionalCount': { $not: { $lt: DAILY_NOTES } },
    }] }),
    $or: [
      { 'notificationPrefs.lease': { $exists: false } },
      { 'notificationPrefs.lease.until': { $lt: now } },
    ],
    ...filter,
  }, { $set: { 'notificationPrefs.lease': { id: lease, until: new Date(+now + 5 * MINUTE) } } },
  { projection: { notificationPrefs: 1, activeFrogodoroTimer: 1 } })
    .lean<{ notificationPrefs: NotificationPrefs; activeFrogodoroTimer?: Parameters<typeof canInterrupt>[2] }>();
  if (!user) return false;
  const prefs = user.notificationPrefs;
  const clock = clockFor(prefs, now);
  const claim = { _id: userId, 'notificationPrefs.lease.id': lease };
  const release = { 'notificationPrefs.lease': 1 };
  let sent = false;
  try {
    if (day !== clock.day || !canInterrupt(prefs, clock, user.activeFrogodoroTimer) ||
      prefs.snoozes?.some(s => Math.abs(+new Date(s.due) - +now) <= 30 * MINUTE) ||
      !publicPreferences(prefs)[category] || (!buddy && !paceAllows(prefs, +now, news)) ||
      await nearAlarm(userId, now, clock.timezone)) return false;
    const close = Math.min((prefs.quietFrom ?? 21) * 60, category === 'trainStories' ? 1200 : 1260);
    const lifetime = Math.min(ttl ?? HOUR, (close - clock.minute) * MINUTE - now.getSeconds() * 1000);
    sent = await sendNote(userId, prefs.fcmTokens, note, destination, clock.minute < 1020 ? 'day' : 'evening', lifetime);
    return sent;
  } finally {
    if (sent) {
      await UserModel.updateOne(claim, {
        $unset: release,
        $set: {
          ...(daily && {
            'notificationPrefs.lastOptionalDay': day,
            'notificationPrefs.optionalCount': notesToday(prefs, day) + 1,
          }),
          'notificationPrefs.lastNotifiedAt': now,
          ...(buddy && { 'notificationPrefs.lastBuddyAt': now }),
          ...cursorUpdate(note),
          ...writes,
        },
      });
    } else {
      await UserModel.updateOne(claim, { $unset: release });
    }
  }
}
