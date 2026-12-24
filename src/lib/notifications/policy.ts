import type { NotificationPrefs } from '@/lib/types/UserDoc';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

export function localClock(timezone: string, now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
  });
  const parts = Object.fromEntries(formatter.formatToParts(now).map(p => [p.type, p.value]));
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    minute: Number(parts.hour) * 60 + Number(parts.minute),
    now: now.getTime(), timezone,
  };
}

export type Clock = ReturnType<typeof localClock>;

export function clockFor(prefs: Partial<NotificationPrefs>, now = new Date()) {
  try {
    return localClock(prefs.timezone || 'UTC', now);
  } catch {
    return localClock('UTC', now);
  }
}

export function elapsed(now: number, date?: Date | string | null) {
  return date ? now - new Date(date).getTime() : Infinity;
}

export function eveningTime(prefs: Partial<NotificationPrefs>, day: string) {
  const cutoff = (prefs.quietFrom ?? 21) * 60 - 30;
  if (prefs.eveningMinutes != null) return Math.min(cutoff, prefs.eveningMinutes);
  function recent(history: NotificationPrefs['eveningActivity']) {
    const samples = new Map<string, number>();
    for (const entry of history ?? []) {
      const age = Date.parse(day) - Date.parse(entry.day);
      if (age >= 0 && age < 14 * 24 * HOUR) samples.set(entry.day, entry.minute);
    }
    return samples;
  }
  const tasks = recent(prefs.eveningTasks);
  const samples = tasks.size >= 3 ? tasks : recent(prefs.eveningActivity);
  const values = Array.from(samples.values()).sort((a, b) => a - b);
  const median = values[Math.floor(values.length / 2)];
  return Math.min(cutoff, values.length < 3 ? 1200 : Math.max(1020, Math.round(median / 30) * 30 - 30));
}

export function inEvening(prefs: Partial<NotificationPrefs>, clock: Clock) {
  const start = eveningTime(prefs, clock.day);
  return clock.minute >= start && clock.minute < start + 30;
}

export const DAILY_NOTES = 2;

export function notesToday(prefs: Partial<NotificationPrefs>, day: string) {
  return prefs.lastOptionalDay === day ? prefs.optionalCount ?? DAILY_NOTES : 0;
}

export type Pace = 'daily' | 'weekly' | 'news' | 'off';

export function paceAllows(prefs: Partial<NotificationPrefs>, now: number, news: boolean) {
  const { pace = 'daily' } = prefs;
  if (pace === 'weekly') return elapsed(now, prefs.lastNotifiedAt) >= 6.5 * 24 * HOUR;
  return pace === 'daily' || (pace === 'news' && news);
}

export function opensAt(prefs: Partial<NotificationPrefs>) {
  return prefs.hello?.learned ? Math.min(540, prefs.hello.minute) : 540;
}

type Timer = { status?: string; endsAt?: string | null; finished?: boolean };
export function inQuietHours(prefs: Partial<NotificationPrefs>, { minute }: Clock, opens = 540) {
  return minute < opens || minute >= (prefs.quietFrom ?? 21) * 60;
}

export function isFocusing(now: number, timer?: Timer | null) {
  return timer?.status === 'running' && !timer.finished && (!timer.endsAt || Date.parse(timer.endsAt) > now);
}

export function canInterrupt(prefs: NotificationPrefs, clock: Clock, timer?: Timer | null) {
  const { now } = clock;
  return prefs.enabled === true && !!prefs.fcmTokens?.length &&
    !inQuietHours(prefs, clock, opensAt(prefs)) && !isFocusing(now, timer) &&
    elapsed(now, prefs.lastActiveAt) >= 30 * MINUTE &&
    elapsed(now, prefs.lastScheduledAt) > 30 * MINUTE &&
    elapsed(now, prefs.lastSocialAt) >= 30 * MINUTE &&
    elapsed(now, prefs.lastBuddyAt) >= 4 * HOUR &&
    elapsed(now, prefs.lastNotifiedAt) >= 4 * HOUR;
}

export function freshTrip(end: number, clock: Clock) {
  return clock.minute >= 540 && clock.minute < 1200 &&
    clock.now >= end && clock.now - end < 2 * HOUR &&
    localClock(clock.timezone, new Date(end)).day === clock.day;
}
