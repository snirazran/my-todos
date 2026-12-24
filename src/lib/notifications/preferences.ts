import type { NotificationPrefs } from '@/lib/types/UserDoc';
import type { Pace } from './policy';

export const switches = {
  dailyHello: 'Daily hello',
  streaks: 'Streak reminders',
  trainStories: 'Train stories',
  giftsWaiting: 'Gifts waiting for us',
  weeklyRecap: 'Weekly recap',
  savedDeals: 'Saved items in the shop',
  buddyUpdates: 'Shared task updates',
  socialInvites: 'Friend and buddy requests',
  friendGifts: 'Gifts and stickers',
  flyCatch: 'Thorn Hop',
  taskPreviews: 'Show task names',
};

export const paces: Record<Pace, { label: string; hint: string }> = {
  daily: { label: 'Daily', hint: 'Up to two a day' },
  weekly: { label: 'Weekly', hint: 'Up to one a week' },
  news: { label: 'Big news only', hint: 'Gifts, saved streaks, recaps' },
  off: { label: 'Not at all', hint: 'Only what you set yourself' },
};

const frogNotes = ['dailyHello', 'streaks', 'trainStories', 'giftsWaiting', 'weeklyRecap'] as const;

export function publicPreferences(prefs: Partial<NotificationPrefs>) {
  const chatty = prefs.progressNotes !== false;
  return {
    pace: prefs.pace ?? 'daily' as Pace,
    dailyHello: prefs.dailyHello ?? chatty,
    streaks: prefs.streaks !== false,
    trainStories: prefs.trainStories !== false,
    giftsWaiting: prefs.giftsWaiting ?? chatty,
    weeklyRecap: prefs.weeklyRecap ?? chatty,
    savedDeals: prefs.savedDeals === true,
    buddyUpdates: prefs.buddyUpdates !== false,
    socialInvites: prefs.socialInvites !== false,
    friendGifts: prefs.friendGifts !== false,
    flyCatch: prefs.flyCatch === true,
    taskPreviews: prefs.taskPreviews !== false,
    quietFrom: prefs.quietFrom ?? 21,
    eveningMinutes: prefs.eveningMinutes ?? null,
  };
}

export type PublicPreferences = ReturnType<typeof publicPreferences>;

export function frogIsQuiet(prefs: PublicPreferences) {
  return prefs.pace === 'off' || frogNotes.every(key => !prefs[key]);
}

export function preferenceChange(key: string, value: unknown) {
  if (Object.prototype.hasOwnProperty.call(switches, key) && typeof value === 'boolean') {
    return { [`notificationPrefs.${key}`]: value };
  }
  if (key === 'frogNotes' && value === true) {
    return Object.fromEntries([['notificationPrefs.pace', 'daily'], ...frogNotes.map(note => [`notificationPrefs.${note}`, true])]);
  }
  if (key === 'pace' && typeof value === 'string' && Object.prototype.hasOwnProperty.call(paces, value))
    return { 'notificationPrefs.pace': value };
  if (key === 'quietFrom' && (value === 19 || value === 20 || value === 21))
    return { 'notificationPrefs.quietFrom': value };
  if (key === 'eveningMinutes' && (value === null ||
      (typeof value === 'number' && value >= 1020 && value <= 1230 && value % 30 === 0)))
    return { 'notificationPrefs.eveningMinutes': value };
  return null;
}
