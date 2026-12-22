import type { NotificationPrefs } from '@/lib/types/UserDoc';
import { routinePaused } from './policy';

export const switches = {
  streaks: 'Streak reminders',
  trainStories: 'Train stories',
  progressNotes: 'One task from a trip or gift',
  weeklyRecap: 'Weekly recap',
  savedDeals: 'Saved items in the shop',
  buddyUpdates: 'Shared task updates',
  socialInvites: 'Friend and buddy requests',
  friendGifts: 'Gifts and stickers',
  flyCatch: 'Daily Fly Catch',
  taskPreviews: 'Show task titles in reminders',
};

export function publicPreferences(prefs: Partial<NotificationPrefs>, now: number) {
  return {
    streaks: prefs.streaks !== false,
    trainStories: prefs.trainStories !== false,
    progressNotes: prefs.progressNotes !== false,
    weeklyRecap: prefs.weeklyRecap ?? (prefs.progressNotes !== false),
    savedDeals: prefs.savedDeals === true,
    buddyUpdates: prefs.buddyUpdates !== false,
    socialInvites: prefs.socialInvites !== false,
    friendGifts: prefs.friendGifts !== false,
    flyCatch: prefs.flyCatch === true,
    taskPreviews: prefs.taskPreviews === true,
    quietFrom: prefs.quietFrom ?? 21,
    eveningMinutes: prefs.eveningMinutes ?? null,
    paused: routinePaused(prefs, now),
  };
}

export function preferenceChange(key: string, value: unknown) {
  if (Object.prototype.hasOwnProperty.call(switches, key) && typeof value === 'boolean') {
    return { [`notificationPrefs.${key}`]: value };
  }
  if (key === 'resume' && value === true) return { 'notificationPrefs.reminderIgnoredCount': 0 };
  if (key === 'quietFrom' && (value === 19 || value === 20 || value === 21))
    return { 'notificationPrefs.quietFrom': value };
  if (key === 'eveningMinutes' && (value === null ||
      (typeof value === 'number' && value >= 1020 && value <= 1230 && value % 30 === 0)))
    return { 'notificationPrefs.eveningMinutes': value };
  return null;
}
