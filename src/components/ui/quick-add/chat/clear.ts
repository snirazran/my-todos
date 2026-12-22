import type { Reminder } from '@/lib/chatReminder';
import { cleanBulkTaskLine } from '@/components/ui/quick-add/bulkTasks';
import { cap, unwrap, verbLed, wordCount } from './phrases';
import { findFriend, friendLabel, type ChatFriend, type Invite } from './invite';
import { leadTime, normalizeReminderRequest, removeReminder, taskPhrase } from './natural';
import { parseWhen, type Every, type When } from './when';

export type ClearTask = {
  title: string;
  raw: string;
  date?: string;
  time: string;
  days: number[];
  every?: Every;
  reminder?: Reminder;
  when: When;
};
export type ClearTasks = { tasks: ClearTask[]; invite?: Invite };
type Options = {
  now: Date;
  base?: string;
  weekend?: number[];
  friends?: ChatFriend[];
  taken?: string[];
};

const he = (words: string) => new RegExp('(?:^|[\\s,(])ו?(?:' + words + ')(?=$|[\\s,.!?)])');
const doubtful = [
  /^(?:all|both|everything|everyone|one|the rest|same|הכל|הכול|שניהם|כולם|כולן|אותו דבר)$/i,
  /[?;!]|:(?:\s|$)/,
  /\b(?:today|tomm?orr?ow|tmrw|tonight|yesterday|(?:sun|mon|tues|wednes|thurs|fri|satur)days?|(?:weekly|daily|monthly|yearly)(?=\s*$)|weekdays?|weekends?|every|each|noon|midnight|o['’]?clock|am|pm|later|soon|asap|by|until|till|before|after|ago|times|twice|once)\b/i,
  /\b(?:at|on|in|by)\s+\d/i,
  /\d{1,2}[:.]\d\d|\d\s*[ap]m\b/i,
  /\b(?:next|this|last) (?:week|month|year|morning|afternoon|evening|night)\b/i,
  /\b(?:remind\w*|alert\w*|notify|notification|heads[- ]up|alarm|ping)\b/i,
  /\S\s+(?:and\s+)?invite\b/i,
  /\b(?:sun|mon|tues?|weds?|thur?s?|fri|sat|eow|eod|ish|first thing)\b/i,
  /\bmay (?:i|be|not|have|need|want)\b/i,
  /\b(?:oh|ok|okay|omg|lol|btw|idk|dunno|what|how|why|when|where|who|which|said|says|asked|promised|still|sure|guess|think|hope|wake me|scratch|make that|forget|skip|out of (?!the\b)|ran out)\b/i,
  /\b(?:i|we|he|she|they|you|it|me|us|them|him|that|these|those|i['’](?:m|ve|ll|d))\b/i,
  /\b(?:is|are|was|were|has|have|had|will|would|should|could|can|might|must|need|needs|want|wants|wanna|gonna|gotta|forgot|don['’]?t|not|no|but|because|if|or|maybe|actually|instead|wait|sorry|please|also|then|ugh|hmm|um|uh|like to|so)\b/i,
  he('[הל]?יום(?! (?:הולדת|עיון|כיף|הזיכרון|העצמאות|נישואין))|[הל]?מחר|[הל]?מחרתיים|להיום|אתמול|הערב|הלילה|הבוקר|השבוע|החודש|השנה|הבאה?|חודש|שבוע|סוף|כל|פעם|פעמיים|פעמים|בחצות'),
  he('ב?עוד|עד(?! ה?בית)|לפני|אחרי|אחר|כש[א-ת]+|מתי|כבר|עכשיו|אחרת|ואז|בערך|בסביבות|באזור|בשעה'),
  he('[בל]?(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת)'),
  he('ב(?:אחת|שתיים|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע|עשר)'),
  /(?:^|\s)ו?[בל][-־]?\s?\d/,
  he('ש?תזכירי?|תזכורת|התראה|להזכיר|לשכוח|לזכור|תזמי(?:ן|ני|נו)|תשתפי?|תוסיפי?|תשלחי?|תרשמי?|תכתבי?'),
  he('תמחקי?|תעבירי?|תזיזי?|תשני?|תבטלי?|תדחי?|תעדכני?|במקום|בעצם|רגע|סליחה|טעות'),
  he('אני|אנחנו|אתה|את[םן]|הוא|היא|הם|לי|אותו|אותה|אותם|אותן|זה|זאת|אלה|יש|אין|היה|היתה|יהיה|תהיה'),
  he('צריך|צריכה|צריכים|חייב|חייבת|חייבים|רוצה|רוצים|אולי|כדאי|נראה|אפשר|בבקשה|תקשיבי?|היי|אהלן|אבל|כי|אם|או|גם|לא|אל|פשוט|ממש|אז|כאילו|אה+|אמ+|ש(?:הוא|היא|אני|זה|אין|יש)'),
  he('מה|למה|איך|איפה|מי|האם|כמה'),
  he('עזוב|עזבי|תעזבי?|תשכחי?|סתם|סבבה|אוקיי?|יאללה|אוף|וואי+|נו|בודקת?|שכחתי|הבטחתי|חושבת?|יודעת?|מקווה|בטוחה?|עדיין|מתישהו|בקרוב|בהקדם|ב?חצי'),
  he('ביקשה?|אמרה?|סיפרה?|אליו|אליה|אליהם|אליי|אלי|ממנו|ממנה|איתו|איתה|עליו|עליה'),
  he('נגמר(?:ה|ו)?|חסר(?:ה|ים|ות)?|נשבר(?:ה|ו)?|התקלקל(?:ה|ו)?|דולפת?|מטפטפת?|תקועה?|הפסיקה?'),
  he('תעירי?|תגידי?|תצעקי?|תשימי?|תקבעי?|תבדקי?|תבדוק|תמצאי?|תארגני?|תכיני?|תשאלי?|תבקשי?|תקנה|תקני|תתקשרי?'),
  /(?:^|\s)(?:ובערב|ובבוקר|ובצהריים|ובלילה|ואחרי|ואחר|ומחר|והיום|קודם)(?=\s|$)/,
  /(?:^|\s)(?:לסוף|בסוף|תחילת|בתחילת|אמצע|באמצע)(?=\s|$)/,
  /\d{1,2}[./]\d{1,2}(?!\d)/,
  /\b\d{1,2}(?:st|nd|rd|th)$|^(?:early|late)\s|(?:^|\s)(?:מוקדם|מאוחר)\s+ל/i,
];
const harmless =
  /[$€£₪]\s?\d[\d,]*(?:\.\d{1,2})?|\d[\d,]*(?:\.\d+)?\s?(?:₪|%|ש["״]?ח|שקל(?:ים)?|ק["״]?מ|ק["״]?ג|קילו|ליטר|km|kg|usd)(?=$|[\s,])|(?:^|(?<=[\s-])|(?<=(?:^|\s)ל))(?:0\d{8,9}|0\d{1,2}-?\d{3}-?\d{4}|\d{3}-\d{4})(?=$|\s)|^remind (?!me\b|us\b|him\b|her\b|them\b)[a-z]+(?= (?:to|about)\s)|^להזכיר(?= ל(?!י\s)\S{2,}\s)/gi;
const errands = 'לקנות|להתקשר|לשלוח|לשלם|להזמין|לתקן|להחזיר|לאסוף|לנקות|לכבס|להכין|לבשל|לשטוף|לסדר|לקבוע|להוציא|לזרוק|לבטל|להדפיס|לארוז';
const opens = /^(?:ללכת|לנסוע|לצאת|לחזור|לבוא|לקפוץ|לעבור|לעזור|לבקש|להזכיר|להגיד|לשאול|להספיק|להתחיל|להמשיך|לנסות|לסיים|להפסיק|לזכור|לדאוג|להבטיח|לשכנע|ללמוד|להירשם|לתת)(?=\s)/;
const runOn = new RegExp('^(?:' + errands + ')\\s.*\\s(?:' + errands + ')(?=\\s|$)');
const dayName = /\b(?:the|a|an|my|our|his|her)\s+(?:sun|mon|tues|wednes|thurs|fri|satur)day\s+[a-z]|\b(?:the|a|an)\s+\d{1,2}(?:(?::\d\d)?\s*[ap]m|:\d\d)\s+[a-z]|\sשל (?:ה?שעה )?\d{1,2}(?::\d\d)?(?=\s|$)/i;
const pastFirst = /^[א-ת]{2,}תי(?=\s|$)/;
export const wishful =
  /\b(?:more|less|better|regularly|often|healthier|healthy|earlier|consistently|habit|routine|in shape|fit)\b|יותר|פחות|באופן קבוע|בריא|בכושר/i;
const changing =
  /^(?:move|change|cancel|delete|remove|reschedule|push|postpone|switch|complete|finish(?:ed)?|done|mark|update|edit|rename|undo)\b|^ל(?:הזיז|העביר|בטל|מחוק|שנות|דחות|עדכן)(?=\s|$)/i;
const oneOff =
  /^(?:buy|call|send|email|pay|book|pick up|schedule|order|fix|return|cancel|renew|submit|text|visit|go to|meet|bring|clean|wash)\b|^ל(?:קנות|התקשר|שלוח|שלם|הזמין|תקן|החזיר|סיים|בקר|קבוע|אסוף|הביא|נקות|כבס|הכין|לכת)(?=\s|$)|^ללכת/i;

export function cleanTitle(value: string) {
  const whole = value.replace(/^לא (?=ל[א-ת]{3,})/, '');
  const title = whole.replace(harmless, 'x1');
  if (!/[a-z\u05d0-\u05ea]/i.test(whole) || whole.length > 80) return false;
  if (runOn.test(whole) && !opens.test(whole)) return false;
  if (doubtful.some((pattern) => pattern.test(title)) || pastFirst.test(title)) return false;
  if (/\s(?:and|&)\s+(\S+)/i.test(title)) {
    const joined = title.split(/\s+(?:and|&)\s+/i);
    if (joined.slice(1).some((part) => verbLed(part))) return false;
  }
  if (/\sול[א-ת]{3,}(?=\s|$)/.test(title) &&
      (title.match(/\sו(ל[א-ת]{3,})(?=\s|$)/g) ?? []).some((word) => verbLed(word.trim().slice(1)))) return false;
  if (/\s(?:at|on|in|by|for|to|with|and|the|a|of|עם|את|של|על|ב|ל)$/i.test(title)) return false;
  return wordCount(whole) <= (verbLed(whole) || /^remind /i.test(whole) ? 9 : 4);
}

const reminderOnly =
  /^(?:please )?(?:with (?:a )?(?:reminder|alert)|remind me|notify me|set (?:a )?reminder|add (?:a )?reminder|תזכירי? לי|עם (?:תזכורת|התראה)|תוסיפי? (?:לי )?(?:תזכורת|התראה)|ש?תהיה לי (?:תזכורת|התראה))[.!]?$/i;
const inviteOnly =
  /^(?:please )?(?:(invite)|share (?:it |this )?with|(תזמי(?:ן|ני|נו)|תשתפי?)|(להזמין|לשתף))(?: גם)?(?: עם)?(?: את)? (\S+(?: \S+)?)(?: (?:too|as well|to it|to join|along|גם|לזה|אליי|אלי))?[.!]?$/i;
const pronoun = /^(?:him|her|אותו|אותה)$/i;
const hosted =
  /^(?:please )?תזמי(?:ן|ני) את (\S+) ל[-־]?((?:ריצה|ארוח|קפה|סרט|אימון|הליכה|מסיבה|טיול|פגישה|בירה|משחק|פיקניק|הופעה|יום הולדת|קולנוע)\S*.*)$/;
const recurring = /\b(?:every|each|weekly|daily)\b|days\b|(?:^|\s)(?:ב?כל|בימי|ימי)(?=\s)/i;

const weekdayWord = /^(?:יום )?(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת)$/;
const dayList = /^(?:ב?כל (?:יום )?|ב?ימי )(?:(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת)(?:\s*,\s*)?)+$/;
const dayPart = /^(בבוקר|בצהריים|בערב|בלילה|אחר הצהריים|in the (?:morning|afternoon|evening)|at night),?\s+(\S.*)$/i;

const ahead =
  /^(?:buy|book|order|reserve|get|prepare|plan|pack|find|להזמין|לקנות|להכין|לתאם|לארגן|לארוז|למצוא|לשריין)(?=\s)/i;
const forDay =
  /(?:^|\s)(?:for (?:the |this |next )?(?:weekend|sun|mon|tue|wed|thu|fri|sat|tomorrow)|ל(?:יום (?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת)|שבת|מחר|סוף השבוע|סופ[״"]?ש))/i;
const needsObject = /^(?:plan|review|organi[sz]e|schedule|prepare|book|arrange|write|buy|send|לתכנן|לארגן|לקבוע|להכין|לקנות|לשלוח)$/i;

const boundary = new RegExp(
  '(\\s*,\\s*(?:and\\s+|then\\s+)?|\\s*\\.\\s+|\\s+(?:and(?: also| then)?|then|&)\\s+|\\s+(?:וגם|ואז|ואחר כך|אחר כך|ואחרי זה|וכן)\\s+' +
    '|\\s+(?=ו[א-ת])|\\s+(?=(?:תזכירי? לי|תזמי(?:ן|ני)|עם (?:תזכורת|התראה)|remind me|notify me|with a reminder)(?:[\\s,.]|$)))',
  'i',
);

function pieces(line: string) {
  const parts = line.split(boundary);
  const out: { text: string; sep: string }[] = [{ text: parts[0], sep: '' }];
  for (let i = 1; i < parts.length; i += 2) {
    const text = parts[i + 1] ?? '';
    if (text) out.push({ sep: parts[i], text });
    else out[out.length - 1].text += parts[i];
  }
  return out.filter((item, i) => i > 0 || item.text.trim());
}

export function clearTasks(input: string, options: Options): ClearTasks | null {
  const read = (text: string) =>
    parseWhen(text, { now: options.now, base: options.base, weekend: options.weekend });
  const source = normalizeReminderRequest(input.trim())
    .replace(/([א-ת]{2})\.(?=[א-ת]{2})/g, '$1. ')
    .replace(/(^|\s)(?:אה+|אמ+|um+|uh+|erm)[,.]*(?=\s)/gi, '$1')
    .trim()
    .replace(/^(?:(?:אוף|וואי+|יאללה|טוב|נו|אוקיי?|סבבה|תקשיבי?|תראי?|אז|ugh|omg|ok|okay|so|oh|well|hmm+)[,!.]*\s+)+(?=\S+\s+\S)/i, '')
    .replace(/^(?:היי|הי|שלום|אהלן|בוקר טוב|צהריים טובים|ערב טוב|hi|hey|hello|good (?:morning|evening))[,!.]\s*(?=\S+\s+\S)/i, '');
  if (!source || source.length > 600 || /\?/.test(source) || dayName.test(source)) return null;
  const lines = source.split(/[\n;]+/).map(cleanBulkTaskLine).filter(Boolean);
  let heading: string | undefined;
  const headed = /^([^:,]{2,24}):(?:\s+(.+))?$/.exec(lines[0] ?? '');
  if (headed) {
    const when = read(headed[1]);
    if (!when.date || when.time || when.days.length || /[a-z\u05d0-\u05ea]/i.test(when.rest)) return null;
    heading = when.date;
    if (headed[2]) lines[0] = headed[2];
    else lines.shift();
    if (!lines.length) return null;
  }
  if (lines.length > 50) return null;
  const listed = lines.length > 1;

  type Clause = { text: string; reminder?: Reminder; dates?: string[] };
  const clauses: Clause[] = [];
  let invited: { who: string; at: number } | undefined;

  const scheduleOf = (text: string) => {
    const alert = leadTime(text);
    const body = unwrap(alert?.body || text).text;
    const when = read(body);
    const rest = unwrap(when.rest).text.replace(dayPart, '$2 $1');
    return { alert, when, rest, own: !!(when.date || when.time || when.days.length || when.every) };
  };

  for (const line of listed ? lines : [lines[0]]) {
    const parts = listed && lines.length > 1 && !/תזכיר|remind|תזמי|invite|תזכורת/i.test(line)
      ? [{ text: line, sep: '' }]
      : pieces(line);
    const first = clauses.length;
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      const previous = clauses.length > first ? clauses[clauses.length - 1] : undefined;
      const text = part.text.trim();
      if (!previous) {
        const host = hosted.exec(text);
        if (host && findFriend(host[1], options.friends ?? [])) {
          invited = { who: host[1], at: clauses.length };
          clauses.push({ text: host[2] });
          continue;
        }
        clauses.push({ text });
        continue;
      }
      if (dayList.test(previous.text)) {
        previous.text += part.sep + part.text;
        continue;
      }
      const joined = text.replace(/^ו(?=[א-ת])/, '');
      const alert = leadTime(joined);
      if (alert && !alert.offset) return null;
      if (reminderOnly.test(joined) || (alert && !alert.body)) {
        if (previous.reminder) return null;
        previous.reminder = alert?.offset ?? 'at_time';
        continue;
      }
      const request = inviteOnly.exec(joined);
      if (request) {
        const who = request[4].replace(/[.!]+$/, '');
        const known = pronoun.test(who) || !!findFriend(who, options.friends ?? []);
        if (known || request[2]) {
          if (invited) return null;
          invited = { who, at: clauses.length - 1 };
          continue;
        }
      }
      const here = scheduleOf(joined);
      const before = scheduleOf(previous.text);
      if (here.when.unsupported) return null;
      const merge = () => {
        previous.text += part.sep + part.text;
      };
      if (weekdayWord.test(here.rest)) {
        merge();
        continue;
      }
      if (!here.rest || !/[a-z\u05d0-\u05ea]/i.test(here.rest)) {
        const extra = here.when.date && !here.when.time && !here.when.days.length && !here.when.every &&
          here.when.date;
        const base = before.when;
        const weekdays = here.when.weekday !== undefined && base.weekday !== undefined && !/[א-ת]/.test(joined);
        if (extra && base.date && !base.days.length && !base.every && !recurring.test(line) && !weekdays && before.rest) {
          previous.dates = (previous.dates ?? []).concat(extra);
          continue;
        }
        merge();
        continue;
      }
      if (previous.dates) {
        if (!here.own) return null;
      }
      if (verbLed(here.rest)) {
        if (/\b(?:it|them|her|him|that|those|these|there)\b/i.test(here.rest) ||
            /(?:^|\s)(?:אותו|אותה|אותם|אותן|זה|שם)(?=\s|$)/.test(here.rest)) return null;
        const chain = parts.some((item, n) => n > 0 && /,/.test(item.sep));
        if (!chain && !here.own && (wordCount(here.rest) < 2 || wordCount(before.rest) < 2)) return null;
        clauses.push({ text: joined });
        continue;
      }
      if (here.own && before.own && !recurring.test(before.when.rest)) {
        if (verbLed(before.rest) && wordCount(here.rest) < 2 && joined.indexOf(here.rest) === 0 && !/,/.test(part.sep)) return null;
        if (/^\s+$/.test(part.sep) && !/^ו/.test(text)) {
          merge();
          continue;
        }
        clauses.push({ text: joined });
        continue;
      }
      if (here.own && !verbLed(before.rest) && !before.own) return null;
      merge();
    }
  }

  const today = read('today').date;
  const tasks: ClearTask[] = [];
  let carried = heading;
  let shared = false;
  const dated: ('own' | 'lead' | 'none')[] = [];
  for (const clause of clauses) {
    const alert = clause.reminder ? undefined : leadTime(clause.text);
    if (alert && !alert.offset) return null;
    const muted = removeReminder.test(clause.text);
    const text = muted
      ? clause.text.replace(removeReminder, ' ').replace(/\s+/g, ' ').trim()
      : taskPhrase(alert?.body || clause.text);
    const outer = unwrap(text);
    const when = read(outer.text);
    const inner = unwrap(when.rest.replace(/^(?:ו?ש?יש לי|i have|i['’]ve got) (?=\S)/i, ''));
    const owned = /^(?:ו?יש לי|i have|i['’]ve got) (?!to\b)/i.exec(outer.text);
    const title = (owned ? inner.text.replace(/^(?:an?|the) /i, '') : inner.text)
      .replace(/^to\s+/i, '')
      .replace(dayPart, '$2 $1');
    if (when.unsupported || when.times || !title) return null;
    if (outer.kind === 'should' || inner.kind === 'should' || outer.asked) return null;
    const scheduled = !!(when.date || when.time || when.days.length || when.every);
    if ((outer.kind === 'want' || inner.kind === 'want') && !scheduled && !oneOff.test(title)) return null;
    if (wishful.test(title) && !when.date && !when.time) return null;
    if (!cleanTitle(title)) return null;
    if (when.date && needsObject.test(title)) return null;
    if (when.date && ahead.test(title) && forDay.test(clause.text)) return null;
    if (when.days.length > 1 && /[א-ת]/.test(clause.text) && !/כל|ימי|מדי/.test(clause.text)) return null;
    if (changing.test(title)) {
      const words = title.toLowerCase().split(/\s+/).slice(1);
      if (!words.length || (scheduled && !/^(?:finish|complete)\b/i.test(title)) ||
          (options.taken ?? []).some((task) => words.some((word) => word.length > 2 && task.toLowerCase().includes(word))))
        return null;
    }
    const reminder = clause.reminder ?? alert?.offset ??
      (outer.reminder || inner.reminder ? 'at_time' as const : undefined);
    const clock = Number(when.time?.slice(0, 2));
    const settled = !when.ambiguousHour || clock === 12 ||
      (!!(when.date || carried) && clock >= 8 && clock <= 11 && when.date !== today);
    if (reminder && !muted && (!when.time || (when.assumed && !(settled && /\d:\d\d/.test(clause.text))))) return null;
    const start = title.split(/\s+/)[0].toLowerCase();
    const leading = !!when.date && outer.text.toLowerCase().indexOf(start) > 0;
    if (clauses.length > 1 && !settled) return null;
    const repeats = when.days.length > 0 || !!when.every;
    if (clauses.length > 1 && repeats) shared = true;
    let date = when.date;
    if (date) {
      carried = leading ? date : heading;
      dated.push(leading ? 'lead' : 'own');
    } else if (!repeats) {
      const inherited = listed ? heading : carried;
      if (inherited) date = inherited;
      dated.push(inherited ? 'lead' : 'none');
    } else dated.push('own');
    const changed = outer.changed || inner.changed || !!owned || (!muted && !alert && text !== clause.text);
    const goal: ClearTask = {
      title: changed || (alert && /^[a-z]/.test(title)) ? cap(title) : title,
      raw: clause.text,
      date,
      time: when.time ?? '',
      days: when.days,
      every: when.every,
      reminder: muted ? undefined : reminder,
      when,
    };
    tasks.push(goal);
    for (const extra of clause.dates ?? []) tasks.push({ ...goal, date: extra, days: [] });
  }
  if (!tasks.length) return null;
  if (!listed && clauses.length > 1 && dated.indexOf('none') >= 0 && dated.indexOf('own') >= 0) return null;
  if (shared && dated.indexOf('none') >= 0) return null;
  if (clauses.length > 1 && tasks.filter((task) => task.reminder).length &&
      clauses.some((clause) => unwrap(clause.text).reminder) &&
      !clauses.every((clause) => unwrap(clause.text).reminder)) return null;

  if (!invited) return { tasks };
  const goal = tasks[invited.at];
  if (!goal || clauses.some((clause) => clause.dates)) return null;
  const friend = pronoun.test(invited.who)
    ? findFriend(goal.title, options.friends ?? [], true)
    : findFriend(invited.who, options.friends ?? []);
  if (friend)
    return { tasks, invite: { step: 'ask', friendId: friend.id, name: friendLabel(friend), at: invited.at } };
  if (!options.friends || pronoun.test(invited.who)) return null;
  return { tasks, invite: { step: 'link', name: cap(invited.who), at: invited.at } };
}
