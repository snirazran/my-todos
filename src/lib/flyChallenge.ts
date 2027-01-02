import type { FrogIndices } from './friends/indices';
import type { FlyPrize } from './flyPrize';
import type { HopStats } from './thornHop';

export const DAY_MS = 86_400_000;
export const SAVE_WINDOW_MS = 5 * 60_000;

export function flyDay(now = Date.now()) {
  const start = Math.floor(now / DAY_MS) * DAY_MS;
  return {
    day: new Date(start).toISOString().slice(0, 10),
    yesterday: new Date(start - DAY_MS).toISOString().slice(0, 10),
    resetsAt: start + DAY_MS,
    serverNow: now,
  };
}

export function flyStreak(days: string[], current: string) {
  const played = new Set(days);
  let cursor = Date.parse(current);
  if (!played.has(current)) cursor -= DAY_MS;
  let streak = 0;
  while (played.has(new Date(cursor).toISOString().slice(0, 10))) {
    streak++;
    cursor -= DAY_MS;
  }
  return streak;
}

export type FlyPlayer = {
  userId?: string;
  friend?: boolean;
  name: string;
  score: number | null;
  rank: number | null;
  me: boolean;
  indices?: FrogIndices;
  passedYou?: boolean;
};
export type FlyRung = { score: number; count: number; name: string; indices?: FrogIndices };

export type FlyBoard = ReturnType<typeof flyDay> & {
  boardDay: string;
  total: number;
  rank: number | null;
  leaders: FlyPlayer[];
  near: FlyPlayer[];
  ladder: FlyRung[];
  friends: FlyPlayer[] | null;
  eligible: boolean;
  attempted: boolean;
  result: HopStats | null;
  best: number;
  streak: number;
  playerName: string;
  reminder: boolean;
  rewardClaimed: boolean;
};
export type FlyStatus = { day: string; resetsAt: number; serverNow: number; attempted: boolean; score?: number; prize?: FlyPrize | null };
