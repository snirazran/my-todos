import { parseYmdLocal, ymdLocal } from '@/components/ui/quick-add/utils';

export const weekdays = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
export const daily = [0, 1, 2, 3, 4, 5, 6];

export type Half = 'am' | 'pm';
export type Every = {
  freq: 'daily' | 'weekly' | 'monthly';
  interval: number;
  byMonthday?: number[];
  nthWeekday?: { nth: number; weekday: number };
};
export type When = {
  rest: string;
  every?: Every;
  date?: string;
  time?: string;
  days: number[];
  times?: number;
  assumed?: Half;
  ambiguousHour?: boolean;
  hour?: number;
  minute?: number;
  weekday?: number;
  weekend?: number[];
  unsupported?: string;
  found: boolean;
};

const SAT_SUN = [0, 6];
const FRI_SAT = [5, 6];

export function deviceWeekend() {
  try {
    if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Jerusalem')
      return FRI_SAT;
    const locale = new Intl.Locale(
      typeof navigator !== 'undefined' ? navigator.language : 'en-US',
    ) as Intl.Locale & {
      getWeekInfo?: () => { weekend?: number[] };
      weekInfo?: { weekend?: number[] };
    };
    const days =
      (typeof locale.getWeekInfo === 'function'
        ? locale.getWeekInfo().weekend
        : locale.weekInfo?.weekend) ?? [];
    if (days.indexOf(5) >= 0 && days.indexOf(7) < 0) return FRI_SAT;
  } catch {}
  return SAT_SUN;
}

export const workdays = (weekend: number[] = SAT_SUN) =>
  daily.filter((day) => weekend.indexOf(day) < 0);

const S = '(^|[\\s,(])';
const E = '(?=$|[\\s,.;!?)])';
const hebrew = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const heDay = '(' + hebrew.join('|') + ')';
const enDay = '(' + weekdays.join('|') + ')';
const heEnd = '(?=$|[\\s,])';
const token =
  '(?:sundays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sun|mon|tues?|weds?|thur?s?|fri|sat)';
const months =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const monthKeys = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];
const counts: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  once: 1,
  'one time': 1,
  פעם: 1,
  two: 2,
  twice: 2,
  'two times': 2,
  פעמיים: 2,
  'a couple': 2,
  'a couple of': 2,
  three: 3,
  'three times': 3,
  'שלוש פעמים': 3,
  'a few': 3,
  four: 4,
  'four times': 4,
  'ארבע פעמים': 4,
  five: 5,
  'five times': 5,
  'חמש פעמים': 5,
  six: 6,
  'six times': 6,
  ten: 10,
  'half an': 0.5,
};
const ordinalWords =
  'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth twenty-first twenty-second twenty-third twenty-fourth twenty-fifth twenty-sixth twenty-seventh twenty-eighth twenty-ninth thirtieth thirty-first'.split(
    ' ',
  );
const ordWord =
  '(' +
  ordinalWords
    .slice()
    .reverse()
    .map((word) => word.replace('-', '[- ]'))
    .join('|') +
  ')';
const nth = (n: number) =>
  n +
  (n % 10 === 1 && n !== 11
    ? 'st'
    : n % 10 === 2 && n !== 12
      ? 'nd'
      : n % 10 === 3 && n !== 13
        ? 'rd'
        : 'th');
const ordinalOf = (word: string) =>
  nth(ordinalWords.indexOf(word.toLowerCase().replace(' ', '-')) + 1);
const dayIndex = (word: string) =>
  daily.filter(
    (i) =>
      weekdays[i].slice(0, 3).toLowerCase() === word.slice(0, 3).toLowerCase(),
  )[0];
const pad = (n: number) => (n < 10 ? '0' : '') + n;
const amount = (value: string) =>
  counts[value.toLowerCase()] ?? (parseInt(value, 10) || 0);

export function suggestedDays(times: number, weekend: number[] = SAT_SUN) {
  const days =
    [[1], [2, 5], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5]][
      Math.max(1, Math.min(6, times)) - 1
    ] ?? daily;
  return weekend.indexOf(5) < 0
    ? days
    : days.map((day) => (day + 6) % 7).sort((a, b) => a - b);
}

const spokenHours = [
  '', 'אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה', 'תשע', 'עשר', 'אחת עשרה', 'שתים עשרה',
];
const spokenClock = new RegExp(
  '(^|\\s)(?:בשעה |ב[-־]?)(שתיים עשרה|' + spokenHours.slice(1).reverse().join('|') +
  ')( וחצי| ורבע)?(?=$|[,.!?]| (?:בבוקר|בערב|בלילה|אחר הצהריים|היום|מחר|ותזכירי? לי|ל[א-ת]{3,})(?:\\s|$))', 'g',
);

const spokenCounts: Record<string, number> = {
  שתי: 2, שני: 2, שלוש: 3, שלושה: 3, ארבע: 4, ארבעה: 4, חמש: 5, חמישה: 5, שש: 6, שישה: 6,
  שבע: 7, שבעה: 7, שמונה: 8, תשע: 9, תשעה: 9, עשר: 10, עשרה: 10, 'חמש עשרה': 15, עשרים: 20,
  שלושים: 30, ארבעים: 40, 'ארבעים וחמש': 45,
};
const spokenSpan = new RegExp(
  '(^|\\s)ב?עוד (' + Object.keys(spokenCounts).sort((a, b) => b.length - a.length).join('|') +
  ') (?=(?:דקות|שעות|ימים|שבועות|חודשים)(?:\\s|$))', 'g',
);
const hebrewMonths = [
  'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר',
];
const hebrewDate = new RegExp(
  '(^|\\s)(עד )?(?:ה|ב|ל)?[-־]?\\s*(\\d{1,2}) [בל](' + hebrewMonths.join('|') + ')(?=$|[\\s,.])', 'g',
);
const hourWords = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve';
const quarterTo = new RegExp(
  '(^|\\s)ב?רבע ל[-־]?(\\d{1,2}|שתיים עשרה|' + spokenHours.slice(1).reverse().join('|') + ')(?=$|[\\s,.!?])', 'g',
);

const clockParts: Record<string, string> = {
  חמישה: '05', עשרה: '10', רבע: '15', עשרים: '20', 'עשרים וחמישה': '25', חצי: '30',
};
const clockTail = '(\\d{1,2}|' + spokenHours.slice(1).reverse().join('|') + ') ו(עשרים וחמישה|חמישה|עשרה|רבע|עשרים|חצי)(?=$|[\\s,.!?])';
const dayLetters = 'אבגדהו';

