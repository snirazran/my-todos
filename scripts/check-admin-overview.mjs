import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overviewCounters, overviewStart } from '../src/lib/analytics/overview.ts';

const now = new Date('2027-01-02T12:00:00Z');
const start = overviewStart(now);
const day = (ago, tasks = 0, hour = 10) => {
  const first = new Date(now);
  first.setUTCDate(first.getUTCDate() - ago);
  first.setUTCHours(hour);
  return { first, index: Math.floor((first - start) / 86400000), tasks };
};

test('today compares at the same UTC time but returns use all of yesterday', () => {
  const counters = overviewCounters(now);
  counters.addPlayer([day(1, 0, 20), day(0, 3)]);
  counters.addPlayer([day(1, 1, 12)]);
  counters.addPlayer([day(0)]);
  const { periods: [today], trend } = counters.snapshot(start, [{ _id: day(0).index, count: 1 }]);
  assert.deepEqual(today, {
    length: 1, start: '2027-01-02', end: '2027-01-02', partial: false,
    active: 2, previous: 1, baseline: 2, returned: 1, tasks: 3, finishers: 1, signups: 1,
  });
  assert.equal(trend.length, 60);
  assert.equal(trend.at(-1).date, '2027-01-01');
  assert.equal(trend.at(-1).active, 2);
});

test('weekly and monthly counts deduplicate people, not task completions', () => {
  const counters = overviewCounters(now);
  counters.addPlayer([day(7, 4), day(8), day(6, 3), day(30), day(60)]);
  counters.addPlayer([day(14), day(1)]);
  counters.addPlayer([day(0, 7)]);
  counters.addPlayer([day(31), day(61), day(60)]);
  counters.addPlayer([day(15, 2)]);
  const { periods: [, week, month], trend } = counters.snapshot(start, [
    { _id: day(7).index, count: 2 }, { _id: day(8).index, count: 3 },
  ]);
  assert.deepEqual(week, {
    length: 7, start: '2026-12-26', end: '2027-01-01', partial: false,
    active: 2, previous: 2, baseline: 2, returned: 2, tasks: 7, finishers: 1, signups: 2,
  });
  assert.deepEqual(month, {
    length: 30, start: '2026-12-03', end: '2027-01-01', partial: false,
    active: 3, previous: 2, baseline: 2, returned: 1, tasks: 9, finishers: 2, signups: 5,
  });
  assert.equal(trend[0].returned, 1);
  assert.equal(trend.at(-6).returned, 1);
  assert.equal(trend.at(-5).active, 0);
});

test('unavailable history stays distinct from a tracked period with zero activity', () => {
  const counters = overviewCounters(now);
  assert.ok(counters.snapshot(null, []).periods.every(p => p.partial && p.previous === null));
  counters.addPlayer([day(7), day(0, 1)]);
  const { periods: [today, week, month] } = counters.snapshot(day(7).first, []);
  assert.equal(today.previous, 0);
  assert.equal(today.returned, 0);
  assert.equal(week.partial, false);
  assert.equal(week.returned, null);
  assert.equal(week.previous, null);
  assert.equal(month.partial, true);
  assert.equal(month.active, 1);
  assert.equal(month.baseline, null);
});
