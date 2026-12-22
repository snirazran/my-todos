import { addDaysYMD } from '@/lib/taskOccurrence';
import { reminderKeys, reminderLabels, type Reminder } from '@/lib/chatReminder';
import { ymdLocal } from '../utils';
import { parseWhen } from './when';

export type BoardTask = {
  id: string;
  title: string;
  date?: string;
  time: string;
  reminder?: string;
  repeats?: boolean;
  shared?: boolean;
  saved?: boolean;
  hasNotes?: boolean;
  steps?: number;
  upcoming?: { id: string; date: string }[];
};
export const commandKinds = ['move', 'time', 'reminder', 'note', 'steps', 'delete'] as const;
export type CommandKind = (typeof commandKinds)[number];
export type Patch = {
  date?: string;
  time?: string;
  shift?: { days: number; minutes: number };
  reminder?: Reminder | 'none';
  note?: string;
  steps?: string[];
  remove?: boolean;
};
export type Change = { task: BoardTask; patch: Patch; every?: boolean };
export type Ask =
  | 'which' | 'same' | 'date' | 'time' | 'reminder' | 'note' | 'steps' | 'scope' | 'confirm';
export type Request = { method: 'PUT' | 'DELETE'; body: Record<string, unknown> };
export type Command = {
  kind: CommandKind;
  text: string;
  changes: Change[];
  ask?: Ask;
  options?: BoardTask[];
  patch?: Patch;
  agreed?: boolean;
  rest?: string;
  retried?: boolean;
  problem?: string;
  done?: string;
  undo?: Request[];
};
export type CommandReply = { command?: Command; reply: string };
export type CommandContext = {
  tasks: BoardTask[];
  now?: Date;
  weekend?: number[];
  viewed?: string;
  focus?: BoardTask;
  created?: BoardTask;
};
export type CommandAnswer = {
  kind: 'change' | 'ask' | 'new';
  ask: 'none' | 'which' | 'date' | 'time' | 'note' | 'steps';
  topic: CommandKind;
  changes: {
    task?: BoardTask;
    options: BoardTask[];
    date: string;
    time: string;
    reminder: Reminder | 'none' | 'keep';
    note: string;
    steps: string[];
    remove: boolean;
    every: boolean;
  }[];
  rest: string;
};

