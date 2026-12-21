import type { NotificationPrefs } from '@/lib/types/UserDoc';
import { dowFromYMD, type WeekStartDay } from '@/lib/weekStart';
import type { Clock } from './policy';

export function recapDue(prefs: Partial<NotificationPrefs>, clock: Clock, startsOn: WeekStartDay) {
  return (prefs.weeklyRecap ?? (prefs.progressNotes !== false)) &&
    clock.minute >= 540 && clock.minute < 720 &&
    clock.day !== prefs.lastOptionalDay && clock.day !== prefs.lastRecapDay &&
    dowFromYMD(clock.day) === startsOn;
}
