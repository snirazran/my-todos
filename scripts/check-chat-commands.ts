import assert from 'node:assert/strict';
import {
  answerCommand,
  chooseTask,
  detectCommand,
  type BoardTask,
  type Command,
  type CommandReply,
} from '../src/components/ui/quick-add/chat/commands';

const now = new Date(2026, 11, 22, 10, 0);
const today = '2026-12-22';
const weekend = [5, 6];
const daily = (id: string) =>
  Array.from({ length: 10 }, (_, n) => ({ id, date: '2026-12-' + (22 + n) }));
const tasks: BoardTask[] = [
  { id: 'dentist', title: 'Dentist appointment', date: '2026-12-23', time: '15:00' },
  { id: 'milk', title: 'Buy milk', date: today, time: '' },
  { id: 'gym', title: 'Gym', date: today, time: '18:00', repeats: true, upcoming: daily('gym') },
  {
    id: 'yoga', title: 'Yoga', date: '2026-12-24', time: '', repeats: true,
    upcoming: [{ id: 'yoga', date: '2026-12-24' }, { id: 'yoga', date: '2026-12-31' }],
  },
  { id: 'shoes', title: 'Buy gym shoes', date: '2026-12-26', time: '' },
  { id: 'mom', title: 'Call mom', date: today, time: '' },
  { id: 'mom2', title: 'Call mom', date: '2026-12-27', time: '' },
  { id: 'trip', title: 'Pack for the trip', date: '2026-12-24', time: '', steps: 2 },
  { id: 'couch', title: 'Move the couch', date: today, time: '' },
  { id: 'sunday', title: 'Prep for Sunday lunch', date: '2026-12-25', time: '' },
  { id: 'run', title: 'ריצה בפארק', date: today, time: '' },
  { id: 'doctor', title: 'תור לרופא שיניים', date: '2026-12-24', time: '11:00', reminder: '15m' },
  { id: 'clean', title: 'לנקות את הבית', date: today, time: '' },
  { id: 'shop', title: 'קניות לשבת', date: '2026-12-25', time: '' },
  { id: 'meet', title: 'פגישה עם דני', date: today, time: '13:00' },
];

function show(result: ReturnType<typeof detectCommand> | CommandReply): string {
  if (!result) return 'new';
  if ('think' in result) return 'ai' + (result.fallback ? '/' + show(result.fallback) : '');
  const { command } = result;
  if (!command) return 'say: ' + result.reply;
  const targets = command.changes.map(({ task, patch, every }) => {
    const bits = [
      patch.remove && 'delete',
      patch.date?.slice(5),
      patch.time,
      patch.reminder && 'bell=' + patch.reminder,
      patch.note && 'note=' + patch.note,
      patch.steps && 'steps=' + patch.steps.join('|'),
      every !== undefined && (every ? 'every' : 'one'),
    ].filter(Boolean);
    return task.id + (bits.length ? '(' + bits.join(' ') + ')' : '');
  });
  return [
    command.ask ? 'ask-' + command.ask : 'do',
    targets.join(' ') || (command.options ?? []).map((task) => task.id).join(','),
  ].join(' ');
}

const detect = (text: string, extra = {}) =>
  detectCommand(text, { tasks, now, weekend, ...extra });

