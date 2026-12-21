import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const source = new URL('../src/', import.meta.url);
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith('@/')) name = new URL(name.slice(2), source).href;
    if ((name.startsWith('file:') || (context.parentURL?.startsWith(source.href) && name.startsWith('.'))) &&
        !/\.(ts|js|mjs)$/.test(name)) name += '.ts';
    return next(name, context);
  },
});

const { FLY_ECONOMY_DEFAULTS, mergeFlyEconomyConfig } = await import('@/lib/economy/defaults');
const { countJournalWords, journalReward } = await import('@/lib/economy/journal');
const {
  JOURNAL_TAGS, DEFAULT_QUICK_TAGS, journalTagOptions, normalizeJournalTag, uniqueJournalTags, validJournalTag,
  isPersonalTag, tagNameTaken, changeJournalTag,
} = await import('@/lib/journal');
const initial = {
  rules: FLY_ECONOMY_DEFAULTS.journal,
  words: 0, checkedIn: false, paid: 0, headroom: 100,
};

test('catalog has unique selectable tags', () => {
  assert.equal(new Set(JOURNAL_TAGS).size, JOURNAL_TAGS.length);
  assert.ok(JOURNAL_TAGS.length >= 100);
});

test('personal tags support Hebrew, normalize spaces and avoid case duplicates', () => {
  const tags = ['  הליכה   בים ', ' work ', 'WORK', 'Pilates', 'pilates', 'Cafe\u0301', 'Café'];
  assert.deepEqual(uniqueJournalTags(tags.map(normalizeJournalTag)), ['הליכה בים', 'Work', 'Pilates', 'Café']);
  assert.ok(validJournalTag('הליכה בים'));
  for (const invalid of ['   ', '\u200b', 'x'.repeat(37)]) {
    assert.equal(validJournalTag(normalizeJournalTag(invalid)), false);
  }
});

test('quick tags use frequency, then recency, then fill unused slots without duplicates', () => {
  assert.deepEqual(journalTagOptions([]), { quick: DEFAULT_QUICK_TAGS, custom: [] });
  const options = journalTagOptions([
    { label: 'Work', count: 3, lastUsed: new Date(200) },
    { label: 'ריצה', count: 3, lastUsed: new Date(300) },
    { label: 'yoga', count: 2, lastUsed: new Date(100) },
    { label: 'Yoga', count: 2, lastUsed: new Date(150) },
  ]);
  assert.deepEqual(options.quick, ['Yoga', 'ריצה', 'Work', 'Sleep', 'Friends', 'Family', 'Health', 'School']);
  assert.deepEqual(options.custom, ['Yoga', 'ריצה']);
});

test('the full personal list keeps tags that fell out of the top eight', () => {
  const usage = Array.from({ length: 12 }, (_, index) => ({
    label: 'Tag ' + index, count: 12 - index, lastUsed: new Date(100),
  }));
  const { quick, custom } = journalTagOptions(usage.reverse());
  assert.equal(custom.length, 12);
  assert.deepEqual(quick, Array.from({ length: 8 }, (_, index) => 'Tag ' + index));
});

test('only personal tags can change and names cannot collide with other tags', () => {
  assert.equal(isPersonalTag('  sLeEp '), false);
  assert.equal(isPersonalTag('בישול ביחד'), true);
  assert.equal(tagNameTaken(['Yoga'], 'Yoga', 'YOGA'), false);
  assert.equal(tagNameTaken(['Yoga'], 'Pilates', 'yoga'), true);
  assert.equal(tagNameTaken([], 'Pilates', 'work'), true);
});

test('editing or deleting a tag preserves the rest of the selection', () => {
  const selection = ['Calm', 'pilates', 'Work'];
  assert.deepEqual(changeJournalTag(selection, 'Pilates', 'אימון'), ['Calm', 'אימון', 'Work']);
  assert.deepEqual(changeJournalTag(selection, 'Pilates', null), ['Calm', 'Work']);
  assert.deepEqual(changeJournalTag(selection, 'Other', 'New'), selection);
});

test('word count ignores punctuation and emoji and handles mixed writing directions', () => {
  assert.equal(countJournalWords('  !!!  🐸 \n…'), 0);
  assert.equal(countJournalWords("I’m happy.\nהיום היה יום טוב!"), 6);
});

test('first mood pays once, words accumulate across notes and mood entries', () => {
  let progress = { ...initial };
  function write(mood, words) {
    const next = journalReward(progress, mood, 'word '.repeat(words));
    progress = { ...progress, words: next.words, checkedIn: next.checkedIn, paid: progress.paid + next.delta };
    return next.delta;
  }
  assert.equal(write(true, 0), 1);
  assert.equal(write(true, 0), 0);
  assert.equal(write(false, 19), 0);
  assert.equal(write(true, 1), 1);
  assert.equal(write(false, 20), 1);
  assert.equal(write(true, 200), 0);
  assert.equal(progress.paid, 3);
});

test('writing leaves the mood bonus available, and the overall economy limit wins', () => {
  const note = journalReward(initial, false, 'מילה '.repeat(40));
  assert.equal(note.delta, 2);
  assert.equal(note.remaining, 0);
  assert.equal(journalReward({ ...initial, words: note.words, paid: 2 }, true, '').delta, 1);
  for (const headroom of [0, 1, 2, 3]) {
    assert.equal(journalReward({ ...initial, headroom }, true, 'a '.repeat(100)).delta, headroom);
  }
});

test('live economy settings control the steps and disabled bonuses', () => {
  const { journal: rules } = mergeFlyEconomyConfig({ journal: { wordsPerFly: 5, moodBonus: 0, writingCap: 1 } });
  assert.equal(journalReward({ ...initial, rules }, true, '').delta, 0);
  assert.equal(journalReward({ ...initial, rules }, true, 'one two three four').remaining, 1);
  assert.equal(journalReward({ ...initial, rules }, true, 'a '.repeat(20)).delta, 1);
});
