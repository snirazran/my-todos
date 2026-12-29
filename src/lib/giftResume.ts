import type { ItemDef } from '@/lib/skins/catalog';

const KEY = 'gifts:opening';
const FRESH_MS = 60_000;

export type RememberedGift = { item: ItemDef; quantity?: number; isPremium: boolean };

export function rememberGifts(gifts: RememberedGift[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), gifts }));
  } catch {}
}

export function forgetGifts() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

export function takeRememberedGifts(): RememberedGift[] {
  try {
    const { at, gifts } = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
    forgetGifts();
    return Array.isArray(gifts) && Date.now() - at < FRESH_MS ? gifts : [];
  } catch {
    return [];
  }
}
