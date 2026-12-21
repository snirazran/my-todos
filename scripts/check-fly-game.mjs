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
const { flyDay, flyStreak, makeSwarm, replaySwarm } = await import('../src/lib/flyChallenge.ts');
const { flyGameReward, sanitizeFlyGameName } = await import('../src/lib/flyGame.ts');
const { crossedTargets, flyPositions, mouthAnchor, tongueShape } = await import('../src/components/fly-game/flight.ts');

for (const scale of [.46, .78, 1, 1.42]) {
  const box = { left: 95, top: 230, width: 260 * scale, height: 293 * scale };
  const field = { left: 32, top: 60 };
  const mouth = mouthAnchor(box, field, { width: 128, height: 144 });
  assert(Math.abs((mouth.x - 63) / scale - 131.32) < .1);
  assert(Math.abs((mouth.y - 170) / scale - 163.56) < .1);
  for (const point of [{ x: -34, y: 8 }, { x: 260, y: 101 }, mouth]) {
    const snapped = tongueShape(mouth, point, 1);
    assert(Math.hypot(snapped.tx - point.x, snapped.ty - point.y) < .001);
    const returned = tongueShape(mouth, point, 0);
    assert(!/NaN|Infinity/.test(returned.contour + snapped.contour));
    assert.equal(returned.tx, mouth.x);
    assert.equal(returned.ty, mouth.y);
  }
}

const end = Date.parse('2026-12-31T23:59:59.999Z');
assert.equal(flyDay(end).resetsAt, end + 1);
assert.equal(flyDay(end + 1).day, '2027-01-01');
assert.equal(flyDay(end + 1).yesterday, '2026-12-31');
assert.equal(flyStreak(['2026-12-30', '2026-12-31'], '2027-01-01'), 2);
assert.equal(flyStreak(['2026-12-30', '2027-01-01'], '2027-01-01'), 1);
assert.equal(flyStreak(['2026-12-30'], '2027-01-01'), 0);
assert.equal(flyGameReward(0), 0);
assert.equal(flyGameReward(999), 15);
assert.equal(sanitizeFlyGameName('  <Jelly>  '), 'Jelly');

const seed = 1567;
const swarm = makeSwarm(seed);
assert.deepEqual(swarm, makeSwarm(seed));
assert.notDeepEqual(swarm, makeSwarm(seed + 1));
const first = { t: 200, id: 0 };
for (const bad of [
  null, {}, [null], [{}], [{ t: 0 }], [{ id: 0, t: -1 }],
  [{ t: 0, id: 6 }], [{ t: 1000, id: 999 }], [{ t: 1, id: 1.5 }],
  [{ t: swarm[0].end, id: 0 }], [first, { t: 400, id: 0 }],
  [first, { t: 279, id: 1 }], [first, { t: 100, id: 1 }],
  [{ t: 30000, id: null }], Array(500).fill(first),
]) assert.equal(replaySwarm(seed, bad), null);

let high = 0;
for (let s = 0; s < 366; s++) {
  const flies = makeSwarm(s);
  const cells = Array(9).fill(-100);
  const events = [];
  let gold = 0;
  for (const fly of flies) {
    assert(fly.cell >= 0 && fly.cell < 9);
    assert(fly.start >= cells[fly.cell] + 100);
    assert(fly.end - fly.start >= 640);
    assert(fly.end <= 30000);
    cells[fly.cell] = fly.end;
    if (fly.kind === 'trap') continue;
    if (fly.kind === 'gold') gold++;
    events.push({ t: Math.max(fly.start + 100, (events.at(-1)?.t ?? 0) + 100), id: fly.id });
  }
  const { stats } = replaySwarm(s, events);
  assert.equal(stats.maxCombo, events.length);
  assert(stats.score > events.length + gold * 2);
  assert(stats.score <= 2 * (events.length + gold * 2));
  high = Math.max(high, events.length);
}
assert(high > 90);
const trap = swarm.find(f => f.kind === 'trap');
const combo = swarm.slice(0, 5).map(f => ({ id: f.id, t: 100 + Math.max(f.id * 100, f.start) }));
const game = replaySwarm(seed, combo);
assert.equal(game.stats.maxCombo, 5);
assert.equal(game.power.until, combo[4].t + 3000);
const chain = [{ t: 100, id: 0 }, { t: 100, id: 1, sweep: true }, { t: 150, id: 2, sweep: true }];
const multi = replaySwarm(seed, chain);
assert.equal(multi.stats.score, replaySwarm(seed, combo.slice(0, 3)).stats.score + 3);
assert.equal(replaySwarm(seed, [{ ...first, sweep: true }]), null);
assert.equal(replaySwarm(seed, [first, { t: 1001, id: 1, sweep: true }]), null);
assert.equal(replaySwarm(seed, [first, { t: 200, id: null, sweep: true }]), null);
assert(multi.tap({ t: 600, id: 3, sweep: true }));
assert(!multi.tap({ t: 700, id: 4, sweep: true }));
const next = swarm[5];
const boosted = replaySwarm(seed, [...combo, { t: next.start + 120, id: 5 }]);
assert.equal(boosted.stats.score - game.stats.score, next.kind === 'gold' ? 6 : 2);
const score = game.stats.score;
assert(game.tap({ t: 900, id: null }));
assert.equal(game.power.until, 0);
assert.equal(game.stats.combo, 0);
assert(game.tap({ t: trap.start, id: trap.id }));
assert.equal(game.stats.score, score - 5);
assert.equal(game.stats.trapHits, 1);
const opening = flyPositions(swarm.slice(0, 3), 0, 390, 500, false);
assert.deepEqual(crossedTargets(opening[2], opening[0], opening, 35).map(h => h.target.fly.id), [2, 1, 0]);
assert.equal(crossedTargets(opening[0], opening[0], opening, 35).length, 1);
assert.deepEqual(flyPositions(swarm.slice(0, 3), 1, 390, 500, true),
  flyPositions(swarm.slice(0, 3), 900, 390, 500, true));
console.log('Fly Catch checks passed across 366 swarms, UTC boundaries, streaks, combos, misses, traps and invalid submissions.');
