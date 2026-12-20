import { reminderToMinutes } from './calendar/reminders';

export const reminderKeys = ['at_time', '5m', '10m', '15m', '30m', '1h', 'after_30m'] as const;
export type Reminder = (typeof reminderKeys)[number];

// Older messages in device history used true for a reminder at the start.
export function reminderKey(value?: Reminder | boolean): Reminder | undefined {
  return value === true ? 'at_time' : value || undefined;
}

export const reminderLabels: Record<Reminder, string> = {
  at_time: 'At start',
  '5m': '5 min before',
  '10m': '10 min before',
  '15m': '15 min before',
  '30m': '30 min before',
  '1h': '1 hour before',
  after_30m: '30 min after',
};

// The app supports a follow-up. Calendar providers only get advance offsets.
export function taskReminderMinutes(key?: string) {
  return key === 'after_30m' ? -30 : reminderToMinutes(key);
}
