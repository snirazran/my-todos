import assert from 'node:assert/strict';
import { chapterWords, hasEarned, isWearable, monthlyPace, planGift, planStory, type EarnedPrize, type PlusStory } from '../src/lib/plus/story';
import type { PreviewPrize } from '../src/lib/plus/rewards';

const prize = (id: string, slot: EarnedPrize['slot'], rarity: EarnedPrize['rarity']): EarnedPrize => ({ id, name: id, slot, riveIndex: 1, rarity });
const base: PlusStory = { days: 3, goals: 0, flies: 0, prizeCount: 0, prizes: [], saved: 0, uses: [] };
const next: PreviewPrize = {
  season: 'Starry Night', tier: 6, reached: false, reward: { type: 'ITEM', itemId: 'hat' }, item: { name: 'Hat', slot: 'hat', riveIndex: 2 },
};
const ids = (story: PlusStory | null, prizeNext?: PreviewPrize, moment: 'active' | 'ended' | 'trial' = 'ended') => planStory(story, prizeNext, moment).map(({ id }) => id);

const full: PlusStory = {
  ...base, goals: 14, flies: 48, prizeCount: 7,
  prizes: [prize('crown', 'hat', 'legendary'), prize('bed', 'container', 'epic'), prize('scarf', 'body', 'rare')],
  uses: [{ source: 'packs', times: 3, flies: 0 }, { source: 'quests', times: 9, flies: 31 }, { source: 'friends', times: 2, flies: 8 }, { source: 'sale', times: 1, flies: 0 }],
};
assert.deepEqual(ids(full, next), ['open', 'flies', 'prizes', 'look', 'favorite', 'next', 'bye']);
const chapters = planStory(full, next, 'ended');
const flies = chapters.find((chapter) => chapter.id === 'flies');
assert(flies?.id === 'flies' && flies.amount === 48 && flies.top === 'quests' && flies.monthly === 480);
const prizes = chapters.find((chapter) => chapter.id === 'prizes');
assert(prizes?.id === 'prizes' && prizes.count === 7 && prizes.items.at(-1)?.id === 'crown', 'The best prize comes out last');
const look = chapters.find((chapter) => chapter.id === 'look');
assert(look?.id === 'look' && look.outfits.every(isWearable) && look.outfits.length === 2);
const favorite = chapters.find((chapter) => chapter.id === 'favorite');
assert(favorite?.id === 'favorite');
assert.deepEqual(favorite.uses.map(({ source }) => source), ['quests', 'packs', 'friends']);

assert.deepEqual(ids(base), ['open', 'perks', 'bye'], 'Nobody is told they earned something they did not');
assert.deepEqual(ids(null), ['open', 'perks', 'bye']);
assert.deepEqual(ids({ ...base, goals: 5 }), ['open', 'goals', 'perks', 'bye']);
assert.deepEqual(ids({ ...base, flies: 3 }, next), ['open', 'flies', 'perks', 'next', 'bye']);
assert.deepEqual(ids({ ...base, prizeCount: 2 }), ['open', 'perks', 'bye'], 'A count without known items shows no cards');
assert(!ids({ ...full, uses: [{ source: 'quests', times: 1, flies: 3 }] }).includes('favorite'), 'One use is not a favorite');
assert(!ids(full, { ...next, item: { name: 'Pack', slot: 'container', riveIndex: 1 } }).includes('next'));
assert.equal(hasEarned(base), false);
assert.equal(hasEarned({ ...base, flies: 1 }), true);
assert.equal(monthlyPace(3, 3), 0);
assert.equal(monthlyPace(1240, 7), 5310);

const about = { days: 3, frog: 'Pebble', buddy: 'Goldie' };
const nothing = chapterWords({ id: 'bye' }, { ...about, moment: 'ended', earned: false });
assert(!/earned|prizes/i.test(nothing.title + nothing.text));
assert.equal(chapterWords({ id: 'open' }, { ...about, days: 0, moment: 'trial', earned: false }).title, 'Your time with Plus');
assert.equal(chapterWords({ id: 'open' }, { ...about, days: 7, moment: 'trial', earned: true }).title, 'Your 7 days of Plus');
assert.deepEqual(planGift(false).map(({ id }) => id), ['gift', 'perks', 'guest']);
assert.deepEqual(planGift(true).map(({ id }) => id), ['gift', 'perks'], 'The mystery light is only for people who have not met the firefly');
console.log('Plus story: all checks passed');
