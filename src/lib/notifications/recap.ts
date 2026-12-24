import type { NotificationPrefs } from '@/lib/types/UserDoc';
import { dowFromYMD, type WeekStartDay } from '@/lib/weekStart';
import { notesToday, opensAt, type Clock } from './policy';

export function recapDue(prefs: Partial<NotificationPrefs>, clock: Clock, startsOn: WeekStartDay) {
  return (prefs.weeklyRecap ?? (prefs.progressNotes !== false)) &&
    clock.minute >= opensAt(prefs) && clock.minute < 720 &&
    !notesToday(prefs, clock.day) && clock.day !== prefs.lastRecapDay &&
    dowFromYMD(clock.day) === startsOn;
}