const HEBREW = /[\u0590-\u05FF]/;
const STEP_LIMIT = 20;
const OPTION_LIMIT = 6;
const politeStart =
  /^(?:(?:hey|hi|ok|okay|so|actually|please|frog|froggy)[,!]?\s+|(?:can|could|would|will) you (?:please )?|i(?:['’]d| would) like (?:you )?to |(?:i )?(?:wanna|want (?:you )?to) |let['’]?s |היי[,!]? |אוקיי[,!]? |טוב[,!]? |בעצם[,!]? |בבקשה[,!]? |(?:אתה |את )?(?:יכול|יכולה|תוכל|תוכלי) (?:בבקשה )?|אפשר (?:בבקשה )?|(?:אני )?(?:רוצה|אשמח) (?:ש(?=ת))?)/i;
const needStart = /^(?:i (?:need|have|gotta|got) (?:to )?|(?:אני )?(?:צריך|צריכה|חייב|חייבת) )/i;
const politeEnd = /(?:[,\s]+(?:please|thanks|thank you|בבקשה|תודה))?[\s.!?]*$/i;

const stop = new Set(
  'the a an my our to for of on in at with task tasks goal goals item thing one that this it and from את של שלי עם על המשימה משימה המטרה מטרה הזה הזאת זה'.split(' '),
);
const finals: Record<string, string> = { ם: 'מ', ן: 'נ', ץ: 'צ', ף: 'פ', ך: 'כ' };

const notWord = new RegExp('[^\\p{L}\\p{N}]+', 'gu');

export function words(text: string) {
  return text
    .toLowerCase()
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/['’"״׳]s?\b/g, '')
    .replace(notWord, ' ')
    .trim()
    .split(' ')
    .filter((word) => word && !stop.has(word));
}

function forms(word: string) {
  const out = [word];
  if (HEBREW.test(word)) {
    let bare = word;
    for (let i = 0; i < 2; i += 1) {
      if (bare.length > 3 && /^[הולבמשכ]/.test(bare)) {
        bare = bare.slice(1);
        out.push(bare);
      }
    }
    return out.map((form) => form.replace(/[םןץףך]$/, (letter) => finals[letter]));
  }
  if (word.length > 4) out.push(word.replace(/(?:ies|es|s|ing|ed)$/, ''));
  return out;
}

function alike(a: string, b: string) {
  const left = forms(a);
  const right = forms(b);
  return left.some((x) =>
    right.some((y) => {
      if (x === y) return true;
      const [short, long] = x.length < y.length ? [x, y] : [y, x];
      return short.length >= (HEBREW.test(short) ? 4 : 3) &&
        long.startsWith(short) && long.length - short.length <= (HEBREW.test(short) ? 2 : 4);
    }),
  );
}

type Match = { task: BoardTask; said: number; title: number };

function rate(phrase: string, tasks: BoardTask[]): Match[] {
  const said = words(phrase);
  if (!said.length) return [];
  return tasks
    .map((task) => {
      const title = words(task.title);
      return {
        task,
        said: said.filter((word) => title.some((other) => alike(word, other))).length / said.length,
        title: title.length
          ? title.filter((word) => said.some((other) => alike(word, other))).length / title.length
          : 0,
      };
    })
    .filter((match) => match.said > 0)
    .sort((a, b) => b.said - a.said || b.title - a.title);
}

export function findTasks(phrase: string, tasks: BoardTask[], viewed?: string) {
  const rated = rate(phrase, tasks);
  const full = rated.filter((match) => match.said === 1);
  if (!full.length) return { exact: [], near: rated.map((match) => match.task) };
  const whole = full.filter((match) => match.title === 1);
  const pool = (whole.length ? whole : full).map((match) => match.task);
  const here = viewed ? pool.filter((task) => onDay(task, viewed)) : [];
  return { exact: here.length === 1 ? here : pool, near: rated.map((match) => match.task) };
}

const onDay = (task: BoardTask, date: string) =>
  task.upcoming ? task.upcoming.some((item) => item.date === date) : task.date === date;

function atDay(task: BoardTask, date: string): BoardTask {
  const hit = task.upcoming?.find((item) => item.date === date);
  return hit ? { ...task, id: hit.id, date } : task;
}

const partOfDay = /^(?:in the (?:morning|afternoon|evening)|at night|ב?(?:בוקר|צהריים|ערב|לילה)|אחר הצהריים)$/;
const hebrewNumber = '(?:אחת|שתיים|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע|עשר(?: ואחת)?)';
const spans: [RegExp, number, number][] = [
  [/^(?:by )?(?:a|one|1) day(?: (?:later|forward|ahead))?$|^(?:ב)?יום(?: אחד)?(?: קדימה)?$/i, 1, 0],
  [/^(?:by )?(?:two|2) days(?: (?:later|forward|ahead))?$|^(?:ב)?יומיים(?: קדימה)?$/i, 2, 0],
  [/^(?:by )?(?:a|one|1) week(?: (?:later|forward|ahead))?$|^(?:ב)?שבוע(?: אחד)?(?: קדימה)?$/i, 7, 0],
  [/^(?:by )?half an hour(?: later)?$|^(?:ב)?חצי שעה(?: קדימה)?$/i, 0, 30],
  [/^(?:by )?(?:an|one|1) hour(?: later)?$|^(?:ב)?שעה(?: אחת)?(?: קדימה)?$/i, 0, 60],
  [/^(?:by )?(?:two|2) hours(?: later)?$|^(?:ב)?שעתיים(?: קדימה)?$/i, 0, 120],
];

function variants(text: string) {
  const value = text.trim().replace(/[.!?,]+$/, '');
  const out = [value.replace(/^(?:to|until|till|for|by)\s+/i, '')];
  if (/^\d{1,2}(?::\d\d)?$/.test(out[0])) out.push('at ' + out[0]);
  if (/^the weekend$/i.test(out[0])) out.push('this weekend');
  if (HEBREW.test(value)) {
    const bare = value.replace(/^(?:עד\s+)?(?:ל[-־]?\s*|ב[-־]?\s*(?=\d))/, '').replace(/^עד\s+/, '');
    out.push(bare, 'יום ' + bare, 'ב' + bare);
    if (/^(?:ה?שעה\s+)?\d/.test(bare) || new RegExp('^(?:ה?שעה\\s+)?' + hebrewNumber).test(bare))
      out.push(bare.replace(/^(?:ה?שעה\s+)?/, 'בשעה '));
    if (/^עוד\s/.test(bare)) out.push('ב' + bare);
    const spoken = /^(.+?)\s+ל(?:שעה\s+|[-־]?)(\d.*)$/.exec(bare);
    if (spoken) out.push(spoken[1] + ' בשעה ' + spoken[2]);
  }
  return Array.from(new Set(out)).filter(Boolean);
}

export function readWhen(text: string, now: Date, weekend?: number[]): Patch | null {
  const plainText = text.trim().replace(/[.!?,]+$/, '');
  for (const [pattern, days, minutes] of spans)
    if (pattern.test(plainText)) return { shift: { days, minutes } };
  for (const value of variants(text)) {
    const when = parseWhen(value, { now, weekend });
    const rest = when.rest.trim();
    if (!when.found || when.unsupported || when.days.length || when.every) continue;
    if (rest && !partOfDay.test(rest)) continue;
    if (when.date || when.time)
      return { ...(when.date ? { date: when.date } : {}), ...(when.time ? { time: when.time } : {}) };
  }
  return null;
}

function splitWhen(text: string, now: Date, weekend?: number[]) {
  const parts = text.trim().split(/\s+/);
  let found: { target: string; when: Patch; linked: boolean } | null = null;
  for (let i = parts.length - 1; i > 0; i -= 1) {
    const tail = parts.slice(i).join(' ');
    const when = readWhen(tail, now, weekend);
    if (when)
      found = {
        target: parts.slice(0, i).join(' '), when,
        linked: !!when.shift || /^(?:to|until|till|by)$|^(?:ל|עד$)/i.test(parts[i]),
      };
  }
  return found && {
    ...found,
    target: found.target.replace(/\s+(?:to|until|till|for|by|on|at|עד)$/i, ''),
  };
}

const stepSplit = (text: string) =>
  text
    .split(/\s*(?:[,;\n•]|\s-\s|(?:^|\s)\d+[.)]\s)\s*(?:and\s+|then\s+|ו(?=\S))?|\s+and(?: then)?\s+|\s+ו(?=[א-ת]{2})/i)
    .map((item) => item.replace(/^[\s\-–*]+|[\s.]+$/g, ''))
    .filter(Boolean)
    .map((item) => (item.charAt(0).toUpperCase() + item.slice(1)).slice(0, 120));

type Parsed = {
  kind: CommandKind;
  target: string;
  patch: Patch;
  strong: boolean;
  alternate?: string;
};

const noteWord = '(?:הערה|הערות|נוט|נוטס|נוטים|פתק)';
const stepWord = "(?:צ['’׳]?ק ?ליסט(?:ים)?|צקליסט(?:ים)?|שלבים|שלב|תתי? משימות|סעיפים|סעיף)";
const heAdd = '(?:תוסיפי|תוסיף|הוסף|הוסיפי|להוסיף|אוסיף|תרשום|תרשמי|תכתוב|תכתבי|לכתוב|שים|תשים|תשימי)';
const heRemove = '(?:תדלג על|תדלגי על|דלג על|תמחקי|תמחק|מחק|מחקי|למחוק|תסיר|תסירי|להסיר|תורידי|תוריד|להוריד|תבטלי|תבטל|בטל|לבטל)';
const heMove =
  '(?:תזיזי|תזיז|הזז|להזיז|תעבירי|תעביר|העבר|להעביר|תדחי|תדחה|דחה|לדחות|תקדימי|תקדים|להקדים)';

function parse(input: string, tasks: BoardTask[], now: Date, weekend?: number[]): Parsed | null {
  const make = (kind: CommandKind, target = '', patch: Patch = {}, strong = true, alternate?: string): Parsed => ({
    kind, target: target.replace(politeEnd, '').trim(), patch, strong, alternate,
  });
  let match: RegExpExecArray | null;
  const has = (pattern: RegExp) => (match = pattern.exec(input));

  if (
    has(/^(?:remove|delete|cancel|turn off|drop|take off|stop) (?:the |my |all )?(?:reminders?|alerts?|notifications?)(?: (?:from|for|on|of|to|about) (.+))?$/i) ||
    has(new RegExp('^' + heRemove + ' (?:את )?(?:ה)?תזכור(?:ת|ות)(?: (?:של |מה?|לה?|על |ב)(.+))?$'))
  )
    return make('reminder', match![1], { reminder: 'none' });

  const reminded =
    /^(?:remind me|give me a (?:reminder|heads[- ]up)|ping me)(?: (.+?))? (?:about|for|of) (.+)$/i.exec(input) ??
    /^(?:add|set|put|create|schedule)(?: me)? (?:a |an |the )?(?:(.+?) )?(?:reminder|alert) (?:to|for|on|about) (.+)$/i.exec(input) ??
    new RegExp('^תזכירי? לי(?: (.+?))? (?:על |לגבי |בקשר ל)(.+)$').exec(input) ??
    new RegExp('^' + heAdd + ' (?:לי )?תזכורת(?: (של .+?|.+? לפני))? (?:ל|על |ב)(.+)$').exec(input);
  if (reminded) {
    const lead = readLead(reminded[1] ?? '') ?? readLead(reminded[2]);
    const target = reminded[2].replace(leadPhrase, ' ').trim();
    const split = splitWhen(target, now, weekend);
    const early = !lead && reminded[1] ? readWhen(reminded[1], now, weekend) : null;
    if (reminded[1] && !lead && !early) return null;
    return make(
      'reminder',
      split?.target ?? target,
      { ...early, ...split?.when, ...(lead ? { reminder: lead } : {}) },
      false,
      split ? target : undefined,
    );
  }

  if (
    has(/^(?:add|put|write|attach|leave|make) (?:a |an |some |the )?notes? (?:to|on|for|in|about) (.+?)(?:\s*[:,]\s*|\s+(?:that says|saying|that|with)\s+)(.+)$/i) ||
    has(/^notes? (?:for|on) (.+?)\s*:\s*(.+)$/i) ||
    has(new RegExp('^' + heAdd + ' (?:לי )?' + noteWord + ' (?:למשימה (?:של )?|ל|ב|על )(.+?)\\s*[:,]\\s*(.+)$'))
  )
    return make('note', match![1], { note: match![2].trim() });
  if (has(new RegExp('^' + heAdd + ' (?:לי )?' + noteWord + ' (?:למשימה (?:של )?|ל|ב|על )(.+)$'))) {
    const said = match![1].split(' ');
    for (let i = said.length - 1; i > 0; i -= 1) {
      const target = said.slice(0, i).join(' ');
      if (/^ש[א-ת]{2}/.test(said[i]) && findTasks(target, tasks).exact.length)
        return make('note', target, {
          note: said.slice(i).join(' ').replace(/^(?:שאומרת?\s+|ש)/, ''),
        });
    }
  }
  if (
    has(/^(?:add|put|write|save) (.+?) (?:to|in|into|as a note (?:to|on|for)) (?:the )?(?:notes? (?:of|for|on|in) )?(.+?)(?:['’]s)?(?: notes?)$/i) ||
    has(/^(?:add|put|write|save) (.+?) (?:to|in|into) (?:the )?notes? (?:of|for|on|in) (.+)$/i)
  )
    return make('note', match![2], { note: match![1].trim() });
  if (
    has(/^(?:add|put|write|attach|leave|make) (?:a |an |some |the )?notes?(?: (?:to|on|for|in|about) (.+))?$/i) ||
    has(new RegExp('^' + heAdd + ' (?:לי )?' + noteWord + '(?: (?:למשימה (?:של )?|ל|ב|על )(.+))?$'))
  )
    return /^self\b/i.test(match![1] ?? '') ? null : make('note', match![1]);

  if (
    has(/^(?:add|make|create|put|give) (?:a |an |some |the )?(?:checklists?|steps?|sub-?tasks?|sub-?items?) (?:to|for|on|in|under) (.+?)(?:\s*:\s*|\s*,\s*|\s+(?:with|of|like)\s+)(.+)$/i) ||
    has(new RegExp('^' + heAdd + ' (?:לי )?' + stepWord + ' (?:למשימה (?:של )?|ל|ב|על )(.+?)(?:\\s*:\\s*|\\s*,\\s*|\\s+(?:של|עם)\\s+)(.+)$'))
  )
    return make('steps', match![1], { steps: stepSplit(match![2]) });
  if (
    has(/^(?:add|put) (.+?) (?:to|in|on|into|as steps? (?:to|for|in|of)) (?:the |my )?(?:checklists?|steps?|sub-?tasks?) (?:of|for|on|in) (.+)$/i) ||
    has(/^(?:add|put) (.+?) (?:to|in|on|into) (?:the |my )?(.+?)(?:['’]s)? (?:checklist|steps|sub-?tasks|list)$/i) ||
    has(/^(?:add|put) (.+?) as (?:a )?(?:steps?|sub-?tasks?) (?:to|for|in|of|on|under) (.+)$/i)
  )
    return /^(?:to-?do|todo|task|goal|my|bucket)$/i.test(match![2])
      ? null
      : make('steps', match![2], { steps: stepSplit(match![1]) }, /checklist|steps?|sub-?tasks?/i.test(input));
  if (
    has(/^(?:add|make|create|put|give) (?:a |an |some |the )?(?:checklists?|steps?|sub-?tasks?|sub-?items?)(?: (?:to|for|on|in|under) (.+))?$/i) ||
    has(/^break (?:down )?(.+?) (?:down )?into (?:smaller )?(?:steps|sub-?tasks|parts)$/i) ||
    has(new RegExp('^' + heAdd + ' (?:לי )?' + stepWord + '(?: (?:למשימה (?:של )?|ל|ב|על )(.+))?$'))
  )
    return make('steps', match![1]);

  if (
    has(/^(?:add|set|give|put|choose|pick|change) (?:a |an |the )?(?:time|hour|start time) (?:to|for|on|of) (.+)$/i) ||
    has(new RegExp('^(?:' + heAdd + '|תקבע|תקבעי|קבע|תשנה|תשני) (?:את )?(?:ה)?שעה (?:של (?:ה)?|לה?|על |ב)(.+)$'))
  ) {
    const split = splitWhen(match![1], now, weekend);
    return make('time', split?.target ?? match![1], split?.when ?? {}, true, split ? match![1] : undefined);
  }

  if (
    has(/^(move|reschedule|re-schedule|postpone|push back|push|shift|delay|put off|bring forward|change|switch|set|make) (?:the )?(?:(?:date|day|time) (?:of|for) )?(.+)$/i) ||
    has(new RegExp('^(' + heMove + '|תשני|תשנה|שנה|לשנות|תקבעי|תקבע|קבע|תשימי|תשים|שים) (?:לי )?(?:את )?(.+)$'))
  ) {
    const verb = match![1].toLowerCase();
    const sure = /^(?:move|re-?schedule|postpone|delay|put off|push back|bring forward)$/.test(verb) ||
      new RegExp('^' + heMove + '$').test(verb);
    const loose = /^(?:make|set|תקבעי?|קבע|תשימי?|תשים|שים)$/.test(verb);
    const split = splitWhen(match![2], now, weekend);
    const kind = split && split.when.time && !split.when.date ? 'time' : 'move';
    if (split)
      return make(kind, split.target, split.when,
        split.linked && (sure || /^(?:push|shift)$/.test(verb)), match![2]);
    if (loose || /^(?:change|switch|set|push|shift|תשני|תשנה|שנה|לשנות)$/.test(verb)) return null;
    return make('move', match![2], {}, sure && !/^(?:move|להעביר|להזיז)$/.test(verb));
  }

  if (
    has(/^(delete|remove|erase|get rid of|cancel|scratch|clear|drop|take|skip) (.+?)(?: (?:from|off)(?: of)? (?:my |the )?(?:list|board|day|tasks|goals|schedule|plan)(?: (?:today|completely|entirely))?| completely| entirely| altogether)?$/i) ||
    has(new RegExp('^(' + heRemove + ') (?:לי )?(?:את )?(.+?)(?: (?:מהרשימה|מהלוח|לגמרי|לחלוטין))?$'))
  )
    return make('delete', match![2], { remove: true },
      /^(?:delete|remove|erase|get rid of)$/i.test(match![1]) || /^(?:ת|מחק|בטל)/.test(match![1]));
  return null;
}

const leadPhrase =
  /(?:^|\s)(?:(?:\d+|five|ten|fifteen|thirty|sixty) ?(?:minutes?|mins?|m)|(?:a )?quarter(?: of)? an hour|half an hour|(?:1|an?|one) hour) (?:before(?:hand)?|early|in advance)(?=\s|$)|(?:^|\s)(?:(?:\d+|חמש עשרה|חמש|עשר|שלושים) דקות|(?:רבע |חצי )?שעה) (?:לפני|מראש)(?=\s|$)/i;

export function readLead(text: string): Reminder | null {
  const value = text.trim().toLowerCase().replace(/[.!?]+$/, '');
  if (!value) return null;
  if (/^(?:at (?:the )?(?:start|time|event)|at start|when it starts|on time|right then|בזמן|בהתחלה|בדיוק בזמן|כשזה מתחיל)$/.test(value))
    return 'at_time';
  if (/quarter|רבע/.test(value)) return '15m';
  if (/half|חצי/.test(value)) return '30m';
  if (/(?:^|\s)(?:1|an?|one) hour|60|sixty|(?:^|\s)שעה(?: אחת)?(?:\s|$)/.test(value) && !/\d:\d/.test(value)) return '1h';
  const number = /(?:^|\s)(5|10|15|30|five|ten|fifteen|thirty|חמש עשרה|חמש|עשר|שלושים)(?:\s*(?:minutes?|mins?|m|דקות))(?=\s|$)|^(5|10|15|30)$/.exec(value);
  const key = number?.[1] ?? number?.[2];
  return key
    ? ({ 5: '5m', five: '5m', חמש: '5m', 10: '10m', ten: '10m', עשר: '10m', 15: '15m', fifteen: '15m',
        'חמש עשרה': '15m', 30: '30m', thirty: '30m', שלושים: '30m' } as Record<string, Reminder>)[key]
    : null;
}

const pronoun =
  /^(?:it|that|this|that one|this one|the (?:task|goal|last one)|them|זה|זאת|אותו|אותה|אותם|את זה|המשימה|המשימה הזאת|המשימה הזו)$/i;
const everything =
  /^(?:everything|all|all (?:of )?(?:my |the )?(?:tasks|goals|things)|all of (?:it|them)|the rest|הכל|הכול|כל המשימות|כל המטרות|את הכל|כל מה שנשאר)(?:\s+(?:left|remaining|שלי|שנשארו))?$/i;
const several = /\b(?:and|then|also)\s+(?:please\s+)?(?:move|delete|remove|add|cancel|postpone|reschedule|set|remind|change|push|buy|call|send)\b|(?:^|\s)ו(?:גם\s+)?(?:ת(?:זיז|עביר|מחק|וסיף|דחה|בטל|זכיר|קבע|שים|וריד|קנה))/i;
const hint =
  /\b(?:move|moved|re-?schedul\w*|postpon\w*|push|delay\w*|delete|remove|cancel|checklist|sub-?tasks?|steps?|notes?|instead|no longer|don['’]?t need|not (?:doing|going)|forget about|skip|earlier|later)\b|להזיז|תזיז|הזז|להעביר|תעביר|לדחות|תדחה|להקדים|תקדים|למחוק|תמחק|מחק|תבטל|לבטל|תוריד|להוריד|הער(?:ה|ות)|נוט|צ.?קליסט|שלבים|תזכורת|במקום|כבר לא|לא צריך|תשכח/i;

const hintAll = new RegExp(hint.source, 'gi');
const extras = /(?:^|\s)(?:עם|בלי|ללא|with|without)\s+(?:an?\s+)?(?:תזכורת|הערה|צ.?קליסט|notes?|steps|checklist)(?=[\s,.]|$)/gi;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const short = (title: string) => (title.length > 34 ? title.slice(0, 32).trimEnd() + '…' : title);

export function clock(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return (hour % 12 || 12) + (minute ? ':' + time.slice(3) : '') + (hour < 12 ? ' AM' : ' PM');
}

export function dayName(date: string, now: Date) {
  const today = ymdLocal(now);
  if (date === today) return 'today';
  if (date === addDaysYMD(today, 1)) return 'tomorrow';
  if (date === addDaysYMD(today, -1)) return 'yesterday';
  const day = new Date(date + 'T12:00:00');
  return date > today && date < addDaysYMD(today, 7)
    ? day.toLocaleDateString('en-US', { weekday: 'long' })
    : day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const onDate = (date: string, now: Date) => {
  const day = dayName(date, now);
  return /^(?:today|tomorrow|yesterday)$/.test(day) ? day : 'on ' + day;
};

function shifted(task: BoardTask, patch: Patch, now: Date): Patch {
  if (!patch.shift) return patch;
  const { shift, ...rest } = patch;
  const today = ymdLocal(now);
  if (shift.days) {
    const from = task.date && task.date > today ? task.date : today;
    return { ...rest, date: addDaysYMD(from, shift.days) };
  }
  if (!task.time) return rest;
  const [hour, minute] = task.time.split(':').map(Number);
  const total = hour * 60 + minute + shift.minutes;
  if (total >= 1440) return rest;
  return {
    ...rest,
    time: String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0'),
  };
}

export function summary(command: Command, now = new Date()) {
  const { changes } = command;
  if (changes.length > 1) {
    const removed = changes.filter((change) => change.patch.remove).length;
    if (removed === changes.length) return removed + ' goals deleted';
    const dates = new Set(changes.map((change) => change.patch.date));
    const [date] = Array.from(dates);
    return dates.size === 1 && date && !removed
      ? changes.length + ' goals moved to ' + dayName(date, now)
      : changes.length + ' goals updated';
  }
  const { task, patch, every } = changes[0];
  if (patch.remove) return task.repeats && !every ? 'Skipped ' + dayName(task.date!, now) : 'Goal deleted';
  if (patch.date) return 'Moved to ' + dayName(patch.date, now) + (patch.time ? ', ' + clock(patch.time) : '');
  if (patch.note) return 'Note added';
  if (patch.steps?.length) return patch.steps.length === 1 ? 'Step added' : patch.steps.length + ' steps added';
  if (patch.reminder === 'none') return 'Reminder removed';
  if (patch.reminder) return 'Reminder set';
  return 'Set for ' + clock(patch.time!);
}

export function doneReply(command: Command, now = new Date()) {
  const { changes } = command;
  if (changes.length > 1)
    return changes.every((change) => change.patch.remove)
      ? 'Poof. All ' + changes.length + ' are gone.'
      : 'Done! ' + changes.length + ' goals changed.';
  const { task, patch, every } = changes[0];
  const name = '“' + short(task.title) + '”';
  if (patch.remove)
    return task.repeats && !every ? 'Okay, skipping ' + dayName(task.date!, now) + '.' : 'Gone. One less thing!';
  if (patch.date)
    return 'Moved ' + name + ' to ' + dayName(patch.date, now) + (patch.time ? ' at ' + clock(patch.time) : '') + '.';
  if (patch.note) return 'Noted on ' + name + '.';
  if (patch.steps?.length)
    return patch.steps.length === 1 ? 'Added a step to ' + name + '.' : patch.steps.length + ' steps on ' + name + '.';
  if (patch.reminder === 'none') return 'Got it. No reminder for ' + name + '.';
  const time = patch.time || task.time;
  if (patch.reminder)
    return patch.reminder === 'at_time'
      ? 'I’ll remind you at ' + clock(time) + '.'
      : 'I’ll remind you ' + reminderLabels[patch.reminder].toLowerCase() + '.';
  return name + ' is set for ' + clock(patch.time!) + '.';
}

const verbs: Record<CommandKind, string> = {
  move: 'move', time: 'set a time for', reminder: 'remind you about',
  note: 'add a note to', steps: 'add steps to', delete: 'delete',
};

export function advance(command: Command, now = new Date()): CommandReply {
  const today = ymdLocal(now);
  const ask = (kind: Ask, reply: string, extra: Partial<Command> = {}): CommandReply => ({
    command: { ...command, ...extra, ask: kind }, reply,
  });
  if (!command.changes.length)
    return ask('which', 'Which goal should I ' + verbs[command.kind] + '?');
  const all = command.changes.map((change) => ({ ...change, patch: shifted(change.task, change.patch, now) }));
  const taken = ({ task, patch }: Change) => !!task.repeats && !!patch.date && patch.date !== task.date && onDay(task, patch.date);
  const free = all.filter((change) => !taken(change));
  const changes = all.length > 1 && free.length ? free : all;
  command = { ...command, changes, ask: undefined, options: undefined };
  const stuck = (reply: string): CommandReply => ({ reply });
  if (changes.some((change) => change.patch.date && change.patch.date < today))
    return ask('date', 'I can’t hop back in time. Which day from today on?', {
      changes: changes.map((change) => ({ ...change, patch: { ...change.patch, date: undefined } })),
    });
  if (changes.length === 1) {
    const [{ task, patch, every }] = changes;
    const name = '“' + short(task.title) + '”';
    const set = (next: Partial<Change>) => ({ changes: [{ task, patch, every, ...next }] });
    if (command.kind === 'move' && !patch.date && !patch.time)
      return ask('date', 'Which day should ' + name + ' move to?');
    if (patch.date && patch.date === task.date && !patch.time)
      return stuck(name + ' is already ' + (patch.date === today ? 'on today’s list' : 'set for ' + dayName(patch.date, now)) + '.');
    if (taken(changes[0]))
      return stuck(name + ' already repeats ' + onDate(patch.date!, now) + '. Say “skip ' + short(task.title) + '” to leave this one out.');
    if (command.kind === 'time' && !patch.time) return ask('time', 'What time for ' + name + '?');
    if (command.kind === 'reminder' && patch.reminder !== 'none') {
      if (!patch.time && !task.time) return ask('time', 'What time should I remind you about ' + name + '?');
      if (patch.time && task.time && !patch.reminder) {
        const gap = minutes(task.time) - minutes(patch.time);
        const lead = reminderKeys.find((key) => leads[key] === gap);
        if (!lead)
          return ask('reminder', name + ' starts at ' + clock(task.time) + '. How early should I remind you?',
            set({ patch: { ...patch, time: undefined } }));
        return advance({ ...command, ...set({ patch: { ...patch, time: undefined, reminder: lead } }) }, now);
      }
      if (!patch.reminder) {
        if (!patch.time) return ask('reminder', 'How early should I remind you?');
        return advance({ ...command, ...set({ patch: { ...patch, reminder: 'at_time' } }) }, now);
      }
    }
    if (command.kind === 'reminder' && patch.reminder === 'none' && !task.reminder)
      return stuck(name + ' doesn’t have a reminder.');
    if (patch.reminder && patch.reminder !== 'none' && !patch.time && !task.time)
      return ask('time', 'What time is ' + name + '? I’ll remind you from there.');
    if (command.kind === 'note' && !patch.note) return ask('note', 'What should the note on ' + name + ' say?');
    if (command.kind === 'steps' && !patch.steps?.length) return ask('steps', 'What are the steps for ' + name + '?');
    if (patch.steps && (task.steps ?? 0) + patch.steps.length > STEP_LIMIT)
      return stuck('A goal can have up to ' + STEP_LIMIT + ' steps. ' + name + ' has ' + (task.steps ?? 0) + '.');
    if (task.repeats && every === undefined && (patch.date || patch.time || patch.remove)) {
      if (task.shared && patch.date && patch.time)
        return stuck(name + ' is shared with a buddy. Open it to change when it repeats.');
      if (task.shared && patch.date) return advance({ ...command, ...set({ every: false }) }, now);
      if (task.shared && patch.time) return advance({ ...command, ...set({ every: true }) }, now);
      return ask('scope', patch.remove
        ? 'Skip just ' + dayName(task.date!, now) + ', or stop repeating it?'
        : name + ' repeats. Change just ' + dayName(task.date!, now) + ', or every time?');
    }
    if (patch.remove && !command.agreed && !(task.repeats && every !== undefined))
      return ask('confirm', 'Delete ' + name + '?' + (task.shared ? ' Your buddy will lose it too.' : ''));
  } else if (!command.agreed) {
    const removed = changes.filter((change) => change.patch.remove).length;
    const dates = new Set(changes.map((change) => change.patch.date));
    const [date] = Array.from(dates);
    return ask('confirm', removed === changes.length ? 'Delete these ' + removed + ' goals?'
      : dates.size === 1 && date ? 'Move these ' + changes.length + ' to ' + dayName(date, now) + '?'
        : 'Make these ' + changes.length + ' changes?');
  }
  return { command: { ...command, done: summary(command, now) }, reply: doneReply(command, now) };
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const leads: Record<Reminder, number> = {
  at_time: 0, '5m': 5, '10m': 10, '15m': 15, '30m': 30, '1h': 60, after_30m: -30,
};

export function startCommand(kind: CommandKind, tasks: BoardTask[], viewed?: string, now = new Date()): CommandReply {
  const day = viewed ?? ymdLocal(now);
  const here = tasks.filter((task) => onDay(task, day)).map((task) => atDay(task, day));
  const rest = tasks.filter((task) => !onDay(task, day));
  return advance({
    kind, text: '', changes: [], patch: kind === 'delete' ? { remove: true } : {},
    options: here.concat(rest).slice(0, 12),
  }, now);
}

export type Detected = CommandReply | { think: true; fallback: CommandReply | null } | null;

export function detectCommand(input: string, context: CommandContext): Detected {
  const { tasks, viewed } = context;
  const now = context.now ?? new Date();
  let text = input.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i += 1) text = text.replace(politeStart, '');
  const needed = needStart.test(text);
  text = text.replace(needStart, '').replace(politeEnd, '').trim();
  if (!text || /\n/.test(input.trim())) return null;
  text = text.replace(/\s+(?:completely|entirely|altogether|לחלוטין|לגמרי)(?=\s|$)/gi, '');
  if (rate(text, tasks).some((match) => match.said === 1 && match.title === 1)) return null;
  const close = (phrase: string) =>
    rate(phrase, tasks).filter((match) => match.title >= 0.5 || match.said >= 0.5).map((match) => match.task);
  const pick = (kind: CommandKind, patch: Patch, options: BoardTask[]): CommandReply => {
    return advance({ kind, text: input, changes: [], patch, options: options.slice(0, OPTION_LIMIT) }, now);
  };
  const others = (first: BoardTask[]) => first.concat(tasks.filter((task) => !first.includes(task)));
  const parsed = parse(text, tasks, now, context.weekend);
  if (!parsed) {
    if (/^(?:remind me to|תזכירי? לי ל)/i.test(text)) {
      const body = text.replace(/^(?:remind me to |תזכירי? לי )/i, '');
      const split = splitWhen(body.replace(leadPhrase, ' ').trim(), now, context.weekend);
      const phrase = split?.target ?? body;
      const same = rate(phrase, tasks).filter((match) => match.said === 1 && match.title === 1);
      const [hit] = same;
      if (same.length === 1 && !hit.task.repeats && words(phrase).length > 1) {
        const lead = readLead(leadPhrase.exec(body)?.[0] ?? '');
        return {
          command: {
            kind: 'reminder', text: input, ask: 'same',
            changes: [{ task: hit.task, patch: { ...split?.when, ...(lead ? { reminder: lead } : {}) } }],
          },
          reply: '“' + short(hit.task.title) + '” is already on your list. Add the reminder there?',
        };
      }
    }
    const bare = text.replace(extras, ' ');
    return hint.test(bare) && close(bare.replace(hintAll, ' ')).length ? { think: true, fallback: null } : null;
  }
  const { kind, patch, target } = parsed;
  if (several.test(text) && tasks.length) return { think: true, fallback: null };
  if (!target) return tasks.length && !needed ? pick(kind, patch, tasks) : null;
  if (pronoun.test(target)) {
    if (context.focus) return advance({ kind, text: input, changes: [{ task: context.focus, patch }] }, now);
    if (context.created)
      return kind === 'note' || kind === 'steps' || kind === 'delete'
        ? advance({ kind, text: input, changes: [{ task: context.created, patch }] }, now)
        : null;
    return tasks.length ? pick(kind, patch, tasks) : null;
  }
  const source = splitSource(target, now, context.weekend);
  if (everything.test(source?.target ?? target)) {
    const day = source?.date ?? viewed ?? ymdLocal(now);
    const list = tasks.filter((task) => onDay(task, day)).map((task) => atDay(task, day));
    if (!list.length) return { reply: 'There’s nothing open ' + onDate(day, now) + '.' };
    if (kind !== 'move' && kind !== 'delete') return pick(kind, patch, list);
    if (!patch.remove && !patch.date) {
      const command: Command = { kind, text: input, changes: list.map((task) => ({ task, patch, every: false })), ask: 'date' };
      return { command, reply: 'Which day should they move to?' };
    }
    return advance({ kind, text: input, changes: list.map((task) => ({ task, patch, every: false })) }, now);
  }
  const phrases = [parsed.alternate, target].filter((phrase): phrase is string => !!phrase);
  for (const phrase of parsed.alternate === target ? [target] : phrases) {
    const { exact } = findTasks(phrase, tasks, viewed);
    if (phrase === parsed.alternate && phrase !== target) {
      const whole = exact.filter((task) => words(task.title).length >= words(phrase).length);
      if (whole.length !== 1) continue;
      return kind === 'delete' ? null : pick(kind === 'time' ? 'time' : kind, {}, whole);
    }
    if (exact.length) return choose(exact);
  }
  if (source) {
    const day = source.date;
    const { exact } = findTasks(source.target, tasks.filter((task) => onDay(task, day)));
    if (exact.length) return choose(exact.map((task) => atDay(task, day)));
  }
  function choose(found: BoardTask[]): CommandReply {
    const landing = patch.date;
    const useful = found.length > 1 && landing
      ? found.filter((task) => task.repeats || task.date !== landing) : found;
    const list = useful.length ? useful : found;
    return list.length === 1
      ? advance({ kind, text: input, changes: [{ task: list[0], patch }] }, now)
      : pick(kind, patch, list);
  }
  if (!tasks.length || needed) return null;
  const near = close(target);
  if (!parsed.strong) return near.length ? { think: true, fallback: null } : null;
  return { think: true, fallback: pick(kind, patch, others(near)) };
}

function splitSource(target: string, now: Date, weekend?: number[]) {
  const value = target
    .replace(/['’]s\b/g, '')
    .replace(/(?:^|\s)(?:from|מ)(?=\s)/gi, ' ')
    .replace(/(^|\s)מ(?=היום|מחר|יום)/g, '$1')
    .replace(/(^|\s)של (?=היום|מחר|יום)/g, '$1');
  const when = parseWhen(value, { now, weekend });
  if (!when.date || when.time || when.days.length || when.every) return null;
  return { target: when.rest, date: when.date };
}

const agree =
  /^(?:y|yes|yep|yeah|yup|sure|ok|okay|do it|go ahead|please|delete(?: it| them)?|move (?:it|them)|confirm|all of them|right|correct|כן|בטח|יאללה|אוקיי|בסדר|תמחק|תמחקי|קדימה|נכון|מאשר|מאשרת)[.!]*$/i;
const refuse =
  /^(?:n|no|nope|nah|cancel|stop|never ?mind|(?:cancel|forget|scratch|leave) (?:it|that)|keep it|keep them|don['’]?t|none|none of (?:them|these)|לא|לא משנה|עזוב|עזבי|תשאיר|ביטול|אף אח(?:ד|ת))[.!]*$/i;
const ordinals = /^(?:the )?(first|second|third|fourth|fifth|last|1st|2nd|3rd|1|2|3|4|5|ה?ראשונה?|ה?שנייה|ה?שניה|ה?שלישית?|ה?רביעית?|ה?אחרונה?)(?: one)?$/i;
const rank = (word: string) => {
  const value = word.toLowerCase().replace(/^ה/, '');
  if (/last|אחרונ/.test(value)) return -1;
  if (/^(?:first|1|ראשו)/.test(value)) return 0;
  if (/^(?:second|2|שני)/.test(value)) return 1;
  if (/^(?:third|3|שליש)/.test(value)) return 2;
  if (/^(?:fourth|4|רביע)/.test(value)) return 3;
  return 4;
};

export const soundsLikeCommand = (text: string) =>
  hint.test(text) || /\bremind me (?:about|of)\b|\breminder\b|תזכירי? לי על|(?:^|\s)(?:תשנה|תשני|תוסיף|תוסיפי|תקבע|תקבעי)(?=\s)/i.test(text);

export function reask(command: Command, text: string, reply: string): CommandReply | null {
  return command.retried
    ? null
    : { command: { ...command, text, retried: true }, reply: 'I didn’t catch that. ' + reply };
}

export function chooseTask(command: Command, task: BoardTask, now = new Date()) {
  return advance({ ...command, changes: [{ task, patch: command.patch ?? {} }] }, now);
}

export function fillCommand(command: Command, patch: Patch, now = new Date()) {
  return advance({
    ...command,
    changes: command.changes.map((change) => ({ ...change, patch: { ...change.patch, ...patch } })),
  }, now);
}

export function setScope(command: Command, every: boolean, now = new Date()) {
  return advance({ ...command, changes: command.changes.map((change) => ({ ...change, every })) }, now);
}

export function answerCommand(command: Command, input: string, context: CommandContext): CommandReply | null {
  const now = context.now ?? new Date();
  const text = input.replace(/\s+/g, ' ').trim();
  const value = text.replace(politeEnd, '');
  if (refuse.test(value)) return { reply: 'Okay, leaving it as it is.' };
  switch (command.ask) {
    case 'which': {
      const options = command.options ?? [];
      const nth = ordinals.exec(value);
      if (nth) {
        const task = options.at(rank(nth[1]));
        return task ? chooseTask(command, task, now) : null;
      }
      const { exact } = findTasks(value, options);
      const wide = exact.length ? exact : findTasks(value, context.tasks).exact;
      if (wide.length === 1) return chooseTask(command, wide[0], now);
      if (wide.length) return advance({ ...command, options: wide.slice(0, OPTION_LIMIT) }, now);
      const when = readWhen(value.replace(/^(?:the )?(?:one )?(?:(?:on|from|for) )?/i, '').replace(/['’]s(?: one)?$/, ''), now, context.weekend);
      const dated = when?.date ? options.filter((task) => onDay(task, when.date!)) : [];
      if (dated.length === 1) return chooseTask(command, atDay(dated[0], when!.date!), now);
      return null;
    }
    case 'date':
    case 'time': {
      const when = readWhen(value, now, context.weekend);
      if (!when) return null;
      if (command.ask === 'time' && !when.time && !when.shift) return null;
      return fillCommand(command, when, now);
    }
    case 'reminder': {
      const lead = readLead(value.replace(/\s+(?:before(?:hand)?|early|לפני)$/i, ''));
      return lead ? fillCommand(command, { reminder: lead }, now) : null;
    }
    case 'note':
      return fillCommand(command, { note: input.trim() }, now);
    case 'steps':
      return fillCommand(command, { steps: stepSplit(input) }, now);
    case 'scope':
      if (/\b(?:every|all|always|each|stop|whole)\b|כל|תמיד|כולם|כולן|להפסיק/i.test(value)) return setScope(command, true, now);
      if (/\b(?:just|only|this|one|once|today|tomorrow|skip)\b|רק|הפעם|היום|מחר/i.test(value)) return setScope(command, false, now);
      return null;
    case 'same':
      return agree.test(value) ? advance({ ...command, ask: undefined }, now) : null;
    case 'confirm':
      return agree.test(value) ? advance({ ...command, agreed: true }, now) : null;
    default:
      return null;
  }
}

export function adoptAnswer(answer: CommandAnswer, input: string, now = new Date()): CommandReply | null {
  if (answer.kind === 'new') return null;
  const changes: Change[] = [];
  let open: { options: BoardTask[]; patch: Patch } | undefined;
  for (const item of answer.changes) {
    const patch: Patch = {
      ...(item.date ? { date: item.date } : {}),
      ...(item.time ? { time: item.time } : {}),
      ...(item.reminder !== 'keep' ? { reminder: item.reminder } : {}),
      ...(item.note ? { note: item.note } : {}),
      ...(item.steps.length ? { steps: item.steps } : {}),
      ...(item.remove ? { remove: true } : {}),
    };
    if (item.task)
      changes.push({ task: item.task, patch, ...(item.task.repeats && item.every ? { every: true } : {}) });
    else open ??= { options: item.options, patch };
  }
  const rest = answer.rest.trim() || undefined;
  if (changes.length)
    return advance({
      kind: answer.topic, text: input, rest,
      changes: changes.length > 1
        ? changes.map((change) => ({ ...change, every: change.every ?? (change.task.repeats ? false : undefined) }))
        : changes,
    }, now);
  if (!open?.options.length) return { reply: 'I couldn’t find that goal. Try its name?' };
  return advance({ kind: answer.topic, text: input, rest, changes: [], patch: open.patch, options: open.options }, now);
}

export function commandExample(tasks: BoardTask[]) {
  const today = ymdLocal(new Date());
  const task = tasks.find((item) => item.date === today && item.title.length <= 22) ??
    tasks.find((item) => item.title.length <= 22);
  return task && 'Move ' + task.title + ' to tomorrow';
}

export const metaOf = (task: BoardTask, now = new Date()) => ({
  day: task.date ? capital(dayName(task.date, now)) : 'Saved for later',
  time: task.time && clock(task.time),
});
