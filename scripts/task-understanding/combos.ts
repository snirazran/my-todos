import type { Case, Want } from './cases';

type Part = [string, string, string?];
const thu = '2026-12-17';
const today = '2026-12-16';

const hebrew = {
  titles: ['לקנות חלב', 'להתקשר לסבתא', 'אימון', 'פגישה עם המנהל', 'לשלוח את הדוח השנתי', 'לקחת את הילדים מהגן'],
  dates: [['', today], ['היום', today], ['מחר', thu], ['מחרתיים', '2026-12-18'], ['ביום ראשון', '2026-12-20'], ['ב-3 לינואר', '2027-01-03'], ['בעוד שבוע', '2026-12-23']] as Part[],
  times: [['', ''], ['ב-17:00', '17:00'], ['ב-8 בבוקר', '08:00'], ['בשבע בערב', '19:00'], ['בשעה 14:30', '14:30']] as Part[],
  alerts: [['', ''], [', תזכיר לי חצי שעה לפני', '30m'], [' ותזכירי לי רבע שעה לפני', '15m'], [' עם תזכורת', 'at_time']] as Part[],
  guests: [['', ''], [', תזמין את דנה', 'u1'], [' ותזמיני את עומר', 'u3']] as Part[],
  asks: ['', 'אני צריך ', 'תוסיף '],
  joins: [' ו', ', '],
};
const english = {
  titles: ['buy milk', 'call grandma', 'gym', 'meeting with the boss', 'send the yearly report'],
  dates: [['', today], ['today', today], ['tomorrow', thu], ['on sunday', '2026-12-20'], ['on jan 3', '2027-01-03'], ['in a week', '2026-12-23']] as Part[],
  times: [['', ''], ['at 5pm', '17:00'], ['at 8am', '08:00'], ['at 14:30', '14:30']] as Part[],
  alerts: [['', ''], [', remind me 30 minutes before', '30m'], [' and remind me 10 min before', '10m'], [' with a reminder', 'at_time']] as Part[],
  guests: [['', ''], [', invite Dana', 'u1'], [' and invite Omer', 'u3']] as Part[],
  asks: ['', 'I need to ', 'add '],
  joins: [' and ', ', '],
};

export function combos(): Case[] {
  const out: Case[] = [];
  for (const set of [hebrew, english]) {
    const make = (title: string, date: Part, time: Part, extra: Partial<Want> = {}): Want => ({
      title, date: date[1], time: time[1], ...extra,
    });
    for (const title of set.titles)
      for (const date of set.dates)
        for (const time of set.times)
          for (const alert of set.alerts)
            for (const guest of set.guests)
              for (const front of [false, true]) {
                if (!date[0] && !time[0] && (alert[0] || front)) continue;
                if (alert[0] && !time[0]) continue;
                if (guest[0] && /מנהל|boss/.test(title)) continue;
                const when = [date[0], time[0]].filter(Boolean).join(' ');
                const body = (front ? [when, title] : [title, when]).filter(Boolean).join(' ');
                const ask = set.asks[out.length % set.asks.length];
                const text = (ask && (/^ל/.test(body) || /^(?:buy|call|send)/.test(body)) ? ask : '') + body + alert[0] + guest[0];
                out.push({ group: 'combo', text, want: [make(title, date, time, {
                  ...(alert[1] ? { reminder: alert[1] } : {}), ...(guest[1] ? { invite: guest[1] } : {}),
                })] });
              }
    for (const a of set.titles)
      for (const b of set.titles)
        for (const first of set.dates.slice(1))
          for (const second of set.dates.slice(1))
            for (const join of set.joins) {
              if (a === b) continue;
              const front = out.length % 2 === 0;
              const item = (title: string, date: Part) => (front ? [date[0], title] : [title, date[0]]).join(' ');
              out.push({ group: 'pair', text: item(a, first) + join + item(b, second),
                want: [make(a, first, ['', '']), make(b, second, ['', ''])] });
            }
  }
  return out;
}
