import assert from 'node:assert/strict';
import { trialDates, type TrialPeriod } from '../src/lib/plus/trialDates';
import { dayKeyIn, hourIn, trialReminderDue } from '../src/lib/plus/trialReminderDue';
import type { PlusSubscriptionSnapshot } from '../src/lib/revenuecat';

const HOUR = 60 * 60 * 1000;
const TICK = HOUR / 2;
const ZONES = ['Asia/Jerusalem', 'America/New_York', 'America/Los_Angeles', 'Australia/Lord_Howe', 'Asia/Kolkata', 'Pacific/Kiritimati', 'UTC'];
const WEEKS = ['2026-12-25', '2026-03-05', '2026-03-24', '2026-10-22', '2026-10-29'];
const TRIALS: TrialPeriod[] = [{ unit: 'W', count: 1 }, { unit: 'D', count: 3 }];

const trialOf = (expiresAt: Date, more: Partial<PlusSubscriptionSnapshot> = {}) =>
  ({ periodType: 'trial', willRenew: true, expiresAt: expiresAt.toISOString(), ...more }) as PlusSubscriptionSnapshot;

function sentAt(sub: PlusSubscriptionSnapshot, from: number, tz: string) {
  const end = Date.parse(sub.expiresAt!);
  for (let now = from; now < end; now += TICK) if (trialReminderDue(sub, now, tz)) return now;
  return null;
}

let checked = 0;
for (const tz of ZONES) {
  process.env.TZ = tz;
  for (const week of WEEKS) {
    for (let start = Date.parse(`${week}T00:07:00Z`), last = start + 48 * HOUR; start < last; start += 3 * HOUR) {
      for (const trial of TRIALS) {
        const { end, reminder, hasReminder } = trialDates(trial, new Date(start));
        assert.ok(hasReminder);
        const sent = sentAt(trialOf(end), start + 45_000, tz);
        const label = `${tz} ${new Date(start).toISOString()} ${trial.count}${trial.unit}`;
        assert.ok(sent, `${label}: never sent`);
        assert.equal(dayKeyIn(new Date(sent), tz), dayKeyIn(reminder, tz), `${label}: wrong day`);
        const hour = hourIn(new Date(sent), tz);
        assert.ok(hour >= 9 && hour < 21, `${label}: sent at ${hour}:00`);
        assert.ok(end.getTime() - sent > 24 * HOUR, `${label}: less than a day to cancel`);
        checked += 1;
      }
    }
  }
}

const end = new Date('2027-01-01T16:00:00Z');
const noon = Date.parse('2026-12-30T12:00:00Z');
assert.ok(trialReminderDue(trialOf(end), noon, 'UTC'));
assert.ok(!trialReminderDue(trialOf(end), noon - 24 * HOUR, 'UTC'));
assert.ok(!trialReminderDue(trialOf(end, { willRenew: false }), noon, 'UTC'));
assert.ok(!trialReminderDue(trialOf(end, { periodType: 'normal' }), noon, 'UTC'));
assert.ok(!trialReminderDue(trialOf(end, { trialReminderFor: end.toISOString() }), noon, 'UTC'));
assert.ok(!trialReminderDue(trialOf(end), end.getTime(), 'UTC'));
assert.ok(trialReminderDue(trialOf(end), noon + 24 * HOUR, 'UTC'));

console.log(`trial reminders: ${checked} trials reminded on the promised day`);
