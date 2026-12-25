import assert from 'node:assert/strict';
import { buildPaywallSessions, type PaywallEventRow } from '../src/lib/analytics/report/paywallSessions';
import { paywallWorldTables } from '../src/lib/analytics/report/paywallWorlds';
import { planJourney, type Journey } from '../src/lib/plus/journey';
import { getPlusContext } from '../src/lib/plusPaywall';
import { BONUS_SHELF, createWorldLog, type WorldLog } from '../src/lib/plus/worldLog';

let clock = Date.parse('2026-12-26T10:00:00Z');
const rows: PaywallEventRow[] = [];

function showing(session: string, userId: string, placement: string, play: (log: WorldLog, send: (name: string, more?: Partial<PaywallEventRow>) => void, wait: (seconds: number) => void) => void, variant = 'plus_three_v1') {
  const send = (name: string, more: Partial<PaywallEventRow> = {}) => {
    rows.push({ session, userId, name, placement, variant, at: new Date(clock), ...more });
  };
  const log = createWorldLog((name, { seconds_elapsed: seconds, ...properties }) => send(name, { seconds, ...properties } as Partial<PaywallEventRow>), () => clock);
  send('paywall_viewed');
  play(log, send, (seconds) => { clock += seconds * 1000; });
}

showing('a', 'u1', 'first_gift', (log, send, wait) => {
  log.touch();
  log.enter('packs', 'tab');
  log.touch();
  log.touch();
  wait(6);
  log.finish();
  log.enter('packs', 'replay');
  wait(4);
  log.enter('firefly', 'next');
  log.touch();
  wait(10);
  log.leave('plans');
  send('paywall_step_viewed', { step: 'checkout' });
  wait(20);
  send('paywall_step_viewed', { step: 'offer' });
  log.enter('firefly', 'next');
  wait(2);
  log.leave('plans');
  assert.deepEqual(log.summary(), { world: 'firefly', worlds_seen: 2, touches: 3 });
  send('paywall_cta_tapped', { plan: 'yearly' });
  wait(18);
  send('purchase_started');
  send('purchase_completed', { environment: 'PRODUCTION' });
});
showing('e', 'u5', 'settings_menu', (log, _, wait) => {
  log.enter('firefly', 'tab');
  wait(5);
  log.enter(BONUS_SHELF, 'button');
  log.touch();
  wait(2);
  log.enter('coach', 'bonus');
  log.finish();
  wait(7);
  assert.deepEqual(log.summary(), { world: 'coach', worlds_seen: 2, touches: 1 });
  log.leave('plans');
});
showing('b', 'u2', 'settings_menu', (log, send, wait) => {
  log.enter('firefly', 'tab');
  wait(3);
  log.leave('closed');
  log.leave('closed');
  send('paywall_dismissed', { seconds: 3 });
});
showing('c', 'u3', 'settings_menu', (_, send) => send('paywall_dismissed', { seconds: 9 }), 'plus_playground_v3');
showing('d', 'u4', 'settings_menu', (log, send) => {
  log.enter('firefly', 'entry');
  send('purchase_completed', { environment: 'SANDBOX' });
});

const sessions = buildPaywallSessions(rows);
assert.deepEqual(sessions.map(({ userId }) => userId), ['u1', 'u5', 'u2', 'u3']);
assert.deepEqual(sessions[0].visits.map(({ world, source, exit, touches, seconds }) => [world, source, exit, touches, seconds]), [
  ['packs', 'entry', 'world', 2, 6],
  ['packs', 'replay', 'world', 0, 4],
  ['firefly', 'next', 'plans', 1, 10],
  ['firefly', 'back', 'plans', 0, 2],
]);
assert.deepEqual(sessions[1].visits.map(({ world, source, exit }) => [world, source, exit]), [
  ['firefly', 'entry', 'world'], ['bonuses', 'button', 'world'], ['coach', 'bonus', 'plans'],
]);
assert.equal(sessions[2].visits.length, 1);

