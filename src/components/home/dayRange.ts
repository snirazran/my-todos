import { addDays, parseYmd, type Task } from '@/components/board/helpers';

export const HALF_WEEK = 3;
export const RANGE_PREFIX = '/api/tasks?view=dateRange&';

export type RangeResponse = { byDate?: Record<string, Task[]>; payableDays?: number };

export const fetchRange = (url: string) =>
  fetch(url).then((res) => {
    if (!res.ok) throw new Error(`status ${res.status}`);
    return res.json() as Promise<RangeResponse>;
  });

export function daysBetween(from: string, to: string) {
  return Math.round((parseYmd(to).getTime() - parseYmd(from).getTime()) / 864e5);
}

export function blockOf(today: string, date: string) {
  return Math.floor((daysBetween(today, date) + HALF_WEEK) / 7);
}

export function blockKey(today: string, block: number) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const from = addDays(today, block * 7 - HALF_WEEK);
  const to = addDays(today, block * 7 + HALF_WEEK);
  return `${RANGE_PREFIX}from=${from}&to=${to}&timezone=${encodeURIComponent(tz)}`;
}
