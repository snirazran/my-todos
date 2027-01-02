import type { GiftItem } from '@/components/admin/grants/grants';
import {
  eventsOverlap,
  eventStatus,
  PUZZLE_LIMITS,
  type PuzzleEvent,
  type PuzzlePrize,
  type PuzzlePrizeView,
} from '@/lib/quests/puzzleEvent';
import { getZonedToday } from '@/lib/utils';
import { daysBetweenYMD, shiftYMD } from '@/lib/weekStart';

export type PuzzlePayload = {
  events: PuzzleEvent[];
  players: Record<string, { playing: number; finished: number }>;
};

export const PUZZLE_API = '/api/admin/quests/puzzle';

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'That did not work. Try again');
  return data as T;
}

export const sendEvent = (event: PuzzleEvent) =>
  request<PuzzlePayload & { savedId: string }>(PUZZLE_API, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
  });

export const localToday = () => getZonedToday(Intl.DateTimeFormat().resolvedOptions().timeZone);

export const prizeKey = (prize: Pick<PuzzlePrize, 'kind' | 'id'>) =>
  prize.kind === 'flies' ? prize.kind : `${prize.kind}:${prize.id}`;

export function dayLabel(day: string, today: string) {
  if (day === today) return 'today';
  if (day === shiftYMD(today, 1)) return 'tomorrow';
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', timeZone: 'UTC',
    ...(day.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
  });
}

export const dayCount = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

export const eventLength = ({ startsOn, endsOn }: Pick<PuzzleEvent, 'startsOn' | 'endsOn'>) =>
  endsOn ? daysBetweenYMD(startsOn, endsOn) + 1 : Infinity;

export function prizeView(prize: PuzzlePrize, items: Record<string, GiftItem>): PuzzlePrizeView | null {
  if (prize.kind === 'flies') return { kind: prize.kind, amount: prize.amount };
  const item = items[prizeKey(prize)];
  return item ? { ...item, amount: prize.amount } : null;
}

export function freshEvent(events: PuzzleEvent[], today: string, from?: PuzzleEvent): PuzzleEvent {
  const busyUntil = events.reduce((last, event) => {
    if (!event.enabled || eventStatus(event, today) === 'ended') return last;
    const end = event.endsOn ?? shiftYMD(event.startsOn > today ? event.startsOn : today, event.days - 1);
    return end > last ? end : last;
  }, shiftYMD(today, -1));
  const startsOn = shiftYMD(busyUntil, 1);
  const days = from?.days ?? 14;
  return {
    title: '', prizes: [], exclusive: true, picture: null,
    ...from,
    id: '', enabled: true, days, startsOn,
    endsOn: shiftYMD(startsOn, Math.max(days, 14) - 1),
  };
}

export function findProblem(event: PuzzleEvent, today: string): string | null {
  if (!event.title.trim()) return 'Give the event a name';
  if (!event.prizes.length) return 'Pick at least one prize';
  if (!event.startsOn) return 'Pick a start date';
  if (event.endsOn !== null && eventLength(event) < PUZZLE_LIMITS.minDays) {
    return `The event has to run for at least ${PUZZLE_LIMITS.minDays} days`;
  }
  if (!event.id && eventStatus(event, today) === 'ended') return 'The end date has already passed';
  return null;
}

export function findClash(event: PuzzleEvent, events: PuzzleEvent[], today: string) {
  if (!event.enabled || eventStatus(event, today) === 'ended') return null;
  return events.find((other) =>
    other.id !== event.id && other.enabled && eventStatus(other, today) !== 'ended' && eventsOverlap(event, other)) ?? null;
}

export function makeRoom(clash: PuzzleEvent, event: PuzzleEvent): PuzzleEvent {
  const endsOn = shiftYMD(event.startsOn, -1);
  return eventLength({ startsOn: clash.startsOn, endsOn }) >= PUZZLE_LIMITS.minDays
    ? { ...clash, endsOn }
    : { ...clash, enabled: false };
}
