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
const { flyGameReward, sanitizeFlyGameName, seededFlyGameRandom } = await import('../src/lib/flyGame.ts');
const { beatenShare, placeOf, raceCall, raceRows, raceTargets } = await import('../src/lib/flyRace.ts');
const { HOP, SLOT, createHop, gapSize, hopSeed, replayHop, thornCount, wallFor } = await import('../src/lib/thornHop.ts');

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

function crossing(game, random, taps) {
  const { hop } = game;
  const tree = hop.trees;
  const early = 90 + random() * 460, late = random() < .4 ? early : 90 + random() * 460;
  const turn = 60 + random() * 180, slack = 14 + random() * 26;
  const free = random() < .6;
  let last = -99, next = hop.tick + Math.floor(random() * 30);
  while (!hop.over && hop.trees === tree) {
    const aim = (hop.x - 180) * hop.dir + 122 < turn ? early : late;
    const tap = !hop.tick || (free ? hop.tick >= next : hop.y > aim + slack && hop.vy > -120 && hop.tick - last >= 7);
    if (tap) {
      taps.push(last = hop.tick);
      next = last + 8 + Math.floor(random() * 28);
    }
    game.step(tap);
  }
  return !hop.over;
}

export function solve(seed, trees, options = 24) {
  const game = createHop(seed);
  const random = seededFlyGameRandom(seed + 1);
  const trail = [];
  let state = { ...game.hop }, taps = [], work = 0;
  while (game.hop.trees < trees) {
    assert(++work < 6000, 'No way through seed ' + seed + ' past tree ' + game.hop.trees);
    let best = null;
    for (let i = 0; i < options * (best ? 1 : 6); i++) {
      Object.assign(game.hop, state);
      const added = [];
      if (!crossing(game, random, added)) continue;
      const middle = HOP.top + (game.hop.gap + gapSize(game.hop.trees) / 2) * SLOT;
      const worth = random() * 40 - Math.abs(game.hop.y - middle) - Math.abs(game.hop.vy) / 40;
      if (!best || worth > best.worth) best = { worth, state: { ...game.hop }, taps: added };
    }
    if (best) {
      trail.push({ state, count: taps.length });
      state = best.state;
      taps.push(...best.taps);
    } else {
      const back = trail.splice(-2 - Math.floor(random() * 5))[0] ?? { state: { ...createHop(seed).hop }, count: 0 };
      state = back.state;
      taps.length = back.count;
    }
    Object.assign(game.hop, state);
  }
  return { taps, stats: game.stats() };
}

const seeds = new Set();
for (let i = 0; i < 366; i++) {
  const day = new Date(Date.parse('2027-01-01') + i * 86_400_000).toISOString().slice(0, 10);
  const seed = hopSeed(day);
  assert(!seeds.has(seed));
  seeds.add(seed);
  let gap = 5;
  for (let tree = 0; tree < 120; tree++) {
    const wall = wallFor(seed, tree, gap);
    const { thorns } = wall;
    assert(wall.gap >= gap - 4 && wall.gap <= gap + 5);
    gap = wall.gap;
    assert.equal(new Set(thorns).size, thornCount(tree));
    assert(thorns.every(slot => slot >= 0 && slot < HOP.slots));
    assert(Array.from({ length: HOP.slots - 1 }, (_, slot) => slot)
      .some(slot => !thorns.includes(slot) && !thorns.includes(slot + 1)));
  }
  const { taps, stats } = solve(seed, 80);
  const replayed = replayHop(seed, taps);
  assert(replayed.score >= stats.score);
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
console.log('Thorn Hop checks passed: 366 daily courses are open for 80 trees, replays match, bad runs are refused.');
