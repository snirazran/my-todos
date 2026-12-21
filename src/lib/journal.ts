export const MOODS = ['Rough', 'Low', 'Okay', 'Good', 'Great'] as const;
export type Mood = typeof MOODS[number];

export const TAG_GROUPS = {
  Feelings: ['Calm', 'Excited', 'Grateful', 'Proud', 'Hopeful', 'Loved', 'Inspired', 'Relieved', 'Curious', 'Lonely', 'Worried', 'Angry', 'Sad', 'Overwhelmed', 'Frustrated', 'Bored', 'Nervous', 'Disappointed', 'Restless', 'Confused', 'Stressed', 'Content'],
  People: ['Friends', 'Family', 'Partner', 'Kids', 'Parents', 'Siblings', 'Pets', 'Coworkers', 'Classmates', 'New people', 'Time alone', 'Social time', 'Dating', 'A good talk', 'Conflict', 'Support', 'Missing someone'],
  'Body & health': ['Sleep', 'Energy', 'Health', 'Exercise', 'Food', 'Water', 'Rest', 'Illness', 'Pain', 'Period', 'Body image', 'Medication', 'Therapy', 'Recovery', 'Headache', 'Tired', 'Movement'],
  'Work & learning': ['Work', 'School', 'Studying', 'Deadlines', 'Exams', 'Meetings', 'Focus', 'Progress', 'A new skill', 'Job search', 'Feedback', 'Mistakes', 'Teamwork', 'Procrastination', 'Projects'],
  'Daily life': ['Home', 'Chores', 'Routine', 'Money', 'Errands', 'Commute', 'Travel', 'Plans', 'A change', 'News', 'Social media', 'Screen time', 'Celebration', 'A surprise', 'A fresh start', 'A small win'],
  'Things I did': ['Music', 'Reading', 'Gaming', 'Art', 'Cooking', 'Coffee', 'Movies', 'Dancing', 'Sports', 'A walk', 'Writing', 'Meditation', 'Breathing', 'Self-care', 'Volunteering', 'Hobbies', 'Shopping', 'A break'],
  Surroundings: ['Outdoors', 'Weather', 'Sunshine', 'Rain', 'Nature', 'The sea', 'A quiet place', 'Noise', 'Crowds', 'Clutter', 'My room', 'Heat', 'Cold'],
} as const;
export const JOURNAL_TAGS = Object.values(TAG_GROUPS).flat();
export type JournalTag = string;
export const JOURNAL_TAG_MAX = 36;
export const JOURNAL_TAG_LIMIT = 200;
export const DEFAULT_QUICK_TAGS = [
  'Sleep', 'Work', 'Friends', 'Family', 'Health', 'School', 'Time alone', 'Outdoors',
] satisfies (typeof JOURNAL_TAGS[number])[];
export type JournalTagOptions = { quick: JournalTag[]; custom: JournalTag[] };

const builtIn = new Map<string, string>(JOURNAL_TAGS.map(tag => [tag.toLowerCase(), tag]));

export function normalizeJournalTag(value: string) {
  const label = value.normalize('NFC').replace(/[\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/\s+/g, ' ').trim();
  return builtIn.get(label.toLowerCase()) ?? label;
}

const visibleCharacter = new RegExp('[^\\p{C}\\p{Z}\\p{M}]', 'u');

export function validJournalTag(label: string) {
  return label.length <= JOURNAL_TAG_MAX && visibleCharacter.test(label);
}

export function isPersonalTag(label: string) {
  return !builtIn.has(normalizeJournalTag(label).toLowerCase());
}

export function tagNameTaken(labels: string[], original: string, next: string) {
  const key = next.toLowerCase();
  return !isPersonalTag(next) ||
    (original.toLowerCase() !== key && labels.some(label => label.toLowerCase() === key));
}

export function changeJournalTag(labels: string[], original: string, next: string | null) {
  const key = original.toLowerCase();
  return labels.flatMap(label => label.toLowerCase() !== key ? [label] : next === null ? [] : [next]);
}

export function uniqueJournalTags(labels: string[]) {
  const distinct = new Map<string, string>();
  for (const label of labels) {
    const key = label.toLowerCase();
    if (!distinct.has(key)) distinct.set(key, label);
  }
  return Array.from(distinct.values());
}

type TagUsage = { label: string; count: number; lastUsed: Date };

export function journalTagOptions(rows: TagUsage[]): JournalTagOptions {
  // Mongo groups exact spellings. Merge case variants here for Unicode tags.
  const grouped = new Map<string, TagUsage>();
  for (const row of rows) {
    const label = normalizeJournalTag(row.label);
    const key = label.toLowerCase();
    const prior = grouped.get(key);
    const latest = prior && prior.lastUsed > row.lastUsed ? prior : { ...row, label };
    grouped.set(key, { ...latest, count: row.count + (prior?.count ?? 0) });
  }
  const ranked = Array.from(grouped.values()).sort((a, b) =>
    b.count - a.count || b.lastUsed.getTime() - a.lastUsed.getTime() || a.label.localeCompare(b.label),
  ).map(row => row.label);
  return {
    quick: uniqueJournalTags([...ranked, ...DEFAULT_QUICK_TAGS]).slice(0, DEFAULT_QUICK_TAGS.length),
    custom: ranked.filter(label => !builtIn.has(label.toLowerCase())),
  };
}
export const JOURNAL_TEXT_MAX = 1000;

export type JournalEntry = {
  id: string;
  dayKey: string;
  createdAt: string;
  text?: string;
} & (
  | { kind: 'mood'; mood: Mood; tags: JournalTag[] }
  | { kind: 'note' }
  | {
      kind: 'journal' | 'checkin';
      question: string;
      optionId?: string;
      optionLabel?: string;
      optionEmoji?: string;
    }
);

export type JournalPage = { entries: JournalEntry[]; nextCursor: string | null };
