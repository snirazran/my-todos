import { hopKeyDate } from './hopKey';

export const LEAP_PLACE_DAILY_CAP = 10;
export const LEAP_PLACE_MIN_FROGS = 10;
export const LEAP_PLACE_LAST = 10;
export const LEAP_PLACE_TOP_FLIES = [15, 10, 7];
export const LEAP_PLACE_FLIES = 5;

export function rankedHops(hopKeys: readonly string[]) {
  const byDay = new Map<string, number>();
  hopKeys.forEach((key) => {
    const day = hopKeyDate(key);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  });
  return Array.from(byDay.values()).reduce((sum, count) => sum + Math.min(LEAP_PLACE_DAILY_CAP, count), 0);
}

export function placeFlies(rank: number, frogs: number) {
  if (frogs < LEAP_PLACE_MIN_FROGS || rank < 1 || rank > LEAP_PLACE_LAST) return 0;
  return LEAP_PLACE_TOP_FLIES[rank - 1] ?? LEAP_PLACE_FLIES;
}
