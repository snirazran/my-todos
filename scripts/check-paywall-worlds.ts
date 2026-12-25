import assert from 'node:assert/strict';
import { buildPaywallSessions, type PaywallEventRow } from '../src/lib/analytics/report/paywallSessions';
import { paywallWorldTables } from '../src/lib/analytics/report/paywallWorlds';
import { createWorldLog, type WorldLog } from '../src/lib/plus/worldLog';

let clock = Date.parse('2026-12-26T10:00:00Z');
const rows: PaywallEventRow[] = [];

function showing(session: string, userId: string, placement: string, play: (log: WorldLog, send: (name: string, more?: Partial<PaywallEventRow>) => void, wait: (seconds: number) => void) => void, variant = 'plus_worlds_v1') {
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
assert.deepEqual(sessions.map(({ userId }) => userId), ['u1', 'u2', 'u3']);
assert.deepEqual(sessions[0].visits.map(({ world, source, exit, touches, seconds }) => [world, source, exit, touches, seconds]), [
  ['packs', 'entry', 'world', 2, 6],
  ['packs', 'replay', 'world', 0, 4],
  ['firefly', 'next', 'plans', 1, 10],
  ['firefly', 'back', 'plans', 0, 2],
]);
assert.equal(sessions[1].visits.length, 1);

const [designs, worlds, depth, buyers] = paywallWorldTables(sessions, new Map([['u1', 'paid' as const]]));
assert.deepEqual(designs.rows, [
  { design: 'Worlds (Dec 2026)', people: 2, shown: 2, plans: 50, tapped: 50, bought: 1, conversion: 50, paid: 100, seconds: 3 },
  { design: 'Before the worlds', people: 1, shown: 1, plans: 0, tapped: 0, bought: 0, conversion: 0, paid: null, seconds: 9 },
]);
assert.deepEqual(worlds.rows, [
  { world: 'Firefly', shown: 2, first: 1, touched: 50, finished: 0, replayed: 0, seconds: 3, plans: 50, closed: 50, buyers: 1, conversion: 50 },
  { world: 'Packs', shown: 1, first: 1, touched: 100, finished: 100, replayed: 100, seconds: 5, plans: 0, closed: 0, buyers: 0, conversion: 100 },
]);
assert.deepEqual(depth.rows.map(({ group, shown, bought }) => [group, shown, bought]), [
  ['Saw 1 world', 1, 0], ['Saw 2 worlds', 1, 1], ['Saw 3 worlds', 0, 0], ['Saw 4 or more', 0, 0],
  ['Only watched', 1, 0], ['Played with a finger', 1, 1],
]);
assert.deepEqual(buyers.rows, [{
  date: '2026-12-26', placement: 'first_gift', route: 'Packs → Firefly', last: 'Firefly',
  touches: 3, minutes: 1, plan: 'yearly', status: 'Paying after trial',
}]);
for (const table of paywallWorldTables([], new Map())) assert.deepEqual(table.rows, []);

console.log('paywall worlds: all checks passed');
