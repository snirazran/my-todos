import assert from 'node:assert/strict';
import {
  KEEPSAKES, isKeepsakeId, keepsakeName, keepsakeProgress, nextKeepsake, partyKeepsake,
  type Keepsake, type KeepsakeCounts,
} from '../src/lib/friends/social';

assert.ok(KEEPSAKES.every((item) => isKeepsakeId(item.id)));
assert.ok(isKeepsakeId('pond-party-2026-12'));
for (const bad of ['pond-party-2026-13', 'pond-party-2026-00', 'nope', '', null, undefined, 4]) assert.ok(!isKeepsakeId(bad));

assert.equal(keepsakeName('pen-pals'), 'Pen pals');
assert.equal(keepsakeName('pond-party-2026-12'), 'December party');
assert.equal(partyKeepsake('2026-02').description, 'Finish shared goals on 3 different days in February.');

const counts: KeepsakeCounts = {
  goals: { count: 12 }, streak: { count: 6 }, focus: { count: 0 }, friends: { count: 2 },
  days: { count: 45 }, gifts: { count: 0 }, stickers: { count: 3 }, party: { count: 1 },
};
const items = [...KEEPSAKES, partyKeepsake('2026-12')].map((item): Keepsake => {
  const progress = keepsakeProgress(item, counts);
  return { ...item, progress, earnedAt: progress >= item.required ? '2026-12-01T00:00:00Z' : null };
});
assert.deepEqual(items.filter((item) => item.earnedAt).map((item) => item.id), ['first-duo', 'seven-together', 'one-moon']);
assert.equal(items.find((item) => item.id === 'seven-together')?.progress, 7);
assert.equal(nextKeepsake(items)?.id, 'in-step');
assert.equal(nextKeepsake(items.filter((item) => item.earnedAt)), undefined);
assert.equal(nextKeepsake(items.map((item) => ({ ...item, progress: 0, earnedAt: null })))?.id, 'first-duo');

console.log('Memories: ok');
