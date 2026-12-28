import { addDays, parseYmd, type Task } from '@/components/board/helpers';
import { withPendingMoves } from '@/lib/pendingMoves';

export const HALF_WEEK = 3;
export const RANGE_PREFIX = '/api/tasks?view=dateRange&';

export type RangeResponse = { byDate?: Record<string, Task[]>; payableDays?: number };

export const fetchRange = async (url: string): Promise<RangeResponse> => {
  const requestedAt = performance.now();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`status ${res.status}`);
  const data = (await res.json()) as RangeResponse;
  if (!data.byDate) return data;
  return {
    ...data,
    byDate: Object.fromEntries(
      Object.entries(data.byDate).map(([date, list]) => [
        date,
        withPendingMoves(date, list, requestedAt),
      ]),
    ),
  };
};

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