const [designs, worlds, depth, buyers] = paywallWorldTables(sessions, new Map([['u1', 'paid' as const]]));
assert.deepEqual(designs.rows, [
  { design: 'Three worlds + bonuses (Dec 2026)', people: 3, shown: 3, plans: 33.3, tapped: 33.3, bought: 1, conversion: 33.3, paid: 100, seconds: 3 },
  { design: 'Before the worlds', people: 1, shown: 1, plans: 0, tapped: 0, bought: 0, conversion: 0, paid: null, seconds: 9 },
]);
assert.deepEqual(worlds.rows, [
  { world: 'Firefly', shown: 3, first: 2, picked: 0, touched: 33.3, finished: 0, replayed: 0, seconds: 4, plans: 33.3, closed: 33.3, buyers: 1, conversion: 33.3 },
  { world: 'Packs', shown: 1, first: 1, picked: 0, touched: 100, finished: 100, replayed: 100, seconds: 5, plans: 0, closed: 0, buyers: 0, conversion: 100 },
  { world: 'Bonus shelf', shown: 1, first: 0, picked: 0, touched: 100, finished: 0, replayed: 0, seconds: 2, plans: 0, closed: 0, buyers: 0, conversion: 0 },
  { world: 'AI Coach', shown: 1, first: 0, picked: 1, touched: 0, finished: 100, replayed: 0, seconds: 7, plans: 100, closed: 0, buyers: 0, conversion: 0 },
]);
assert.deepEqual(depth.rows.map(({ group, shown, bought }) => [group, shown, bought]), [
  ['Saw 1 world', 1, 0], ['Saw 2 worlds', 2, 1], ['Saw 3 worlds', 0, 0], ['Saw 4 or more', 0, 0],
  ['Opened the bonuses', 1, 0], ['Did not open the bonuses', 2, 1],
  ['Only watched', 1, 0], ['Played with a finger', 2, 1],
]);
assert.deepEqual(buyers.rows, [{
  date: '2026-12-26', placement: 'first_gift', route: 'Packs → Firefly', last: 'Firefly',
  touches: 3, minutes: 1, plan: 'yearly', status: 'Paying after trial',
}]);
for (const table of paywallWorldTables([], new Map())) assert.deepEqual(table.rows, []);

type Guest = Parameters<typeof planJourney>[0];
const plan = (placement: string, more: Partial<Guest> = {}): Journey => {
  const journey = planJourney({ placement, context: getPlusContext(placement), hasOffer: false, fromPreview: false, hasSeason: true, ...more });
  const all = [...journey.main, ...journey.extras];
  assert.equal(journey.main.length, 3, placement);
  assert.equal(new Set(all).size, all.length, placement);
  return journey;
};
assert.deepEqual(plan('settings_menu').main, ['companion', 'gifts', 'season']);
assert.equal(plan('settings_menu').extras.length, 12);
assert.deepEqual(plan('settings_menu', { hasSeason: false }).main, ['companion', 'gifts', 'rest']);
assert.equal(plan('settings_menu', { hasSeason: false }).extras.includes('season'), false);
assert.deepEqual(plan('first_gift').main, ['gifts', 'companion', 'season']);
assert.deepEqual(plan('after_ad_quest_reward_double').main, ['quests', 'companion', 'gifts']);
assert.deepEqual(plan('season_plus_track').main, ['season', 'companion', 'gifts']);
assert.deepEqual(plan('plus_preview_offer', { fromPreview: true }).main, ['recap', 'companion', 'gifts']);
for (const [placement, first] of [
  ['shop_plus_slot', 'special'], ['wardrobe_looks', 'looks'], ['wishlist_slots', 'wishlist'], ['quick_add_tag_limit', 'tags'],
  ['insights_weekly', 'coach'], ['streak_rescue', 'rest'], ['shop_reroll', 'refresh'], ['trade_reroll', 'trade'], ['leap_leagues', 'leap'],
] as const) {
  const { main, extras } = plan(placement);
  assert.deepEqual([main[0], extras.includes(first), extras.includes('season')], [first, false, true], placement);
}
const locked = plan('shop_plus_slot', { hasOffer: true });
assert.deepEqual([locked.main[0], locked.extras.includes('special')], ['offer', false]);

console.log('paywall worlds: all checks passed');
