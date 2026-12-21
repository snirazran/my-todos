import { containsProfanity } from '@/lib/profanity';

export const FLY_GAME_DURATION_MS = 30_000;
export const FLY_GAME_MAX_REWARD = 15;
export const FLY_GAME_STORAGE_KEY = 'frogress.fly-game.v1';

export type FlyGameKind = 'normal' | 'gold' | 'trap';

export type FlyGameStats = {
  score: number;
  catches: number;
  misses: number;
  goldHits: number;
  combo: number;
  trapHits: number;
  maxCombo: number;
  durationMs: number;
};

export type FlyGameEvent = { t: number; id: number | null; sweep?: boolean };

export function seededFlyGameRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = value;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function sanitizeFlyGameName(value: unknown) {
  if (typeof value !== 'string') return 'Tiny Frog';
  const clean = value.replace(/[<>\n\r\t]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22);
  if (!clean || containsProfanity(clean)) return 'Tiny Frog';
  return clean;
}

export function flyGameReward(score: number) {
  return Math.min(FLY_GAME_MAX_REWARD, Math.ceil(Math.max(0, Math.floor(score)) / 10));
}
