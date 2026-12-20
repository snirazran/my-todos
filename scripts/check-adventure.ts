import assert from 'node:assert/strict';
import {
  adventureEndsAt,
  buildAdventureStatus,
  phaseAt,
  tripCoversDay,
  type AdventureRecord,
} from '../src/lib/adventure/adventure';
import { getZonedYMD } from '../src/lib/utils';

const timezone = 'Asia/Jerusalem';
const today = '2026-12-20';
const trip: AdventureRecord = {
  day: '2026-12-19',
  startedAt: '2026-12-19T23:15:00+02:00',
  journey: 'train',
  startSeen: true,
  reward: 3,
};

function status(record: AdventureRecord, time: string) {
  const now = Date.parse(time);
  const result = buildAdventureStatus({
    record, now, timezone, today: getZonedYMD(new Date(now), timezone),
    charge: null,
    flyDaily: { date: today, taskIds: ['a', 'b', 'c'] },
  });
  assert.equal(phaseAt(result, now), result.phase);
  return result;
}

const boosted = { ...trip, boostTaskIds: ['a', 'b', 'c'] };
const away = status(boosted, '2026-12-20T00:10:00+02:00');
assert.equal(away.phase, 'away');
assert.equal(away.tripDay, trip.day);
assert.equal(away.endsAt, Date.parse('2026-12-20T01:45:00+02:00'));
assert.equal(phaseAt(away, adventureEndsAt(boosted)), 'returning');
assert.equal(phaseAt({ ...away, returnSeen: true }, adventureEndsAt(boosted)), 'rested');

// An ordinary return also consumes the local day, even without a boost.
const home = { ...trip, returnSeen: true };
assert.equal(status(home, '2026-12-20T04:00:00+02:00').phase, 'rested');
assert.equal(status(home, '2026-12-21T00:01:00+02:00').phase, 'charging');
assert.equal(status(home, '2026-12-21T00:01:00+02:00').energy, 0);

// A task at 00:05 cuts a remaining 15 minutes off a 20:15 departure.
// Its nominal boosted end is yesterday, but the frog was still away today.
const late = {
  ...home, startedAt: '2026-12-19T20:15:00+02:00',
  boostTaskIds: ['a'], lastBoostDay: today,
};
assert.equal(status(late, '2026-12-20T00:06:00+02:00').phase, 'rested');
assert.equal(tripCoversDay(late, today, timezone), true);
assert.equal(tripCoversDay({ ...late, lastBoostDay: trip.day }, today, timezone), false);
assert.equal(tripCoversDay(null, today, timezone), false);
console.log('Adventure rollover checks passed.');
