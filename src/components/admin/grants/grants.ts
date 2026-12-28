import type { RoomLook } from '@/lib/room/catalog';
import { FURNITURE_SPOTS, FURNITURE_SPOT_LABEL, type FurnitureItem } from '@/lib/room/furniture';
import type { Rarity, WardrobeSlot } from '@/lib/skins/catalog';

export type GrantKind = 'flies' | 'premium' | 'item' | 'background' | 'furniture';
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
  furniture?: Record<string, number>;
  roomLook?: RoomLook | null;
};

export type Cosmetic = {
  kind: 'item';
  id: string;
  name: string;
  slot: WardrobeSlot;
  rarity: Rarity;
  riveIndex: number;
};

export type Piece = FurnitureItem & { kind: 'furniture' };
export type GiftItem = Cosmetic | Piece;
export type GiftLine = { item: GiftItem; amount: number };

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

export type Shelf = { key: string; label: string };

export const SHELVES: Record<GiftItem['kind'], Shelf[]> = {
  item: [
    { key: 'container', label: 'Packs' },
    { key: 'skin', label: 'Skins' },
    { key: 'hat', label: 'Hats' },
    { key: 'body', label: 'Outfits' },
    { key: 'hand_item', label: 'Hand items' },
  ],
  furniture: FURNITURE_SPOTS.map((spot) => ({ key: spot, label: FURNITURE_SPOT_LABEL[spot] })),
};

export const shelfOf = (item: GiftItem): string => (item.kind === 'furniture' ? item.spot : item.slot);

export const ownedCount = (player: Player | null, item: GiftItem) =>
  (item.kind === 'furniture' ? player?.furniture : player?.inventory)?.[item.id] ?? 0;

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
