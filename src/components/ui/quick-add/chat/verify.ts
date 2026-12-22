import type { Goal } from './conversation';

const clockWords =
  /\d|noon|midday|midnight|o['’]?clock|half|quarter|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b|חצות|שעה|שעתיים|דקות|רבע|וחצי|(?:^|\s)ו?ב?[-־]?(?:אחת|שתיים|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע|עשר)(?=$|[\s,.!?])/i;
const reminderWords =
  /remind|notif|alert|heads[- ]up|ping|alarm|wake|forget|תזכיר|יזכיר|תזכורת|התראה|לשכוח|תשכח|תעיר|שעון מעורר/i;
const repeatWords =
  /\b(?:every|each|daily|weekly|monthly|yearly|annually|nightly|weekdays|weekends|always|times|twice|once|routine|class|course)\b|days\b|\b(?:mon|tue|wed|thu|fri|sat|sun)\w*\b.*\b(?:mon|tue|wed|thu|fri|sat|sun)|(?:^|\s)[בו]?(?:כל|ימי|מדי|תמיד|קבוע)(?=\s|$)|בימי|פעם|פעמיים|פעמים|שבועי|יומי|חודשי|קורס|חוג|שיעור/i;

const half = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);
  return (hour % 12) * 60 + minute;
};

const spoken = ['אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה', 'תשע', 'עשר'];
const dayNames: [RegExp, number][] = [
  [/\bsun(?:day)?s?\b|(?:יום |ב)ראשון(?=\s|$|[,.])/i, 0], [/\bmon(?:day)?s?\b|(?:יום |ב)שני(?=\s|$|[,.])/i, 1],
  [/\btues?(?:day)?s?\b|(?:יום |ב)שלישי(?=\s|$|[,.])/i, 2], [/\bwed(?:nesday)?s?\b|(?:יום |ב)רביעי(?=\s|$|[,.])/i, 3],
  [/\bthu(?:rs?)?(?:day)?s?\b|(?:יום |ב)חמישי(?=\s|$|[,.])/i, 4], [/\bfri(?:day)?s?\b|(?:יום |ב)שישי(?=\s|$|[,.])/i, 5],
  [/\bsat(?:urday)?s?\b|(?:יום |ב)שבת(?=\s|$|[,.])/i, 6],
];

export function droppedFrom(text: string, goals: Goal[], today = '') {
  const titles = goals.map((goal) => goal.title).join(' ');
  if (goals.some((goal) => goal.time && /\S (?:ראשון|שני|שלישי|רביעי|חמישי|שישי)$/.test(goal.title))) return true;
  if (/(?:כל|every)\s+\d+\s+(?:שעות|hours)/i.test(text) && !/\d/.test(titles)) return true;
  const saysToday = /today|tonight|this (?:morning|afternoon|evening)|היום|הערב|הלילה|הבוקר/i.test(text);
  const kept = goals.map((goal) => goal.title + ' ' + (goal.notes ?? '')).join(' ');
  const numbers = new Set((kept.match(/\d+/g) ?? []).map(Number));
  const add = (value: string) => (value.match(/\d+/g) ?? []).forEach((part) => numbers.add(Number(part)));
  goals.forEach((goal) => {
    add(goal.date.slice(5));
    add(goal.date.slice(0, 4));
    if (goal.time) {
      const [hour, minute] = goal.time.split(':').map(Number);
      [hour, hour % 12 || 12, minute, hour * 100 + minute, (hour % 12 || 12) * 100 + minute].forEach((n) => numbers.add(n));
    }
    if (typeof goal.reminder === 'string') add(goal.reminder);
    if (goal.reminder === '1h') numbers.add(60);
    if (goal.every) numbers.add(goal.every.interval);
  });
  const source = text
    .replace(/(\d)\s*(?:-|–|to|until|till|עד|ל[-־]?)\s*\d{1,2}(?::\d\d)?/gi, '$1')
    .replace(/(?:^|\s)(?:בעוד|עוד|in)\s+\d+\s+\S+/gi, ' ')
    .replace(/(^|\n)\s*\d{1,2}[.)]\s+/g, '$1');
  if ((source.match(/\d+/g) ?? []).some((part) => !numbers.has(Number(part)))) return true;
  const hours = source.match(/(?:^|\s)ו?ב(?:אחת|שתיים|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע|עשר)(?=$|[,.]|\s(?!דקות|שעות|ימים|עשרה))/g) ?? [];
  if (hours.some((word) => !numbers.has(spoken.indexOf(word.trim().replace(/^ו?ב/, '')) + 1) && kept.indexOf(word.trim()) < 0)) return true;
  return dayNames.some(([name, day]) => name.test(text) && !name.test(kept) && !goals.some((goal) =>
    goal.days.indexOf(day) >= 0 || !!goal.every || ((goal.date !== today || saysToday) && new Date(goal.date + 'T12:00').getDay() === day)));
}

export function unsupportedBy(text: string, goals: Goal[], today = '') {
  const out: string[] = [];
  const clocks: string[] = [];
  text.replace(/(?:[01]?\d|2[0-3]):[0-5]\d(?!\d)/g, (clock, at: number) => {
    const before = text.slice(0, at);
    if (!/\d$|\d\s*[-–]\s*$|(?:^|\s)(?:עד(?: ה?שעה)?|to|until|till)\s+$/i.test(before)) clocks.push(clock);
    return clock;
  });
  const times = goals.filter((goal) => goal.time).map((goal) => half(goal.time));
  if (clocks.some((clock) => times.indexOf(half(clock)) < 0)) out.push('clock');
  if (droppedFrom(text, goals, today)) out.push('dropped');
  if (goals.some((goal) => goal.time) && !clockWords.test(text)) out.push('time');
  if (goals.some((goal) => goal.reminder) && !reminderWords.test(text)) out.push('reminder');
  if (goals.some((goal) => goal.days.length || goal.every) && !repeatWords.test(text)) out.push('repeat');
  return out;
}
