import type { PlusSubscriptionSnapshot } from '@/lib/revenuecat';
import { trialReminderAt } from '@/lib/plus/trialDates';

const QUIET_START_HOUR = 21;
const QUIET_END_HOUR = 9;
const LAST_CHANCE_MS = 10 * 60 * 60 * 1000;

export function hourIn(date: Date, tz: string) {
  try {
    return parseInt(
      new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: 'numeric',
        hour12: false,
      }).format(date),
      10,
    );
  } catch {
    return date.getUTCHours();
  }
}

export function dayKeyIn(date: Date, tz: string) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function isQuietHour(date: Date, tz: string) {
  const hour = hourIn(date, tz);
  return hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR;
}

export function trialReminderDue(
  sub: PlusSubscriptionSnapshot | null | undefined,
  now: number,
  tz: string,
) {
  if (!sub || sub.periodType !== 'trial' || !sub.willRenew || !sub.expiresAt) {
    return false;
  }
  if (sub.trialReminderFor === sub.expiresAt) return false;
  const end = new Date(sub.expiresAt);
  const left = end.getTime() - now;
  if (left <= 0) return false;
  const today = new Date(now);
  if (dayKeyIn(today, tz) < dayKeyIn(trialReminderAt(end), tz)) return false;
  return !isQuietHour(today, tz) || left <= LAST_CHANCE_MS;
}