const cases: [string, string][] = [
  ['Move the dentist to Friday', 'do dentist(12-25)'],
  ['can you please move my dentist appointment to friday at 4pm?', 'do dentist(12-25 16:00)'],
  ['Reschedule dentist', 'ask-date dentist'],
  ['Move dentist to 5pm', 'do dentist(17:00)'],
  ['Push the dentist by a week', 'do dentist(12-30)'],
  ['I want to move buy milk to tomorrow', 'do milk(12-23)'],
  ['Move gym to tomorrow', 'say: “Gym” already repeats tomorrow. Say “skip Gym” to leave this one out.'],
  ['Move yoga to tomorrow', 'ask-scope yoga(12-23)'],
  ['Skip gym', 'ask-scope gym(delete)'],
  ['תדלג על הריצה', 'ask-confirm run(delete)'],
  ['Move call mom to Friday', 'ask-which mom,mom2'],
  ['Move the couch', 'new'],
  ['Move the couch to Friday', 'do couch(12-25)'],
  ['Move Sunday lunch prep to Monday', 'do sunday(12-28)'],
  ['Move everything to tomorrow', 'ask-confirm milk(12-23 one) mom(12-23 one) couch(12-23 one) run(12-23 one) clean(12-23 one) meet(12-23 one)'],
  ['push the teeth thing to tomorrow', 'ai/ask-which dentist,milk,gym,yoga,shoes,mom'],
  ['Change the sheets tomorrow', 'new'],
  ['Move boxes tomorrow', 'new'],
  ['Move the teeth thing to Friday', 'ai/ask-which dentist,milk,gym,yoga,shoes,mom'],
  ['Delete buy milk', 'ask-confirm milk(delete)'],
  ['Remove the dentist from my list', 'ask-confirm dentist(delete)'],
  ['Delete gym', 'ask-scope gym(delete)'],
  ['Cancel netflix', 'new'],
  ['Cancel the gym membership', 'ai'],
  ['I need to cancel my credit card', 'new'],
  ['Add a note to the dentist: bring the x-rays', 'do dentist(note=bring the x-rays)'],
  ['Add a note to buy milk that says get oat milk', 'do milk(note=get oat milk)'],
  ['Add a note to the trip', 'ask-note trip'],
  ['Note to self: water the plants', 'new'],
  ['Add a checklist to the trip: socks, charger and passport', 'do trip(steps=Socks|Charger|Passport)'],
  ['Add steps to call mom', 'ask-which mom,mom2'],
  ['Add socks and a hat to the trip checklist', 'do trip(steps=Socks|A hat)'],
  ['Add milk to my to-do list', 'new'],
  ['Remind me about the dentist 30 minutes before', 'do dentist(bell=30m)'],
  ['Add a reminder to the dentist', 'ask-reminder dentist'],
  ['Add a reminder to buy milk', 'ask-time milk'],
  ['Remind me about buy milk at 5pm', 'do milk(17:00 bell=at_time)'],
  ['Remind me about the dentist at 2pm', 'do dentist(bell=1h)'],
  ['Remind me to buy milk at 5pm', 'ask-same milk(17:00)'],
  ['Remind me to buy flowers at 5pm', 'new'],
  ['Remove the reminder from the dentist', 'say: “Dentist appointment” doesn’t have a reminder.'],
  ['Set a time for buy milk', 'ask-time milk'],
  ['Buy bread', 'new'],
  ['Buy milk', 'new'],
  ['Dentist tomorrow at 3pm, remind me 15 min before', 'new'],
  ['Gym every Monday', 'new'],
  ['Move the dentist to Friday and delete buy milk', 'ai'],
  ['I want to move more', 'new'],
  ['Take vitamins', 'new'],
  ['תזיז את הריצה למחר', 'do run(12-23)'],
  ['תעביר את הפגישה עם דני ליום חמישי', 'do meet(12-24)'],
  ['תעבירי את הרופא שיניים ליום ראשון בשעה 10', 'do doctor(12-27 10:00)'],
  ['תוכל להעביר את הריצה לשישי?', 'do run(12-25)'],
  ['אני רוצה להזיז את הריצה למחר ב-8 בבוקר', 'do run(12-23 08:00)'],
  ['תדחה את הפגישה בשבוע', 'do meet(12-29)'],
  ['תדחה את הפגישה', 'ask-date meet'],
  ['תזיז את הפגישה לשעה 17:00', 'do meet(17:00)'],
  ['תזיז את הפגישה ל-17:00', 'do meet(17:00)'],
  ['תמחק את הקניות', 'ask-confirm shop(delete)'],
  ['תמחק לחלוטין את הריצה', 'ask-confirm run(delete)'],
  ['תבטל את הריצה', 'ask-confirm run(delete)'],
  ['לבטל מנוי לחדר כושר', 'new'],
  ['תוסיף הערה לרופא שיניים: להביא צילומים', 'do doctor(note=להביא צילומים)'],
  ['תוסיף הערה לרופא שיניים שצריך להביא צילומים', 'do doctor(note=צריך להביא צילומים)'],
  ['תוסיף נוט לקניות שצריך גם חלה', 'do shop(note=צריך גם חלה)'],
  ["תוסיף צ'קליסט לקניות: חלה, יין וגבינה", 'do shop(steps=חלה|יין|גבינה)'],
  ['תוסיף צקליסט לניקיון הבית', 'ai/ask-which clean,dentist,milk,gym,yoga,shoes'],
  ['תוסיף תזכורת לריצה', 'ask-time run'],
  ['תזכיר לי על הפגישה 10 דקות לפני', 'do meet(bell=10m)'],
  ['תזכיר לי לקנות חלב מחר', 'new'],
  ['תוריד את התזכורת של הרופא', 'do doctor(bell=none)'],
  ['תוסיף שעה לריצה', 'ask-time run'],
  ['תעביר את הכל למחר', 'ask-confirm milk(12-23 one) mom(12-23 one) couch(12-23 one) run(12-23 one) clean(12-23 one) meet(12-23 one)'],
  ['תוסיף לקנות לחם', 'new'],
  ['לקנות מתנה לאמא מחר', 'new'],
  ['להתקשר לבנק ביום ראשון', 'new'],
  ['להעביר לדני כסף', 'ai'],
  ['פגישה ב-15:00 בלי תזכורת', 'new'],
  ['תוסיף לקנות חלב ב-17:00 עם תזכורת, תזמין את דנה', 'new'],
  ['change the hallway light bulb', 'new'],
  ['finish chapter 4 by tomorrow', 'new'],
  ['buy milk tomorrow with a reminder', 'new'],
  ['תוסיף תזכורת לפגישה', 'ask-reminder meet'],
];

