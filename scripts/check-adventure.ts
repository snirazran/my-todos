import assert from 'node:assert/strict';
import {
  addTicketToCard,
  adventureCard,
  ticketSlots,
  ADVENTURE_REWARD_FLIES,
  ADVENTURE_SENDOFF_FLIES,
  ADVENTURE_TASK_BOOST_MS,
  ADVENTURE_TRIP_MS,
  adventureBoostMinutes,
  adventureEndsAt,
  buildAdventureStatus,
  formatTripLeft,
  phaseAt,
  reconcileTaskAdventure,
  returnPayoutFlies,
  tripCoversDay,
  withPendingEnergy,
  type AdventureRecord,
} from '../src/lib/adventure/adventure';
import { getZonedYMD } from '../src/lib/utils';
import {
  TRAIN_STORY, STORY_TRAIT_GAIN, findStoryChoice, findStoryEpisode,
  storyEpisodeAt,
} from '../src/lib/adventure/story';
import { FROG_TRAIT_IDS } from '../src/lib/frogTraits';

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

const start = new Date('2026-12-20T10:00:00+02:00');
const base = { today, timezone, now: start.getTime(), flyDaily: null, charge: null };
for (let i = 0; i <= 3; i++) {
  const ids = ['one', 'two', 'three'].slice(0, i);
  const state = buildAdventureStatus({
    ...base, record: null, charge: { day: today, taskIds: ids },
    flyDaily: { date: today, taskIds: ids },
  });
  assert.equal(state.energy, i);
  assert.equal(state.phase, 'charging'); // optimistic counts alone cannot launch
}
// Tap two tasks quickly, then receive the second task's 2/3 receipt while
// the third is still saving. The third receipt may also arrive first.
const one = buildAdventureStatus({ ...base, record: null, charge: { day: today, taskIds: ['one'] } });
const two = buildAdventureStatus({ ...base, record: null, charge: { day: today, taskIds: ['one', 'two'] } });
const riding = buildAdventureStatus({ ...base, record: { ...trip, day: today, startedAt: start } });
assert.equal(withPendingEnergy(one, ['two']).energy, 2);
assert.equal(withPendingEnergy(one, ['two', 'three']).energy, 3);
assert.equal(withPendingEnergy(two, ['two', 'three']).energy, 3);
assert.equal(withPendingEnergy(two, ['three']).energy, 3);
assert.equal(withPendingEnergy(two, ['three']).phase, 'charging');
assert.equal(withPendingEnergy(two, ['two', 'two']).energy, 2);
assert.equal(withPendingEnergy(two, []).energy, 2); // failed third save
assert.equal(withPendingEnergy(riding, ['two']), riding);
assert.equal(reconcileTaskAdventure(two, riding), riding);
assert.equal(reconcileTaskAdventure(riding, two), riding);
assert.equal(reconcileTaskAdventure(two, one), two);
const tomorrow = { ...one, day: '2026-12-21' };
assert.equal(reconcileTaskAdventure(riding, tomorrow), tomorrow);
assert.equal(reconcileTaskAdventure(tomorrow, riding), tomorrow);

assert.equal(ADVENTURE_TRIP_MS, 4 * 3600_000);
assert.equal(ADVENTURE_TASK_BOOST_MS, 30 * 60_000);
assert.equal(ADVENTURE_REWARD_FLIES, 3);
for (let boosts = 0; boosts <= 8; boosts++) {
  const record = {
    ...trip, day: today, startedAt: start, startSeen: false,
    boostTaskIds: Array.from({ length: boosts }, (_, i) => String(i)),
  };
  const state = buildAdventureStatus({ ...base, record, episode: 'train-04' });
  assert.equal(state.episode, 'train-04');
  assert.equal(state.phase, boosts === 8 ? 'returning' : 'away');
  assert.equal(state.energy, 3);
  assert.equal(adventureBoostMinutes(record), 30 * boosts);
  assert.equal(state.endsAt, base.now + (240 - 30 * boosts) * 60_000);
  assert.equal(phaseAt({ ...state, startSeen: true }, base.now), state.phase);
  assert.equal(phaseAt(state, state.endsAt!), 'returning');
  assert.equal(phaseAt({ ...state, returnSeen: true }, state.endsAt!), 'rested');
}
assert.equal(formatTripLeft(ADVENTURE_TRIP_MS), '4h');
assert.equal(formatTripLeft(ADVENTURE_TRIP_MS - ADVENTURE_TASK_BOOST_MS), '3h 30m');

