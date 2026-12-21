import type { ShieldView } from './types';

export function lilyPadDate(dayKey: string) {
  return new Date(dayKey + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', timeZone: 'UTC',
  }).replace(' ', '\u00a0');
}

export function lilyPadPrompt(
  shields: ShieldView | null,
  streak: number,
  usedLastPad: boolean,
) {
  if (!shields?.isActive || shields.count > 0 || shields.cap < 1) return null;
  if (usedLastPad) return 'refill';
  if (shields.cooldowns.login || streak < shields.offerMinStreak) return null;
  return streak > 0 && (streak % 7 === 0 || streak % 30 === 0) ? 'milestone' : null;
}

export function lilyPadQuote(shields: ShieldView, balance: number, selected: 1 | 2) {
  const room = Math.max(0, shields.cap - shields.count);
  const pair = room >= 2 && shields.twoPackPriceFlies > 0;
  const quantity = selected === 2 && pair ? 2 : 1;
  const price = quantity === 2 ? shields.twoPackPriceFlies : shields.priceFlies;
  return {
    room, pair, quantity, price,
    shortfall: Math.max(0, price - balance),
    saving: Math.max(0, 2 * shields.priceFlies - shields.twoPackPriceFlies),
  } as const;
}