function slang(text: string) {
  const day = (letter: string) => hebrew[dayLetters.indexOf(letter)];
  const clock = (_: string, lead: string, hour: string, part: string) =>
    lead + 'ב-' + (Number(hour) || spokenHours.indexOf(hour)) + ':' + clockParts[part];
  return text
    .replace(/(^|\s)מחר(?:ר+|ת)(?=$|[\s,.])/g, '$1מחר')
    .replace(/(^|\s)מחרתים(?=$|[\s,.])/g, '$1מחרתיים')
    .replace(/(^|\s)ב?מוצ(?:["״]?ש|אי שבת|אי ש)(?=$|[\s,.])/g, '$1בשבת בערב')
    .replace(/(^|\s)(ב?ימי) ([אבגדהו](?:['׳]?(?:\s*[,+]\s*|\s+ו?\s*)[אבגדהו])+)['׳]?(?=$|[\s,.])/g,
      (_, lead: string, head: string, list: string) => {
        const letters = list.replace(/(\s)ו\s+(?=[אבגדה])/g, '$1').replace(/(\s)ו(?=[אבגדהו])/g, '$1').match(/[אבגדהו]/g) ?? [];
        return lead + head + ' ' + letters.map(day).join(', ').replace(/, (?=[^,]*$)/, ' ו');
      })
    .replace(/(^|\s)([בלה]?יום) ([אבגדהו])['׳]?(?=$|[\s,.])/g,
      (_, lead: string, head: string, letter: string) => lead + head.replace(/^יום/, 'ביום') + ' ' + day(letter))
    .replace(/(^|\s)(\d+|[א-ת]+) דק['׳]?(?=$|[\s,.])/g, '$1$2 דקות')
    .replace(new RegExp('(^|\\s)(?:בשעה |ב[-־]?\\s?)' + clockTail, 'g'), clock)
    .replace(new RegExp('((?:^|\\s)(?:היום|מחר|מחרתיים|(?:ב?יום )?' + heDay + ') )' + clockTail, 'g'),
      (_, lead: string, _day: string, hour: string, part: string) => clock(_, lead, hour, part))
    .replace(new RegExp('((?:^|\\s)(?!פרק |חלק |ספר |סיבוב |[בלמהו]*יום |שיעור |עונה |ו?ב?כל )[א-ת\'"״׳]+ )(רביעי|חמישי|שישי|שבת)(?= (?:ב[-־]?\\s?\\d|בשעה ))', 'g'), '$1ביום $2')
    .replace(/(^|\s)((?:0?[1-9]|[12]\d|3[01])[./](?:0?[1-9]|1[0-2]))(?= (?:ב[-־]?\s?\d|בשעה ))/g, '$1ב-$2')
    .replace(/(^|\s)(?:2nite|2night|tonite)(?=$|[\s,.])/gi, '$1tonight')
    .replace(/(^|\s)(?:at |around |about )?(\d{1,2})(?:-| )?ish(?=$|[\s,.])/gi, '$1at $2');
}

export function normalize(input: string) {
  const text = slang(input);
  const name = (word: string) => weekdays[hebrew.indexOf(word)];
  let value = text
    .replace(/[.!?]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(spokenSpan, (_, lead: string, word: string) => lead + 'בעוד ' + spokenCounts[word] + ' ')
    .replace(/(^|\s)עוד (?=(?:חצי שעה|רבע שעה|שעה|שעתיים|יומיים|שבוע|שבועיים|\d+ (?:דקות|שעות|ימים))(?:\s|$))/g, '$1בעוד ')
    .replace(/(^|\s)בעוד (\d+) שבועות(?=\s|$)/g, '$1in $2 weeks')
    .replace(/(^|\s)בעוד חודשיים(?=\s|$)/g, '$1in 2 months')
    .replace(/(^|\s)בעוד (\d+) חודשים(?=\s|$)/g, '$1in $2 months')
    .replace(new RegExp('((?:^|\\s)[בל]?(?:יום )?' + heDay + ') הקרוב(?:ה)?' + heEnd, 'g'), '$1')
    .replace(new RegExp('^(רביעי|חמישי|שישי|שבת) (?=[א-ת\\d])'), 'ביום $1 ')
    .replace(new RegExp('^(ראשון|שני|שלישי) (?=ב(?:בוקר|ערב|לילה|צהריים|שעה|[-־]?\\d))'), 'ביום $1 ')
    .replace(hebrewDate, (_, lead: string, by: string | undefined, day: string, month: string) =>
      lead + (by ? 'by ' : 'on ') + day + ' ' + monthKeys[hebrewMonths.indexOf(month)])
    .replace(quarterTo, (_, lead: string, word: string) =>
      lead + 'at quarter to ' + (Number(word) || spokenHours.indexOf(word.replace('שתיים עשרה', 'שתים עשרה'))))
    .replace(new RegExp('(^|\\s)(half|quarter) (past|to) (' + hourWords + ')(?=$|[\\s,])', 'gi'),
      (_, lead: string, part: string, side: string, word: string) =>
        lead + part + ' ' + side + ' ' + (hourWords.split('|').indexOf(word.toLowerCase()) + 1))
    .replace(/(^|\s)הבוקר(?=\s|$)/g, '$1this morning')
    .replace(spokenClock, (_, prefix: string, word: string, fraction: string) => {
      const hour = spokenHours.indexOf(word.replace('שתיים עשרה', 'שתים עשרה'));
      return prefix + 'at ' + hour + (fraction === ' וחצי' ? ':30' : fraction ? ':15' : '');
    })
    .replace(/(^|\s)מחרתיים(?=\s|$)/g, '$1in 2 days')
    .replace(/(^|\s)מחר(?=\s|$)/g, '$1tomorrow')
    .replace(/(^|\s)היום(?=\s|$)/g, '$1today')
    .replace(/(^|\s)(?:הערב|הלילה)(?=\s|$)/g, '$1tonight')
    .replace(/(^|\s)בעוד חצי שעה(?=\s|$)/g, '$1in 30 minutes')
    .replace(/(^|\s)בעוד רבע שעה(?=\s|$)/g, '$1in 15 minutes')
    .replace(/(^|\s)בעוד שעתיים(?=\s|$)/g, '$1in 2 hours')
    .replace(/(^|\s)בעוד שעה(?=\s|$)/g, '$1in 1 hour')
    .replace(/(^|\s)בעוד (\d+) שעות(?=\s|$)/g, '$1in $2 hours')
    .replace(/(^|\s)בעוד (\d+) דקות(?=\s|$)/g, '$1in $2 minutes')
    .replace(/(^|\s)בעוד יומיים(?=\s|$)/g, '$1in 2 days')
    .replace(/(^|\s)בעוד (\d+) ימים(?=\s|$)/g, '$1in $2 days')
    .replace(/(^|\s)בעוד שבועיים(?=\s|$)/g, '$1in 2 weeks')
    .replace(/(^|\s)בעוד שבוע(?=\s|$)/g, '$1in 1 week')
    .replace(/(^|\s)בעוד חודש(?=\s|$)/g, '$1in 1 month')
    .replace(/(^|\s)ב?שבוע הבא(?=\s|$)/g, '$1next week')
    .replace(/(^|\s)ב?חודש הבא(?=\s|$)/g, '$1next month')
    .replace(/(^|\s)(?:בסוף השבוע|בסופ[״"]?ש)(?=\s|$)/g, '$1this weekend')
    .replace(/(^|\s)בחצות(?=\s|$)/g, '$1at midnight')
    .replace(
      /(^|\s)(ב?כל |ב)[-־]?\s*(\d{1,2}) ל(כל )?חודש( הבא)?(?=\s|$)/g,
      (
        _match,
        lead: string,
        opener: string,
        day: string,
        each: string | undefined,
        next: string | undefined,
      ) =>
        lead +
        'on the ' +
        nth(Number(day)) +
        (next
          ? ' of next month'
          : each || opener.indexOf('כל') >= 0
            ? ' of every month'
            : ''),
    )
    .replace(
      /(^|\s)ב(?:ראשון|אחד) ל(כל )?חודש(?=\s|$)/g,
      (_match, lead: string, each: string | undefined) =>
        lead + 'on the 1st' + (each ? ' of every month' : ''),
    )
    .replace(/(^|\s)ב(?:תחילת|ראש) כל חודש(?=\s|$)/g, '$1on the 1st of every month')
    .replace(/(^|\s)בתחילת החודש הבא(?=\s|$)/g, '$1on the 1st of next month')
    .replace(/(^|\s)בסוף כל חודש(?=\s|$)/g, '$1at the end of every month')
    .replace(/(^|\s)(?:עד )?ב?סוף החודש(?=\s|$)/g, '$1end of month')
    .replace(/(^|\s)(?:עד )?ב?סוף השבוע(?=\s|$)/g, '$1this weekend')
    .replace(/(^|\s)פעם בחודש(?=\s|$)/g, '$1every month')
    .replace(/(^|\s)(?:פעם בשנה|ב?כל שנה)(?=\s|$)/g, '$1every year')
    .replace(/(^|\s)ב[-־]?\s*(?=\d{1,2}[/.]\d{1,2}(?:\s|$))/g, '$1on ')
    .replace(/(^|\s)(?:בערך\s+)?(?:באיזור|באזור|בסביבות|סביב|בערך)\s+(?:השעה\s+)?(?=\d{1,2}:[0-5]\d(?:\s|$))/g, '$1at ')
    .replace(/(^|\s)(?:בשעה\s*|ב[-־]?\s*)(?=\d)/g, '$1at ')
    .replace(
      /(^|\s)(\d{1,2})(:[0-5]\d)?\s*(בבוקר|בצהריים|אחר הצהריים|אחה[״"]צ|בערב|בלילה)(?=\s|$)/g,
      (_match, lead: string, h: string, min: string | undefined, part: string) => {
        const hour = Number(h);
        if (!min && hour === 12 && part === 'בלילה') return lead + 'midnight';
        if (!min && hour === 12 && part === 'בצהריים') return lead + 'noon';
        const am = part === 'בבוקר' || (part === 'בלילה' && hour <= 5);
        return lead + h + (min ?? '') + (am ? 'am' : 'pm');
      },
    )
    .replace(/(^|\s)ב?כל בוקר(?=\s|$)/g, '$1daily בבוקר')
    .replace(/(^|\s)ב?כל ערב(?=\s|$)/g, '$1daily בערב')
    .replace(/(^|\s)ב?כל לילה(?=\s|$)/g, '$1daily בלילה')
    .replace(
      /(^|\s)(?:ב?כל יום(?! (?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת))|מדי יום)(?=\s|$)/g,
      '$1daily',
    )
    .replace(/(^|\s)ב?כל שבוע(?=\s|$)/g, '$1weekly')
    .replace(
      /(^|\s)ב?כל (?=(?:יום )?(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת))/g,
      '$1every ',
    )
    .replace(
      new RegExp('(^|\\s)every (?:יום )?' + heDay + heEnd, 'g'),
      (_match, lead: string, day: string) => lead + 'every ' + name(day),
    )
    .replace(
      new RegExp('(^|\\s)(?:ו?[בל]?יום |ו?בימי |ימי |ו?ב)' + heDay + heEnd, 'g'),
      (_match, lead: string, day: string) => lead + name(day),
    )
    .replace(
      new RegExp('(^|\\s)' + heDay + ' ו' + heDay + heEnd, 'g'),
      (_match, lead: string, a: string, b: string) =>
        lead + name(a) + ' ' + name(b),
    );
  const chain = new RegExp(enDay + ',? ו?(?:ב?יום |ב)?' + heDay + heEnd, 'g');
  for (let i = 0; i < 7; i += 1) {
    const next = value.replace(
      chain,
      (_match, a: string, b: string) => a + ' ' + name(b),
    );
    if (next === value) break;
    value = next;
  }
  const numbers = 'one two three four five six seven eight nine ten eleven twelve'.split(' ');
  const lookup = (word: string) => ordinalOf(word);
  return value
    .replace(
      new RegExp(
        '(^|\\s)' + ordWord + '((?: day)? of (?:each|every|the|this|next) month)' + E,
        'gi',
      ),
      (_match, lead: string, word: string, tail: string) => lead + lookup(word) + tail,
    )
    .replace(
      new RegExp('(^|\\s)' + ordWord + ' of (' + months + ')' + E, 'gi'),
      (_match, lead: string, word: string, month: string) =>
        lead + lookup(word) + ' of ' + month,
    )
    .replace(
      new RegExp(
        '(^|\\s)(?!may\\b)(' + months + ')\\.? (?:the )?' + ordWord + E,
        'gi',
      ),
      (_match, lead: string, month: string, word: string) =>
        lead + month + ' ' + lookup(word),
    )
    .replace(
      new RegExp(
        '(^|\\s)((?:on|by|until|till|before|due) the )' +
          ordWord +
          '(?=$|\\s*[,.;!?]|\\s+(?:(?:at|every|each|monthly|of (?:each|every))\\b|@))',
        'gi',
      ),
      (_match, lead: string, head: string, word: string) => lead + head + lookup(word),
    )
    .replace(/(^|\s)once (?:a|per|every|each) month(?=$|[\s,])/gi, '$1every month')
    .replace(/(^|\s)once (?:a|per|every|each) year(?=$|[\s,])/gi, '$1every year')
    .replace(
      /(^|\s)(\d+|an?|one|two|three|four|five|six|ten|a couple(?: of)?|a few) (min(?:ute)?s?|hours?|hrs?|days?|weeks?|months?) from (?:now|today)(?=$|[\s,])/gi,
      '$1in $2 $3',
    )
    .replace(
      new RegExp('(^|\\s)(?:on )?(' + token + ') (?:of )?next week' + E, 'gi'),
      '$1next $2',
    )
    .replace(
      new RegExp('(^|\\s)next week,?(?: on)? (' + token + ')' + E, 'gi'),
      '$1next $2',
    )
    .replace(
      new RegExp(
        '(^|\\s)(?:starting|beginning)(?: on| from)? (?=(?:(?:next|this) )?' +
          token +
          E +
          '|tomm?orr?ow|tmrw|today|next (?:week|month)|(?:' +
          months +
          ')\\.? \\d|\\d{1,2}(?:st|nd|rd|th)? (?:of )?(?:' +
          months +
          ')|\\d{1,2}[/.]\\d|in \\d)',
        'gi',
      ),
      '$1',
    )
    .replace(/\bat (?:around|about) (?=\d{1,2}(?:[:.]\d\d)?(?:[ap]m)?(?:$|[\s,]))/gi, 'at ')
    .replace(
      /(^|\s)(at|@) (?:(?:around|about) )?(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?=$|[\s,])/gi,
      (_match, lead: string, at: string, word: string) =>
        lead + at + ' ' + (numbers.indexOf(word.toLowerCase()) + 1),
    )
    .replace(
      /(^|\s)(\d{1,2}(?::[0-5]\d)?)\s*(am|pm)?\s*(?:-|–|to|until|till)\s*(\d{1,2})(?::[0-5]\d)?\s*(am|pm)(?=$|[\s,])/gi,
      (_match, lead: string, start: string, first: string | undefined, end: string, second: string) => {
        const from = Number(start.split(':')[0]);
        const other = second.toLowerCase() === 'pm' ? 'am' : 'pm';
        return lead + start + (first ?? (from > Number(end) && from !== 12 ? other : second));
      },
    )
    .replace(
      /((?:^|\s)(?:at|@) ?\d{1,2}(?::[0-5]\d)?\s*(?:am|pm)?) or \d{1,2}(?::[0-5]\d)?(?=\s*(?:am|pm)?(?:$|[\s,]))/gi,
      '$1',
    )
    .replace(new RegExp(enDay + ' הבאה?' + heEnd, 'g'), 'next $1')
    .replace(
      new RegExp(
        '(^|\\s)(?:עד|לפני) (?=(?:next )?(?:' +
          weekdays.join('|') +
          '|tomorrow|today|tonight|this weekend|in \\d|\\d))',
        'g',
      ),
      '$1by ',
    );
}

function context(text: string, hour: number): Half | undefined {
  if (/\blunch\b|ארוחת צהריים/i.test(text))
    return hour >= 10 && hour <= 11 ? 'am' : 'pm';
  if (
    /\b(?:breakfast|wake|wake-up|alarm|sunrise|commute|school run|drop-?off|stand-?up)\b|ארוחת בוקר|לקום|להתעורר|השכמה/i.test(
      text,
    )
  )
    return 'am';
  if (
    /\b(?:dinner|supper|bed|bedtime|sleep|drinks|party|movie|date night|happy hour|after work|after school|sunset|concert|show)\b|ארוחת ערב|לישון|מסיבה|סרט/i.test(
      text,
    )
  )
    return 'pm';
  return undefined;
}

const to24 = (hour: number, half: Half) =>
  (hour % 12) + (half === 'pm' ? 12 : 0);

let monthLeads: boolean | undefined;
function monthFirst() {
  if (monthLeads === undefined) {
    try {
      const parts = new Intl.DateTimeFormat()
        .formatToParts(new Date(2020, 10, 22))
        .map((part) => part.type);
      monthLeads = parts.indexOf('month') < parts.indexOf('day');
    } catch {
      monthLeads = false;
    }
  }
  return monthLeads;
}

export function tidy(text: string) {
  let value = text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .trim();
  for (let i = 0; i < 4; i += 1) {
    const next = value
      .replace(/^(?:(?:and|&)\s+|[,;:]\s*)/i, '')
      .replace(
        /(?:\s+(?:at|on|by|until|till|due|and|every|each|&)|\s*[,;:\-–])$/i,
        '',
      )
      .trim();
    if (next === value) break;
    value = next;
  }
  return value;
}

export function parseWhen(
  input: string,
  options: { now?: Date; base?: string; half?: Half; weekend?: number[] } = {},
): When {
  const now = options.now ?? new Date();
  const today = ymdLocal(now);
  const original = input.replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();
  let w = normalize(input);
  const weekend = /[\u0590-\u05FF]/.test(input)
    ? FRI_SAT
    : (options.weekend ?? SAT_SUN);
  const out: When = { rest: original, days: [], weekend, found: false };
  const find = (source: string) => new RegExp(source, 'i').exec(w);
  const drop = (match: RegExpExecArray, replacement = ' ') => {
    w =
      w.slice(0, match.index) +
      (match[1] || '') +
      replacement +
      w.slice(match.index + match[0].length);
  };
  const cut = (source: string) => {
    const match = find(source);
    if (match) drop(match);
    return match;
  };
  const add = (n: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  const cannot = (phrase: string): When => ({
    ...out,
    found: true,
    unsupported: phrase.replace(/^[\s,(]+/, '').trim(),
  });
  const prefix = '(?:(?:on|by|until|till|before|due|for)\\s+)?';
  const lead = '(?:(?:on|at|by|for|due)\\s+)?(?:the )?';
  const dom = '(\\d{1,2})(?:st|nd|rd|th)';
  const domAny = '\\d{1,2}(?:st|nd|rd|th)';
  const eachMonth = '(?:each|every) month';
  const nthWord = '(first|second|third|fourth|fifth|last|[1-5](?:st|nd|rd|th))';
  const dayWord = '(?:' + token + '|work ?days?|week ?days?|business days?)';
  const monthStart = '(?:start|beginning|first day|1st day) of ';
  const monthEnd = '(?:end|last day) of ';
  const everyN =
    '((?:each|every) month|monthly|every (?:other|second|third|\\d+(?:st|nd|rd|th)?) months?)';
  const nthDayWord = nthWord + ' (' + dayWord.slice(3, -1) + ')';
  let date: Date | undefined;
  let soft = false;
  let monthdays: number[] | undefined;
  let nthWeekday: { nth: number; weekday: number } | undefined;
  let ordinalDay = 0;

  const cadence = (phrase?: string) =>
    !phrase || /^monthly$/i.test(phrase) ? 'every month' : phrase;
  const nthForms: [string, number, number, number][] = [
    [S + '(?:every|each) ' + nthDayWord + ' (?:of|in) (?:the|each|every|a) month' + E, 2, 3, 0],
    [S + lead + nthDayWord + ' (?:of|in) ' + everyN + E, 2, 3, 4],
    [S + everyN + ',? ' + lead + nthDayWord + '(?: (?:of|in) the month)?' + E, 3, 4, 2],
    [S + '(?:every|each) (first|last|1st) (' + dayWord.slice(3, -1) + ')' + E, 2, 3, 0],
  ];
  for (let i = 0; i < nthForms.length && !nthWeekday; i += 1) {
    const match = find(nthForms[i][0]);
    if (!match) continue;
    const word = match[nthForms[i][1]].toLowerCase();
    const day = match[nthForms[i][2]];
    const n =
      word === 'last'
        ? -1
        : /^\d/.test(word)
          ? parseInt(word, 10)
          : ['first', 'second', 'third', 'fourth', 'fifth'].indexOf(word) + 1;
    if (n === 5 || !new RegExp('^' + token + '$', 'i').test(day)) return cannot(match[0]);
    nthWeekday = { nth: n, weekday: dayIndex(day) };
    drop(match, cadence(nthForms[i][3] ? match[nthForms[i][3]] : ''));
  }

  const many = find(
    S +
      '((?:every|each) )?' +
      '((?:on|at|by|for|due)\\s+)?(?:the )?' +
      '((?:' +
      domAny +
      '(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+|\\s*&\\s*)(?:the )?)+' +
      domAny +
      ')( of (?:the|each|every) month)?' +
      E,
  );
  if (many && !nthWeekday) {
    const own = !!many[2] || /each|every/i.test(many[5] || '');
    const marked = new RegExp(S + '(?:' + everyN + ')' + E, 'i').test(w);
    const plain =
      !!many[3] &&
      /^\s*(?:$|[,.;!?]|at\s|@)/i.test(w.slice(many.index + many[0].length));
    const picked = (many[4].match(/\d+/g) ?? [])
      .map(Number)
      .filter((day, i, all) => day >= 1 && day <= 31 && all.indexOf(day) === i)
      .map((day) => (day === 31 ? -1 : day))
      .sort((a, b) => a - b);
    if (picked.length > 1 && (own || marked || plain)) {
      monthdays = picked;
      drop(many, marked && !own ? ' ' : 'every month');
      if (marked && !own)
        w = w.replace(/(^|[\s,(])monthly(?=$|[\s,.;!?)])/i, '$1every month');
    }
  }

  if (!nthWeekday && !monthdays) {
    const closingForms: [string, number][] = [
      [S + lead + monthEnd + everyN + E, 2],
      [S + '(?:each|every) (?:month[- ]end|last day(?: of (?:the|each|every) month)?|end of (?:the )?month)' + E, 0],
      [S + everyN + ',? ' + lead + '(?:last day|end)(?: of (?:the )?month)?' + E, 2],
    ];
    for (let i = 0; i < closingForms.length && !monthdays; i += 1) {
      const match = find(closingForms[i][0]);
      if (!match) continue;
      monthdays = [-1];
      drop(match, cadence(closingForms[i][1] ? match[closingForms[i][1]] : ''));
    }
    const apart = monthdays ? null : find(S + lead + monthEnd + '(?:the )?month' + E);
    if (apart && find(S + '(?:each|every) month' + E)) {
      monthdays = [-1];
      drop(apart);
    }
  }

  const monthly = (source: string, day: (match: RegExpExecArray) => number) => {
    const match = find(source);
    const value = match ? day(match) : 0;
    if (match && value >= 1 && value <= 31)
      drop(match, 'every month on the ' + nth(value));
  };
  monthly(S + lead + monthStart + eachMonth + E, () => 1);
  monthly(S + lead + dom + '(?: day)? of ' + eachMonth + E, (m) => Number(m[2]));
  monthly(S + lead + 'day (\\d{1,2}) of ' + eachMonth + E, (m) => Number(m[2]));
  monthly(
    S + '(?:every|each) ' + dom + '(?: day)? of (?:the|each|every) month' + E,
    (m) => Number(m[2]),
  );
  monthly(
    S + '(?:every|each) ' + dom + '(?=\\s*(?:$|[,.;!?)]|(?:at|@)\\s*\\d))',
    (m) => Number(m[2]),
  );

  const fixedDay = find(
    S + lead + '(?:' + monthStart + '|' + dom + '(?: day)? of )(the|this|next) month' + E,
  );
  if (fixedDay) {
    const day = Number(fixedDay[2] ?? 1);
    const target = new Date(now.getFullYear(), now.getMonth() + 1, day);
    if (day >= 1 && day <= 31) {
      if (fixedDay[3].toLowerCase() !== 'next') drop(fixedDay, 'on the ' + nth(day));
      else if (target.getDate() === day) {
        date = target;
        drop(fixedDay);
      }
    }
  }

  const nthDay = find(
    S +
      prefix +
      '(?:the )?' +
      nthWord +
      ' (' +
      token +
      ') (?:of|in) (?:(the|this|next) month|(' +
      months +
      '))' +
      E,
  );
  if (nthDay && !date) {
    const word = nthDay[2].toLowerCase();
    const n =
      word === 'last'
        ? -1
        : /^\d/.test(word)
          ? parseInt(word, 10)
          : ['first', 'second', 'third', 'fourth', 'fifth'].indexOf(word) + 1;
    const weekday = dayIndex(nthDay[3]);
    const pick = (year: number, month: number) => {
      const first = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);
      const day =
        n < 0
          ? end.getDate() - ((end.getDay() - weekday + 7) % 7)
          : 1 + ((weekday - first.getDay() + 7) % 7) + (n - 1) * 7;
      return day <= end.getDate()
        ? new Date(first.getFullYear(), first.getMonth(), day)
        : undefined;
    };
    let target: Date | undefined;
    if (nthDay[5]) {
      const month = monthKeys.indexOf(nthDay[5].slice(0, 3).toLowerCase());
      target = pick(now.getFullYear(), month);
      if (target && ymdLocal(target) < today) target = pick(now.getFullYear() + 1, month);
    } else {
      const shift = nthDay[4].toLowerCase() === 'next' ? 1 : 0;
      target = pick(now.getFullYear(), now.getMonth() + shift);
      if (!shift && target && ymdLocal(target) < today)
        target = pick(now.getFullYear(), now.getMonth() + 1);
    }
    if (target) {
      date = target;
      drop(nthDay);
    }
  }

  const odd = find(
    S +
      '(every (other|second|third|\\d+(?:st|nd|rd|th)?) (hours?|days?|weeks?|months?|years?|' +
      token +
      ')|every (?:month|year|hour|quarter)|each (?:month|year)|monthly|yearly|annually|quarterly|bi-?weekly|fortnightly|כל חודש|כל שנה|כל יומיים|כל שבועיים)' +
      E,
  );
  if (odd) {
    const phrase = odd[2].toLowerCase();
    const step =
      odd[3] === undefined
        ? 1
        : /^\d/.test(odd[3])
          ? parseInt(odd[3], 10)
          : odd[3].toLowerCase() === 'third'
            ? 3
            : 2;
    const unit = (odd[4] ?? '').toLowerCase();
    const after = w.slice(odd.index + odd[0].length).trim();
    const adjective =
      /^(?:monthly|quarterly|yearly|bi-?weekly|fortnightly)$/.test(phrase) &&
      !!after &&
      !/^(?:on|at|by|from|starting|every|in|\d|@)/i.test(after);
    let every: Every | undefined;
    if (/^(?:כל יומיים)$/.test(phrase)) every = { freq: 'daily', interval: 2 };
    else if (/^(?:כל שבועיים|bi-?weekly|fortnightly)$/.test(phrase))
      every = { freq: 'weekly', interval: 2 };
    else if (/^(?:כל חודש|monthly|every month|each month)$/.test(phrase))
      every = { freq: 'monthly', interval: 1 };
    else if (/^(?:quarterly|every quarter)$/.test(phrase))
      every = { freq: 'monthly', interval: 3 };
    else if (/^(?:כל שנה|yearly|annually|every year|each year)$/.test(phrase))
      every = { freq: 'monthly', interval: 12 };
    else if (/^day/.test(unit)) every = { freq: 'daily', interval: Math.min(step, 100) };
    else if (/^week/.test(unit)) every = { freq: 'weekly', interval: Math.min(step, 52) };
    else if (/^month/.test(unit)) every = { freq: 'monthly', interval: Math.min(step, 12) };
    else if (unit && !/^(?:hour|year)/.test(unit))
      every = { freq: 'weekly', interval: Math.min(step, 52) };
    if (adjective) every = undefined;
    else if (!every || every.interval < 1)
      return { ...out, found: true, unsupported: odd[2] };
    else {
      out.every = every.interval === 1 && every.freq === 'daily' ? undefined : every;
      const named = unit && !/^(?:day|week|month)/.test(unit);
      drop(odd, named ? 'on ' + unit : every.interval === 1 && every.freq === 'daily' ? 'daily' : ' ');
    }
  }

  const dayPart = find(
    S +
      '((?:tomm?orr?ow?|tmrw|today|sundays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?)\\s+)(morning|afternoon|evening|night)' +
      E,
  );
  if (dayPart) drop(dayPart, dayPart[2]);
  const partWord = dayPart ? dayPart[3].toLowerCase() : '';

  const frequency = cut(
    S +
      '(once|one time|twice|two times|three times|four times|five times|six times|[1-6] ?x|[1-6] times|פעם|פעמיים|שלוש פעמים|ארבע פעמים|חמש פעמים)\\s+(?:(?:a|per|each|every)\\s+week|בשבוע)' +
      E,
  );
  if (frequency) out.times = amount(frequency[2]);

  const phrases: Record<string, string> = {
    morning: 'in the morning',
    afternoon: 'in the afternoon',
    evening: 'in the evening',
    night: 'at night',
  };
  const each = find(S + '(?:every|each) (morning|afternoon|evening|night)' + E);
  if (each) {
    out.days = daily.slice();
    drop(each, phrases[each[2].toLowerCase()]);
  } else if (
    cut(
      S +
        '(?:(?:every|each) ?(?:single )?day|everyday|daily|per day|nightly)' +
        E,
    ) ||
    (!/\s(?:twice|thrice|\d+ times|\d+x|three times|four times) a day$/i.test(w) &&
      cut('(\\s)(?:once )?a day$'))
  ) {
    out.days = daily.slice();
  } else if (/\s(?:twice|thrice|\d+ times|\d+x|three times|four times) a day$/i.test(w)) {
    out.days = daily.slice();
  } else if (
    cut(
      S +
        '(?:(?:(?:every|each|on|during)\\s+)?week ?days|(?:every|each)\\s+week ?day)' +
        E,
    )
  ) {
    out.days = workdays(weekend);
  } else if (
    cut(
      S +
        '(?:(?:(?:every|each|on|during)\\s+)?weekends|(?:every|each)\\s+weekend)' +
        E,
    )
  ) {
    out.days = weekend.slice();
  }
  if (out.days.length) {
    const except = find(
      S +
        '(?:except|but not|excluding|apart from)(?:\\s+(?:on|for))?\\s+(weekends?|' +
        token +
        '(?:(?:\\s*,\\s*(?:(?:and|or)\\s+)?|\\s+(?:and|or)\\s+|\\s*&\\s*|\\s*/\\s*|\\s+)' +
        token +
        ')*)' +
        E,
    );
    if (except) {
      const skip = /^weekend/i.test(except[2])
        ? weekend
        : (except[2].match(new RegExp(token, 'gi')) ?? []).map(dayIndex);
      const kept = out.days.filter((day) => skip.indexOf(day) < 0);
      if (kept.length) {
        out.days = kept;
        drop(except);
      }
    }
  }

  let hint = options.half;
  const weekly = new RegExp(S + '(?:weekly|every week|each week)' + E, 'i');
  const repeats = weekly.test(w);
  if (!out.days.length) {
    const list = new RegExp(
      S +
        '((?:every|each|weekly on|on|next|this|coming|by|until|till|before|due|for)\\s+)?(' +
        token +
        '(?:(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+|\\s*&\\s*|\\s*/\\s*|\\s+)' +
        token +
        ')*)' +
        E,
      'gi',
    );
    const index = dayIndex;
    const ranges: [number, number][] = [];
    const repeat: number[] = [];
    let single: { day: number; next: boolean } | undefined;
    let match: RegExpExecArray | null;
    while ((match = list.exec(w))) {
      const prefix = (match[2] || '').trim().toLowerCase();
      const words: string[] = match[3].match(new RegExp(token, 'gi')) ?? [];
      const short = words.some((word) => !/days?$/i.test(word));
      const strong = /^(?:every|each|weekly on|on|next|this|by|until|till)$/.test(
        prefix,
      );
      const end = match.index + match[0].length >= w.length;
      if (
        short &&
        words.length < 2 &&
        !strong &&
        !(end && /^(?:mon|tues?|weds?|thur?s?|fri)$/i.test(words[0])) &&
        !/^,?\s+(?:at\s+\d|@|\d{1,2}(?::\d\d)?\s*[ap]m\b|\d{1,2}:\d\d)/i.test(w.slice(match.index + match[0].length))
      )
        continue;
      const recurring =
        /^(?:every|each|weekly on)$/.test(prefix) ||
        words.length > 1 ||
        words.some((word) => /days$/i.test(word)) ||
        repeats;
      if (recurring) {
        words.forEach((word) => {
          if (repeat.indexOf(index(word)) < 0) repeat.push(index(word));
        });
      } else if (!single) {
        single = { day: index(words[0]), next: prefix === 'next' };
      } else continue;
      ranges.push([match.index + match[1].length, match.index + match[0].length]);
    }
    for (let i = ranges.length - 1; i >= 0; i -= 1)
      w = w.slice(0, ranges[i][0]) + ' ' + w.slice(ranges[i][1]);
    if (repeat.length) out.days = repeat.sort((a, b) => a - b);
    if (single) {
      out.weekday = single.day;
      const delta = (single.day - now.getDay() + 7) % 7 || 7;
      const sameWeek = now.getDay() + delta <= 6;
      if (!date) {
        date = add(delta + (single.next && sameWeek ? 7 : 0));
        soft = true;
      }
    }
  }
  const everyWeek =
    out.days.length && /^weekly [a-z\u0590-\u05FF]/i.test(w.trim())
      ? null
      : cut(weekly.source);

  const tomorrow = '(?:tomm?orr?ow?|tmrw|tmw|tmr|2morr?ow|2moro)';
  if (!date && cut(S + prefix + '(?:the )?day after ' + tomorrow + E))
    date = add(2);
  if (!date && cut(S + prefix + tomorrow + E)) date = add(1);
  if (!date) {
    const now0 = cut(
      S + prefix + '(?:later )?(today|tonight|this (?:morning|afternoon|evening))' + E,
    );
    if (now0) {
      date = add(0);
      const word = now0[2].toLowerCase();
      if (!hint) hint = /morning/.test(word) ? 'am' : word === 'today' ? hint : 'pm';
    }
  }
  if (!date) {
    const relative = cut(
      S +
        'in (\\d+|an?|one|two|three|four|five|six|ten|a couple(?: of)?|a few|half an) (min(?:ute)?s?|hours?|hrs?|days?|weeks?|months?)' +
        E,
    );
    if (relative) {
      const n = amount(relative[2]);
      const unit = relative[3].toLowerCase();
      if (/^(?:min|h)/.test(unit)) {
        const target = new Date(
          now.getTime() + n * (unit[0] === 'm' ? 1 : 60) * 60000,
        );
        target.setMinutes(Math.ceil(target.getMinutes() / 5) * 5, 0, 0);
        date = target;
        out.time = pad(target.getHours()) + ':' + pad(target.getMinutes());
      } else if (unit[0] === 'd') date = add(n);
      else if (unit[0] === 'w') date = add(7 * n);
      else date = new Date(now.getFullYear(), now.getMonth() + n, now.getDate());
    }
  }
  const closing = (phrase: string) => {
    const match = find(
      S + '((?:on|at|by|until|till|before|due|for)\\s+)?(?:the )?' + phrase + E,
    );
    if (
      !match ||
      !(
        match[2] ||
        /^\s*(?:$|at\s|@|\d)/i.test(w.slice(match.index + match[0].length))
      )
    )
      return null;
    drop(match);
    return match;
  };
  if (!date) {
    const month = closing('(?:end|last day) of (?:the |this |(next) )?month');
    if (month)
      date = new Date(now.getFullYear(), now.getMonth() + (month[3] ? 2 : 1), 0);
  }
  if (!date && closing('(?:end of (?:the |this )?week|eow)')) {
    const last = workdays(weekend).slice(-1)[0];
    date = add((last - now.getDay() + 7) % 7);
  }
  if (!date && closing('(?:eod|cob|end of (?:the )?day)')) date = add(0);
  if (!date) {
    const next = cut(S + prefix + 'next (week|month)' + E);
    if (next)
      date =
        next[2].toLowerCase() === 'week'
          ? add(7)
          : new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }
  if (!date) {
    const named = cut(
      S +
        '(?:(?:by|until|before|for)\\s+)?(this|next|on the|over the|at the|during the) weekend' +
        E,
    );
    if (named)
      date = add(
        (weekend.indexOf(now.getDay()) >= 0
          ? 0
          : (Math.min(weekend[0] || 7, weekend[1] || 7) - now.getDay() + 7) % 7) +
          (named[2].toLowerCase() === 'next' ? 7 : 0),
      );
  }

  const fixed = (month: number, day: number, year?: number) => {
    if (month < 0 || month > 11 || day < 1 || day > 31) return undefined;
    const y = year ?? now.getFullYear();
    let result = new Date(y, month, day);
    if (result.getMonth() !== month) return undefined;
    if (year === undefined && ymdLocal(result) < today)
      result = new Date(y + 1, month, day);
    return result;
  };
  const yearOf = (value?: string) =>
    value ? (value.length <= 2 ? 2000 : 0) + Number(value) : undefined;
  if (!date || soft) {
    const named = find(
      S +
        prefix +
        '(?:the )?(' +
        months +
        ')\\.? (\\d{1,2})(?:st|nd|rd|th)?(?:,? (\\d{4}))?' +
        E,
    );
    const result =
      named &&
      fixed(
        monthKeys.indexOf(named[2].slice(0, 3).toLowerCase()),
        Number(named[3]),
        yearOf(named[4]),
      );
    if (named && result) {
      date = result;
      soft = false;
      drop(named);
    }
  }
  if (!date || soft) {
    const named = find(
      S +
        prefix +
        '(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (' +
        months +
        ')\\.?(?:,? (\\d{4}))?' +
        E,
    );
    const result =
      named &&
      fixed(
        monthKeys.indexOf(named[3].slice(0, 3).toLowerCase()),
        Number(named[2]),
        yearOf(named[4]),
      );
    if (named && result) {
      date = result;
      soft = false;
      drop(named);
    }
  }
  if (!date || soft) {
    const ordinal =
      find(
        S +
          '(?:on|by|until|till|before|due)\\s+(?:the )?(\\d{1,2})(?:st|nd|rd|th)' +
          '(?!\\s+(?:floor|time|grade|place|street|avenue|anniversary|birthday|day|week|month|year|quarter|round|attempt|try|chapter|page|edition|season|episode|row|level|lesson|step|draft|version)s?\\b)' +
          E,
      ) ?? find(S + '(?:for )?the (\\d{1,2})(?:st|nd|rd|th)$');
    const day = ordinal ? Number(ordinal[2]) : 0;
    if (ordinal && day >= 1 && day <= 31) {
      ordinalDay = day;
      let found: Date | undefined;
      for (let i = 0; i < 13 && !found; i += 1) {
        const result = new Date(now.getFullYear(), now.getMonth() + i, day);
        if (result.getDate() === day && ymdLocal(result) >= today)
          found = result;
      }
      if (found) {
        date = found;
        soft = false;
      }
      drop(ordinal);
    }
  }
  if (!date || soft) {
    const numeric = find(
      S +
        '((?:on|by|until|till|before|due)\\s+)?(\\d{1,2})([/.])(\\d{1,2})(?:[/.](\\d{2,4}))?' +
        E,
    );
    if (
      numeric &&
      (numeric[2] ||
        (numeric[6] || '').length === 4 ||
        (numeric[4] === '/' &&
          /^\s*(?:$|at\s|@|\d)/i.test(
            w.slice(numeric.index + numeric[0].length),
          )))
    ) {
      const a = Number(numeric[3]);
      const b = Number(numeric[5]);
      const lead = a > 12 ? false : b > 12 ? true : !/[\u0590-\u05FF]/.test(input) && monthFirst();
      const result = fixed(
        (lead ? a : b) - 1,
        lead ? b : a,
        yearOf(numeric[6]),
      );
      if (result) {
        date = result;
        soft = false;
        drop(numeric);
      }
    }
  }

  let hour: number | undefined;
  let minute = 0;
  let half: Half | undefined;
  if (!out.time) {
    const at = '(?:(?:at|@|by|around|about)\\s*)?';
    const guard = '((?:after|before|until|till|til|since|from|past)\\s+)?';
    const named = cut(S + at + '(noon|midday|midnight)' + E);
    if (named) {
      out.time = named[2].toLowerCase() === 'midnight' ? '00:00' : '12:00';
    } else {
      const part = find(
        S + guard + at + '(half|quarter) (past|to) (\\d{1,2})(?:\\s*(am|pm))?' + E,
      );
      const stated = find(
        S +
          guard +
          at +
          '(\\d{1,2})(?:[:.]([0-5]\\d))?\\s*(a\\.?m\\.?|p\\.?m\\.?)' +
          E,
      );
      const colon = find(S + guard + at + '([01]?\\d|2[0-3]):([0-5]\\d)' + E);
      const clock = find(S + guard + at + "(\\d{1,2})\\s*o['’]?clock" + E);
      const bare = find(S + '(?:at|@)\\s*(\\d{1,2})' + E);
      if (part && !part[2] && Number(part[5]) >= 1 && Number(part[5]) <= 12) {
        const to = part[4].toLowerCase() === 'to';
        hour = ((Number(part[5]) + (to ? 11 : 0) - 1) % 12) + 1;
        minute = part[3].toLowerCase() === 'half' ? 30 : to ? 45 : 15;
        if (part[6]) half = part[6].toLowerCase() as Half;
        drop(part);
      } else if (stated && !stated[2] && Number(stated[3]) <= 23) {
        const h = Number(stated[3]);
        minute = Number(stated[4] ?? 0);
        if (h > 12 || h === 0) out.time = pad(h) + ':' + pad(minute);
        else {
          hour = h;
          half = stated[5].toLowerCase()[0] === 'a' ? 'am' : 'pm';
        }
        drop(stated);
      } else if (colon && !colon[2]) {
        const h = Number(colon[3]);
        minute = Number(colon[4]);
        if (h >= 13 || h === 0 || colon[3][0] === '0')
          out.time = pad(h) + ':' + pad(minute);
        else hour = h;
        drop(colon);
      } else if (clock && !clock[2] && Number(clock[3]) >= 1 && Number(clock[3]) <= 12) {
        hour = Number(clock[3]);
        drop(clock);
      } else if (
        bare &&
        Number(bare[2]) <= 23 &&
        !/(?:look|looking|looked|stare|laugh|aim|point|good|great|bad|better|best)$/i.test(
          w.slice(0, bare.index),
        )
      ) {
        const h = Number(bare[2]);
        if (h >= 13 || h === 0) out.time = pad(h) + ':00';
        else hour = h;
        drop(bare);
      }
    }
  }
  if (hour !== undefined || out.time) {
    const part = cut(
      S +
        '(?:(?:in|at|during|on)\\s+(?:the\\s+)?)?(morning|afternoon|evening|night|בבוקר|בצהריים|אחר הצהריים|בערב|בלילה)' +
        E,
    );
    if (part && !hint && hour !== undefined) {
      const word = part[2].toLowerCase();
      hint =
        word === 'morning' || word === 'בבוקר'
          ? 'am'
          : (word === 'night' || word === 'בלילה') &&
              (hour <= 4 || hour === 12)
            ? 'am'
            : 'pm';
    }
  }
  if (hour !== undefined && !hint && partWord)
    hint =
      partWord === 'morning' ||
      (partWord === 'night' && (hour <= 4 || hour === 12))
        ? 'am'
        : 'pm';
  if (hour !== undefined) {
    let chosen = half ?? hint ?? context(w, hour);
    if (!chosen) {
      out.ambiguousHour = true;
      chosen = hour === 12 || hour <= 7 ? 'pm' : 'am';
      if (hour >= 6 && hour <= 11) {
        const key = date ? ymdLocal(date) : (options.base ?? today);
        const other: Half = chosen === 'am' ? 'pm' : 'am';
        const minutes = now.getHours() * 60 + now.getMinutes();
        const at = (value: Half) => to24(hour as number, value) * 60 + minute;
        if (
          key === today &&
          !out.days.length &&
          !out.times &&
          at(chosen) <= minutes &&
          at(other) > minutes
        )
          chosen = other;
        out.assumed = chosen;
        out.hour = hour;
        out.minute = minute;
      }
    }
    out.time = pad(to24(hour, chosen)) + ':' + pad(minute);
  }

  if (everyWeek && !out.days.length)
    out.days = [
      (date ?? (options.base ? parseYmdLocal(options.base) : now)).getDay(),
    ];
  if (out.every && out.every.freq === 'monthly') {
    if (nthWeekday) out.every = { ...out.every, nthWeekday };
    else if (monthdays) out.every = { ...out.every, byMonthday: monthdays };
    else if (ordinalDay === 31) out.every = { ...out.every, byMonthday: [-1] };
    const shape = out.every;
    if (shape.nthWeekday || shape.byMonthday) {
      const from = date ?? (options.base ? parseYmdLocal(options.base) : add(0));
      for (let i = 0; i < 400; i += 1) {
        const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
        const last = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
        const hit = shape.nthWeekday
          ? day.getDay() === shape.nthWeekday.weekday &&
            (shape.nthWeekday.nth < 0
              ? day.getDate() + 7 > last
              : Math.ceil(day.getDate() / 7) === shape.nthWeekday.nth)
          : (shape.byMonthday ?? []).indexOf(day.getDate()) >= 0 ||
            ((shape.byMonthday ?? []).indexOf(-1) >= 0 && day.getDate() === last);
        if (hit) {
          date = day;
          break;
        }
      }
    }
  }
  if (date) out.date = ymdLocal(date);
  if (out.every) {
    if (out.every.freq !== 'weekly') out.days = [];
    else if (!out.days.length && out.weekday !== undefined) out.days = [out.weekday];
    else if (out.days.length && out.every.interval === 1) out.every = undefined;
  }
  out.found = !!(out.date || out.time || out.days.length || out.times || out.every);
  out.rest = tidy(w + (partWord && !out.time ? ' ' + phrases[partWord] : ''));
  if (!/[a-z]/i.test(original) && /[a-z]/i.test(out.rest)) out.rest = original;
  return out;
}
