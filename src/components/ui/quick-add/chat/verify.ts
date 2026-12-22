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

export function unsupportedBy(text: string, goals: Goal[]) {
  const out: string[] = [];
  const clocks: string[] = [];
  text.replace(/(?:[01]?\d|2[0-3]):[0-5]\d(?!\d)/g, (clock, at: number) => {
    const before = text.slice(0, at);
    if (!/\d$|\d\s*[-–]\s*$|(?:^|\s)(?:עד(?: ה?שעה)?|to|until|till)\s+$/i.test(before)) clocks.push(clock);
    return clock;
  });
  const times = goals.filter((goal) => goal.time).map((goal) => half(goal.time));
  if (clocks.some((clock) => times.indexOf(half(clock)) < 0)) out.push('clock');
  if (goals.some((goal) => goal.time) && !clockWords.test(text)) out.push('time');
  if (goals.some((goal) => goal.reminder) && !reminderWords.test(text)) out.push('reminder');
  if (goals.some((goal) => goal.days.length || goal.every) && !repeatWords.test(text)) out.push('repeat');
  return out;
}