assert.equal(TRAIN_STORY.length, 60);
assert.equal(STORY_TRAIT_GAIN, 1.2);
TRAIN_STORY.forEach((episode, i) => {
  assert.equal(episode.id, `train-${String(i + 1).padStart(2, '0')}`);
  assert.equal(storyEpisodeAt(i), episode);
  assert.equal(findStoryEpisode(episode.id), episode);
  assert.ok(episode.hint && episode.teaser && episode.story && episode.question);
  assert.ok(episode.teaser.length <= 34, episode.teaser);
  assert.ok(!episode.recall || episode.recall.length <= 32, episode.recall);
  assert.ok(episode.story.length <= 80, episode.story);
  assert.ok(episode.question.length <= 26, episode.question);
  assert.deepEqual(episode.choices.map(choice => choice.id), ['a', 'b']);
  assert.notEqual(episode.choices[0].reaction, episode.choices[1].reaction);
  for (const choice of episode.choices) {
    assert.ok(FROG_TRAIT_IDS.includes(choice.trait));
    assert.equal(findStoryChoice(episode, choice.id), choice);
    assert.ok(choice.label && choice.label.length <= 22, choice.label);
    assert.ok(choice.reaction && choice.reaction.length <= 50, choice.reaction);
  }
});
assert.equal(storyEpisodeAt(60).id, 'train-15');

assert.equal(adventureCard({ tickets: { train: 14 } }), 4);
assert.equal(adventureCard({ tickets: { train: 14 }, card: 1 }), 1);
assert.equal(adventureCard(null), 0);
let card = 0;
const gifts = Array.from({ length: 12 }, () => {
  const added = addTicketToCard(card, true);
  card = added.card;
  return added.gift;
});
assert.deepEqual(gifts.flatMap((gift, i) => (gift ? [i + 1] : [])), [5, 10]);
assert.equal(card, 2);
assert.deepEqual(addTicketToCard(4, false), { card: 5, gift: false });
assert.deepEqual(addTicketToCard(5, true), { card: 1, gift: true });
assert.equal(ticketSlots(5), 4);
const unpaid = buildAdventureStatus({ ...base, record: { ...trip, payOnReturn: true } });
assert.equal(unpaid.reward, 3);
assert.equal(buildAdventureStatus({ ...base, record: trip }).reward, 0);
const sending = { ...trip, day: today, startedAt: start, startSeen: false, payOnReturn: true, sendoff: ADVENTURE_SENDOFF_FLIES };
assert.equal(buildAdventureStatus({ ...base, record: sending }).sendoff, ADVENTURE_SENDOFF_FLIES);
assert.equal(buildAdventureStatus({ ...base, record: { ...sending, startSeen: true, sendoffPaid: true } }).sendoff, 0);
assert.equal(buildAdventureStatus({ ...base, record: trip }).sendoff, 0);
assert.equal(buildAdventureStatus({ ...base, record: null }).sendoff, 0);
assert.equal(returnPayoutFlies(sending), 3 + ADVENTURE_SENDOFF_FLIES);
assert.equal(returnPayoutFlies({ ...sending, sendoffPaid: true }), 3);
assert.equal(returnPayoutFlies(trip), 0);
console.log('Adventure flow, ticket card and 60 stories passed.');
