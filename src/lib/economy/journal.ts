import type { FlyEconomyConfig } from './defaults';

export type JournalProgress = {
  rules: FlyEconomyConfig['journal'];
  words: number;
  checkedIn: boolean;
  paid: number;
  headroom: number;
};

const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('en', { granularity: 'word' })
  : null;

export function countJournalWords(text: string) {
  if (!segmenter) return text.match(new RegExp('[\\p{L}\\p{N}]+', 'gu'))?.length ?? 0;
  return Array.from(segmenter.segment(text)).filter(part => part.isWordLike).length;
}

export function journalReward(current: JournalProgress, mood: boolean, text: string) {
  const { rules, paid, headroom } = current;
  const maxWords = rules.writingCap * rules.wordsPerFly;
  const words = Math.min(maxWords, current.words + countJournalWords(text));
  const checkedIn = current.checkedIn || mood;
  const earned = Math.floor(words / rules.wordsPerFly) + (checkedIn ? rules.moodBonus : 0);
  const delta = Math.min(headroom, Math.max(0, earned - paid));
  const next = Math.min(maxWords, (Math.floor(words / rules.wordsPerFly) + 1) * rules.wordsPerFly);
  return { words, checkedIn, delta, remaining: next - words };
}
