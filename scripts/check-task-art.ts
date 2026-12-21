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
  ['Run all the failing unit tests', '💻'],
  ['Run the weekly team meeting', '🤝'],
  ['Run the dishwasher', '🧽'],
  ['Take a walk and pay the bills', '👟'],
  ['Train to work', '🚆'],
  ['Run for 20 minutes before work', '🏃'],
  ['Buy new running shoes', '👟'],
  ['Train a language model', '💻'],
  ['Take the morning train to work', '🚆'],
  ['Train legs at the gym', '🏋️'],
  ['Book a quiet table for two', '🍽️'],
  ['Book a hotel room near the airport', '🏨'],
  ['Read a book about running', '📖'],
  ['After my workout call the dentist', '📞'],
  ['Pay the water bill before dinner', '💳'],
  ['Water the little plants before my run', '🪴'],
  ['Drink a glass of cold water after training', '💧'],
  ['Work out the monthly budget', '🏦'],
  ['Turn on Do Not Disturb', '🔕'],
  ["Don’t forget to walk the dog", '🐕'],
  ['לשלם את חשבון המים לפני העבודה', '💳'],
  ['להריץ את כל הבדיקות', '💻'],
  ['לקבוע תור לרופא השיניים', '🦷'],
  ['ללכת לבדיקת דם', '🩸'],
  ['לשטוף את האוטו אחרי האימון', '🚗'],
  ['לשטוף את כל הכלים', '🧽'],
  ['לסדר את ארגז הכלים', '🛠️'],
  ['להתקשר לאמא אחרי האימון', '📞'],
  ['אחרי האימון לשתות שתי כוסות מים', '💧'],
  ['לא לשכוח להוציא את הכלב', '🐕'],
  ['ללכת לבית הספר', '🎓'],
  ['להכין מצגת על כדורגל', '📊'],
  ['לקרוא ספר לפני שינה', '📖'],
  ['להזמין לנו שולחן במסעדה', '🍽️'],
  ['לא לרוץ אלא לשחות', '🏊'],
  ['לכתוב מייל בנושא טיסה', '📧'],
  ['לשלוח הודעה לרופא שיניים', '💬'],
  ['לנסוע לעבודה', '🚗'],
  ['לקנות מתנה ליום הולדת', '🎁'],
  ['להטעין את הטלפון לפני השינה', '🔌'],
  ['👩🏽‍💻 Finish a report', '👩🏽‍💻'],
  ['Flight to 🇮🇹', '🇮🇹'],
] as const;

for (const [name, expected] of examples) {
  const art = taskArt(name);
  assert.equal('emoji' in art && art.emoji, expected, name);
}

for (const text of ['as', 'asdasd', 'ניסוי', 'מספריים', 'watermelon', 'brunch', 'לא לרוץ', 'מספר', 'do not call', '']) {
  const art = taskArt(text);
  assert.ok('frog' in art && frogLooks.includes(art.frog), text);
  assert.deepEqual(taskArt('  ' + text.toUpperCase() + '  '), art);
}
assert.notDeepEqual(taskArt('as'), taskArt('asdasd'));
const seen = new Set<string>();
for (let i = 0; i < 1000; i++) {
  const art = taskArt('Milo ' + i);
  if ('frog' in art) seen.add(art.frog);
}
assert.equal(seen.size, frogLooks.length);
assert.ok(seen.size >= 36);
console.log('Task icon checks passed for all ' + HABIT_IDEAS.length + ' habits, English, Hebrew and custom frogs.');
