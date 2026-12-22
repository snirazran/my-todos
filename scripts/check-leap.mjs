// Run offline with Node 24 using node scripts/check-leap.mjs.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const source = new URL('../src/', import.meta.url);
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith('@/')) name = new URL(name.slice(2), source).href;
    if ((name.startsWith('file:') || (context.parentURL?.startsWith(source.href) && name.startsWith('.'))) &&
        !/\.(ts|js|mjs)$/.test(name)) name += '.ts';
    return next(name, context);
  },
});
const { LEAP_DEFAULTS } = await import('@/lib/leap/defaults');
const { markTargets, marksMet, promotionProgress, leagueAfterWeek } = await import('@/lib/leap/targets');
const { readLeapWeek, weekKeyFor } = await import('@/lib/leap/week');
const { placeFlies, rankedHops } = await import('@/lib/leap/place');

const monday = '2026-12-21';
const base = {
  todayKey: monday, weekKey: monday, weekStartsOn: 1, timezone: 'Asia/Jerusalem',
};
const task = (id, options = {}) => ({
  id, userId: 'local', text: 'Read', type: 'regular', order: 0, date: monday,
  completed: true, createdAt: new Date(monday), updatedAt: new Date(monday),
  ...options,
});

const repeat = task('repeat', {
  type: 'weekly', date: undefined, repeatStartDate: monday, dayOfWeek: 1,
  habitKey: 'reading', completedDates: [monday, '2026-12-22'],
});
const ledger = readLeapWeek({
  ...base,
  tasks: [
    task('a'), task('b', { completedDates: [monday], lateCompletedDates: [monday] }),
    task('open', { completed: false }), task('old', { date: '2026-12-20' }),
    task('future', { date: '2026-12-28' }), task('practice', { isTutorial: true }),
    task('timer', { type: 'focus-area' }), repeat, { ...repeat, id: 'split' },
  ],
  bankedKeys: ['reading|' + monday, 'deleted|' + monday, 'old|2026-12-20'],
});
assert.equal(ledger.hops, 5);
assert.equal(ledger.activeDays, 2);
assert.equal(ledger.openToday, 1);
assert.equal(ledger.scheduled, 6);
assert.equal(weekKeyFor(monday, 0), '2026-12-20');
assert.equal(weekKeyFor(monday, 1), monday);

const tasks = Array.from({ length: 60 }, (_, i) => task(String(i)));
const week = readLeapWeek({ ...base, tasks });
assert.equal(week.hops, 60);
assert.equal(week.activeDays, 1);
assert.equal(readLeapWeek({ ...base, tasks, bankedKeys: week.hopKeys }).hops, 60);
const undo = readLeapWeek({ ...base, tasks: [task('0', { completed: false })], bankedKeys: week.hopKeys });
assert.equal(undo.hops, 60);
assert.equal(undo.openToday, 0);

assert.equal(rankedHops(week.hopKeys), 10);
assert.equal(rankedHops([...week.hopKeys, 'late|2026-12-22']), 11);
assert.equal(rankedHops([]), 0);
assert.deepEqual([1, 2, 3, 4, 10, 11].map((rank) => placeFlies(rank, 10)), [15, 10, 7, 5, 5, 0]);
assert.equal(placeFlies(1, 9), 0);

LEAP_DEFAULTS.leagues.forEach((_, league) => {
  const goal = 10;
  const targets = markTargets(LEAP_DEFAULTS, league);
  const [hold, gift] = targets;
  assert.equal(gift.target, goal);
  assert.equal(hold.available, false);
  assert.deepEqual(marksMet(targets, goal - 1), []);
  assert.deepEqual(marksMet(targets, goal), ['leap']);
  assert.deepEqual(marksMet(targets, week.hops), ['leap']);
});

let league = 0;
let saved = 0;
for (const expected of [1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4]) {
  const { weeksToAdvance } = LEAP_DEFAULTS.leagues[league];
  for (const hops of [0, 1]) {
    const skipped = leagueAfterWeek(LEAP_DEFAULTS, league, saved, false, hops);
    assert.equal(skipped.leagueWeeks, saved);
    assert.equal(skipped.league, league);
    assert.equal(skipped.outcome, hops ? 'stay' : 'quiet');
  }
  const preview = promotionProgress(weeksToAdvance, saved, true);
  const win = leagueAfterWeek(LEAP_DEFAULTS, league, saved, true, week.hops);
  assert.equal(win.outcome, league === 4 ? 'top' : expected > league ? 'up' : 'stay');
  assert.deepEqual(win.progress, preview);
  saved = win.leagueWeeks;
  league = win.league;
  assert.equal(league, expected);
}
assert.equal(saved, 0);
console.log('Leap task counting, weekly gifts and promotion checks passed.');
