import type { Rarity, WardrobeSlot } from '@/lib/skins/catalog';

export type GrantKind = 'flies' | 'premium' | 'item' | 'background';
export type GiftKind = Exclude<GrantKind, 'background'>;

export type Player = {
  id: string;
  name: string;
  email: string | null;
  friendCode: string | null;
  isGuest: boolean;
  premiumUntil: string | null;
  isPremium: boolean;
  flies: number;
  equipped?: Record<string, string | null>;
  inventory?: Record<string, number>;
};

export type Cosmetic = {
  id: string;
  name: string;
  slot: WardrobeSlot;
  rarity: Rarity;
  riveIndex: number;
};

export type GiftLine = { item: Cosmetic; amount: number };

export type GrantRow = {
  _id: string;
  adminEmail: string;
  userId: string;
  userName?: string;
  kind: GrantKind;
  amount: number;
  itemId?: string;
  itemName?: string;
  reason: string;
  status: 'applied' | 'failed' | 'reverted';
  error?: string;
  revertedByEmail?: string;
  revertResult?: { shortfall?: number };
  createdAt: string;
};

export const MAX_ITEM_AMOUNT = 99;
export const AMOUNT_LIMITS = { flies: 1_000_000, premium: 3650 } as const;
export const REASON_MIN = 3;
export const REASON_MAX = 200;

export const SLOTS: { slot: WardrobeSlot; label: string }[] = [
  { slot: 'container', label: 'Packs' },
  { slot: 'skin', label: 'Skins' },
  { slot: 'hat', label: 'Hats' },
  { slot: 'body', label: 'Outfits' },
  { slot: 'hand_item', label: 'Hand items' },
];

export const plusDays = (days: number) => `${days.toLocaleString()} Plus ${days === 1 ? 'day' : 'days'}`;
export const flyCount = (flies: number) => `${flies.toLocaleString()} ${flies === 1 ? 'fly' : 'flies'}`;

export async function fetchPlayer(id: string, signal?: AbortSignal): Promise<Player | null> {
  const res = await fetch(`/api/admin/grants/users?id=${encodeURIComponent(id)}`, {
    credentials: 'include',
    cache: 'no-store',
    signal,
  });
  if (!res.ok) return null;
  return (await res.json()).user ?? null;
}
