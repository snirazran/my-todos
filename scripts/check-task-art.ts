import assert from 'node:assert/strict';
import { frogLooks, taskArt } from '../src/components/ui/buddy/taskArt';
import { HABIT_IDEAS, ideaCategory } from '../src/lib/habits/ideaLibrary';

for (const idea of HABIT_IDEAS) {
  assert.deepEqual(taskArt(idea.text), {
    emoji: idea.emoji,
    color: ideaCategory(idea.categoryId).color,
  }, idea.text);
}

const examples = [
  ['ללכת לבקר חברים ב-5:00 ואז ב-2:00 מחר אני רוצה לבנות סוכה', '👋'],
  ['לעשות קבלת קהל', '🤝'],
  ['רוצה לפגוש את אייל ב-8:00 לשחק טניס', '🎾'],
  ['ללכת לרופא שיניים', '🦷'],
  ['לצאת עם הכלב', '🐕'],
  ['לִשְׁתּוֹת מַיִם', '💧'],
  ['ולבקר את המשפחה', '👋'],
  ['I want to play TENNIS today!', '🎾'],
  ['Play table tennis', '🏓'],
  ['Walk the dog', '🐕'],
  ['Drink water', '💧'],
  ['Water my plants', '🪴'],
  ['Book a flight', '✈️'],
  ['Book a dentist appointment', '🦷'],
  ['Read a book', '📖'],
  ['Run errands', '🛍️'],
  ['Go for a run', '🏃'],
  ['Read emails', '📧'],
  ['👩🏽‍💻 Finish a report', '👩🏽‍💻'],
  ['Flight to 🇮🇹', '🇮🇹'],
] as const;

for (const [name, expected] of examples) {
  const art = taskArt(name);
  assert.equal('emoji' in art && art.emoji, expected, name);
}

for (const text of ['as', 'asdasd', 'ניסוי', 'מספריים', 'watermelon', 'brunch', '']) {
  const art = taskArt(text);
  assert.ok('frog' in art && frogLooks.includes(art.frog), text);
  assert.deepEqual(taskArt('  ' + text.toUpperCase() + '  '), art);
}
assert.notDeepEqual(taskArt('as'), taskArt('asdasd'));
console.log('Task icon checks passed for all ' + HABIT_IDEAS.length + ' habits, English, Hebrew and custom frogs.');
