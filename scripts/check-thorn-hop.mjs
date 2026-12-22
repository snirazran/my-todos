import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const source = new URL('../src/', import.meta.url);
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith('@/')) name = new URL(name.slice(2) + '.ts', source).href;
    if (context.parentURL?.startsWith(source.href) && name.startsWith('.') && !name.endsWith('.ts')) name += '.ts';
    return next(name, context);
  },
});
const { flyDay, flyStreak } = await import('../src/lib/flyChallenge.ts');
const { flyGameReward, sanitizeFlyGameName } = await import('../src/lib/flyGame.ts');
const { beatenShare, placeOf, raceCall, raceRows, raceTargets } = await import('../src/lib/flyRace.ts');
const { HOP, SLOT, createHop, gapSize, hopSeed, replayHop, wallFor } = await import('../src/lib/thornHop.ts');

const end = Date.parse('2026-12-31T23:59:59.999Z');
assert.equal(flyDay(end).resetsAt, end + 1);
assert.equal(flyDay(end + 1).day, '2027-01-01');
assert.equal(flyDay(end + 1).yesterday, '2026-12-31');
assert.equal(flyStreak(['2026-12-30', '2026-12-31'], '2027-01-01'), 2);
assert.equal(flyStreak(['2026-12-30', '2027-01-01'], '2027-01-01'), 1);
assert.equal(flyStreak(['2026-12-30'], '2027-01-01'), 0);
assert.equal(flyGameReward(0), 0);
assert.equal(flyGameReward(1), 5);
assert.equal(flyGameReward(999), 15);
assert.equal(sanitizeFlyGameName('  <Jelly>  '), 'Jelly');

const SPARE = 3;
const REST = 6;
const FREE = [HOP.top + HOP.bubble + SPARE, HOP.water - HOP.bubble - SPARE];

function clear(x, y, wall, tip, slot) {
  if (slot < 0 || slot >= HOP.slots) return true;
  const middle = HOP.top + (slot + .5) * SLOT;
  return [middle - SLOT / 2, middle + SLOT / 2].every(base => {
    const dx = tip - wall, dy = middle - base;
    const along = Math.max(0, Math.min(1, ((x - wall) * dx + (y - base) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(wall + dx * along - x, base + dy * along - y) > HOP.bubble + SPARE;
  });
}

function opening(x, dir, { gap, thorns }) {
  const wall = dir > 0 ? HOP.width - HOP.trunk : HOP.trunk;
  if ((wall - x) * dir > HOP.thorn + HOP.bubble + SPARE) return FREE;
  const size = HOP.slots - thorns.length, tip = wall - dir * HOP.thorn;
  const range = [HOP.top + (gap + size / 2) * SLOT, HOP.top + (gap + size / 2) * SLOT];
  while (range[0] > FREE[0] && clear(x, range[0] - 1, wall, tip, gap - 1)) range[0]--;
  while (range[1] < FREE[1] && clear(x, range[1] + 1, wall, tip, gap + size)) range[1]++;
  return range;
}

function solve(seed, trees) {
  let x = HOP.width / 2, dir = 1, tree = 0, wall = wallFor(seed, 0, 4);
  let states = [{ y: 330, vy: 0, since: REST, tap: null }];
  for (let tick = 0; ; tick++) {
    x += dir * Math.min(HOP.topSpeed, HOP.speed + tree * HOP.speedGain) / 60;
    const [low, high] = opening(x, dir, wall);
    const next = new Map();
    for (const state of states) {
      for (const tap of tick ? state.since >= REST ? [false, true] : [false] : [true]) {
        const vy = (tap ? -HOP.kick : state.vy) + HOP.gravity / 60, y = state.y + vy / 60;
        if (y < low || y > high) continue;
        const key = Math.round(y / 6) * 100 + Math.round(vy / 60);
        if (!next.has(key)) next.set(key, { y, vy, since: tap ? 1 : state.since + 1, tap: tap ? { tick, before: state.tap } : state.tap });
      }
    }
    states = [...next.values()];
    assert(states.length, 'No way through seed ' + seed + ' past tree ' + tree);
    const edge = HOP.trunk + HOP.bubble;
    if (dir > 0 ? x < HOP.width - edge : x > edge) continue;
    x = dir > 0 ? HOP.width - edge : edge;
    dir = -dir;
    if (++tree === trees) break;
    wall = wallFor(seed, tree, wall.gap);
  }
  const taps = [];
  for (let tap = states[0].tap; tap; tap = tap.before) taps.unshift(tap.tick);
  return taps;
}

const seeds = new Set();
for (let i = 0; i < 366; i++) {
  const day = new Date(Date.parse('2027-01-01') + i * 86_400_000).toISOString().slice(0, 10);
  const seed = hopSeed(day);
  assert(!seeds.has(seed));
  seeds.add(seed);
  let gap = 4;
  for (let tree = 0; tree < 120; tree++) {
    const wall = wallFor(seed, tree, gap);
    const { thorns } = wall;
    assert(wall.gap >= gap - 4 && wall.gap <= gap + 4);
    gap = wall.gap;
    const size = gapSize(tree);
    assert(size >= 2 && gap >= 0 && gap + size <= HOP.slots);
    assert.deepEqual(thorns, Array.from({ length: HOP.slots }, (_, slot) => slot).filter(slot => slot < gap || slot >= gap + size));
  }
  const taps = solve(seed, 80);
  const replayed = replayHop(seed, taps);
  assert(replayed.trees >= 80);
  assert.deepEqual(replayed, replayHop(seed, taps));
}

const ladder = [[0, 5], [1, 56], [3, 40], [9, 20], [20, 3], [33, 1]].map(([score, count], i) => ({ score, count, name: 'P' + i }));
const friend = (name, score, passedYou) => ({ name, score, passedYou, me: false });
assert.equal(placeOf(ladder, 33), 1);
assert.equal(placeOf(ladder, 9), 5);
assert.equal(beatenShare(ladder, 34), 100);
assert.equal(beatenShare([], 4), null);
assert.equal(raceCall({ friends: [friend('Dan', 7, true)], ladder }, 5).title, 'Dan passed you!');
assert.equal(raceCall({ friends: [friend('Maya', 9), friend('Dan', 4)], ladder }, 5).title, 'Maya is 4 ahead of you');
assert.equal(raceCall({ friends: [friend('Maya', 9)], ladder }, 10).tone, 'lead');
assert.deepEqual(raceRows({ friends: [friend('Maya', 9), friend('Dan', 4), friend('Lior', null)], ladder }, 5).rows.map(row => row.name), ['Maya', 'You', 'Dan']);
assert.equal(raceTargets({ friends: [], ladder }, 0, 0, 0).at(-1).kind, 'lead');
for (let best = 0; best < 40; best++) assert(raceCall({ friends: [], ladder }, best));

const seed = hopSeed('2027-01-01');
assert.equal(replayHop(seed, [0]).score <= 1, true);
for (const bad of [null, {}, [], [1], [0, 0], [0, 5, 4], [0, 1.5], [0, '9'], [0, HOP.maxTicks], [0, 5000], Array(7000).fill(0)]) {
  assert.equal(replayHop(seed, bad), null);
}
console.log('Thorn Hop checks passed: 366 daily courses can be passed for 80 trees with room to spare, replays match, bad runs are refused.');