let failed = 0;
for (const [text, expected] of cases) {
  const actual = show(detect(text));
  if (actual !== expected) {
    failed += 1;
    console.log('✗ ' + text + '\n    want ' + expected + '\n    got  ' + actual);
  }
}

function talk(messages: string[]) {
  let current = detect(messages[0]) as CommandReply;
  for (const message of messages.slice(1))
    current = answerCommand(current.command as Command, message, { tasks, now, weekend }) as CommandReply;
  return show(current);
}
const talks: [string[], string][] = [
  [['Reschedule dentist', 'friday'], 'do dentist(12-25)'],
  [['Reschedule dentist', 'never mind'], 'say: Okay, leaving it as it is.'],
  [['תדחה את הפגישה', 'למחר'], 'do meet(12-23)'],
  [['Move call mom to Friday', 'the second one'], 'do mom2(12-25)'],
  [['Move call mom to Friday', "today's"], 'do mom(12-25)'],
  [['Delete buy milk', 'yes'], 'do milk(delete)'],
  [['Delete gym', 'just today'], 'do gym(delete one)'],
  [['Delete gym', 'all of them'], 'do gym(delete every)'],
  [['Add a note to the trip', 'Passports are in the drawer'], 'do trip(note=Passports are in the drawer)'],
  [['Add a reminder to buy milk', '5pm'], 'do milk(17:00 bell=at_time)'],
  [['Add a reminder to the dentist', '10 minutes before'], 'do dentist(bell=10m)'],
  [['Remind me to buy milk at 5pm', 'yes'], 'do milk(17:00 bell=at_time)'],
  [["תוסיף צ'קליסט לקניות", 'חלה, יין'], 'do shop(steps=חלה|יין)'],
  [['Move yoga to tomorrow', 'every time'], 'do yoga(12-23 every)'],
];
for (const [messages, expected] of talks) {
  let actual: string;
  try {
    actual = talk(messages);
  } catch (error) {
    actual = String(error);
  }
  if (actual !== expected) {
    failed += 1;
    console.log('✗ ' + messages.join(' → ') + '\n    want ' + expected + '\n    got  ' + actual);
  }
}

const which = detect('Move call mom to Friday') as CommandReply;
assert.equal(show(chooseTask(which.command!, which.command!.options![0], now)), 'do mom(12-25)');
const focus = tasks[0];
assert.equal(show(detect('Move it to Friday', { focus })), 'do dentist(12-25)');
assert.equal(show(detect('Move it to Friday', { created: focus })), 'new');
assert.equal(show(detect('Add a note to it: bring x-rays', { created: focus })), 'do dentist(note=bring x-rays)');
assert.equal(show(detectCommand('Delete buy milk', { tasks: [], now })), 'new');

console.log(cases.length + talks.length + 5 + ' checks, ' + failed + ' failed');
if (failed) process.exit(1);
