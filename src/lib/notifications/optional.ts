import { randomUUID } from 'node:crypto';
import UserModel from '@/lib/models/User';
import TaskModel, { type TaskDoc } from '@/lib/models/Task';
import { dayCandidateFilter } from '@/lib/taskOccurrence';
import type { Destination } from '@/lib/models/NotificationVisit';
import type { NotificationPrefs } from '@/lib/types/UserDoc';
import { canInterrupt, clockFor, HOUR, MINUTE, routinePaused } from './policy';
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
  category: 'streaks' | 'trainStories' | 'progressNotes' | 'savedDeals' | 'buddyUpdates' | 'flyCatch' | 'weeklyRecap';
  day: string;
  note: Note;
  destination: Destination;
  filter?: Record<string, unknown>;
  writes?: Record<string, unknown>;
  ttl?: number;
};

export async function sendOptional({ userId, category, day, note, destination, filter, writes, ttl }: Request) {
  const now = new Date();
  const lease = randomUUID();
  const routine = category === 'progressNotes';
  const buddy = category === 'buddyUpdates';
  const daily = category !== 'flyCatch';
  const optIn = category === 'savedDeals' || category === 'flyCatch';
  const user = await UserModel.findOneAndUpdate({
    _id: userId, 'notificationPrefs.enabled': true,
    [`notificationPrefs.${category}`]: optIn ? true : { $ne: false },
    ...(daily && { 'notificationPrefs.lastOptionalDay': { $ne: day } }),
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
      (routine && routinePaused(prefs, +now)) || await nearAlarm(userId, now, clock.timezone)) return false;
    const close = Math.min((prefs.quietFrom ?? 21) * 60, category === 'trainStories' ? 1200 : 1260);
    const lifetime = Math.min(ttl ?? HOUR, (close - clock.minute) * MINUTE - now.getSeconds() * 1000);
    sent = await sendNote(userId, prefs.fcmTokens, note, destination, clock.minute < 1020 ? 'day' : 'evening', lifetime);
    return sent;
  } finally {
    if (sent) {
      await UserModel.updateOne(claim, {
        $unset: release,
        $set: {
          ...(daily && { 'notificationPrefs.lastOptionalDay': day }),
          'notificationPrefs.lastNotifiedAt': now,
          ...(buddy && { 'notificationPrefs.lastBuddyAt': now }),
          ...(routine && { 'notificationPrefs.lastRoutineAt': now }),
          ...cursorUpdate(note),
          ...writes,
        },
      });
      if (routine) await UserModel.updateOne({
        _id: userId, 'notificationPrefs.lastRoutineAt': now,
        $or: [{ 'notificationPrefs.lastActiveAt': { $exists: false } }, { 'notificationPrefs.lastActiveAt': { $lt: now } }],
      }, { $inc: { 'notificationPrefs.reminderIgnoredCount': 1 } });
    } else {
      await UserModel.updateOne(claim, { $unset: release });
    }
  }
}
