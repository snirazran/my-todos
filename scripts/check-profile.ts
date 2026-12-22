import assert from 'node:assert/strict';
import {
  POND_MAX_WEEKS,
  POND_MIN_WEEKS,
  buildPondStory,
  characterTitle,
  missingFromBook,
  readStickerBook,
  stickerDaysLeft,
  type DayCount,
} from '../src/lib/profile/profile';
import { shiftYMD } from '../src/lib/weekStart';

const today = '2026-12-22';
const day = (date: string, tasks: number, focusSeconds = 0): DayCount => ({ date, tasks, focusSeconds });
const story = (joined: string, days: DayCount[]) => buildPondStory({ days, joined, today, weekStartsOn: 0 });

const fresh = story(today, []);
assert.equal(fresh.daysTogether, 1);
assert.equal(fresh.daysShown, 0);
assert.equal(fresh.weeks, POND_MIN_WEEKS);
assert.equal(fresh.cells[fresh.cells.length - 1].date, today);
assert.equal(fresh.bestDay, null);
assert.equal(fresh.growth, null);

const joined = shiftYMD(today, -199);
const days = Array.from({ length: 200 }, (_, index) => day(shiftYMD(joined, index), index < 100 ? 1 : 3));
const grown = story(joined, days);
assert.equal(grown.daysTogether, 200);
assert.equal(grown.weeks, POND_MAX_WEEKS);
assert.equal(new Set(grown.cells.map((cell) => cell.date)).size, grown.cells.length);
assert.ok(grown.cells.every((cell) => cell.week < grown.weeks && cell.date <= today));
assert.deepEqual(grown.growth, { before: 1, now: 3 });

const shrinking = story(joined, days.map((entry, index) => ({ ...entry, tasks: index < 100 ? 3 : 1 })));
assert.equal(shrinking.growth, null);

const focused = story(shiftYMD(today, -3), [day(today, 0, 600), day(shiftYMD(today, 1), 9)]);
assert.equal(focused.daysShown, 1);
assert.equal(focused.cells.find((cell) => cell.date === today)?.size, 1);

const lifetime = 86_400_000;
const live = [
  { sticker: 'wizard' as const, from: 'Maya', expiresAt: lifetime + 5 },
  { sticker: 'panda' as const, from: 'Dana', expiresAt: lifetime + 9 },
];
const book = { panda: { count: 2, from: 'Omer', at: 3 }, gone: { count: 1, from: 'X', at: 1 }, rocket: null };
assert.deepEqual(missingFromBook(live, book, lifetime), { wizard: { count: 1, from: 'Maya', at: 5 } });
assert.deepEqual(missingFromBook(live, undefined, lifetime).panda, { count: 1, from: 'Dana', at: 9 });
assert.deepEqual(readStickerBook(book), [{ id: 'panda', count: 2, from: 'Omer', at: 3 }]);
assert.deepEqual(readStickerBook(null), []);

assert.equal(stickerDaysLeft(0, 0), 7);
assert.equal(stickerDaysLeft(0, lifetime * 6 + 1), 1);
assert.equal(stickerDaysLeft(0, lifetime * 7), 0);
assert.equal(stickerDaysLeft(5, 0), 7);
assert.equal(stickerDaysLeft(0, lifetime * 90), 0);

assert.equal(characterTitle({}), null);
assert.equal(characterTitle({ curiosity: 4 }), 'Curious');
assert.equal(characterTitle({ curiosity: 4, compassion: 2, logic: 1 }), 'Curious & kind');

console.log('profile checks passed');
