import type { ItemDef, Rarity, WardrobeSlot } from '@/lib/skins/catalog';
import { rarityRank } from '@/lib/skins/catalog';
import type { RoomLook } from '@/lib/room/catalog';
import type { ShownBadge } from './badge';

export type FrogIndices = {
  skin: number;
  hat: number;
  body: number;
  hand_item: number;
};

export function equippedToIndices(
  equipped: Partial<Record<string, string | null>> | undefined,
  byId: Record<string, ItemDef>,
): FrogIndices {
  const getIndex = (itemId?: string | null) => {
    if (!itemId) return 0;
    return byId[itemId]?.riveIndex ?? 0;
  };
  return {
    skin: getIndex(equipped?.skin),
    hat: getIndex(equipped?.hat),
    body: getIndex(equipped?.body),
    hand_item: getIndex(equipped?.hand_item),
  };
}

export type FriendSummary = {
  userId: string;
  name: string;
  frogName: string;
  indices: FrogIndices;
  fliesToday: number;
  /** Tasks this friend has completed today — what generates your pond flies. */
  tasksToday?: number;
  /** Flies this friend's work has generated for you today. */
  givesYou?: number;
  /** The friend's equipped background id (resolved to images on the client). */
  backgroundId?: string | null;
  /** Small preview of the friend's own pond, already resolved by the API. */
  backgroundPreview?: string | null;
  pinnedKeepsakeId?: string | null;
  stickerPin?: import('./gifts').StickerPin;
  roomLook?: RoomLook | null;
  /** Lifetime flies this friend has contributed to you (claimed). */
  sharedTotal?: number;
  /** Current alive login-streak count (0 when broken/none). */
  streak?: number;
  /** Whether that streak was extended today rather than yesterday. */
  streakToday?: boolean;
  /** Whether this user has an active premium subscription. */
  premium?: boolean;
  /** Whether this friend is in a running focus session right now. */
  focusing?: boolean;
  focusEndsAt?: string | null;
  badge?: ShownBadge | null;
  /** Catalog details of this friend's equipped wardrobe items. */
  equippedItems?: FriendEquippedItem[];
  /** Highest rarity among this friend's equipped items and background. */
  flexRarity?: Rarity | null;
  /** Rarity of this friend's equipped background. */
  backgroundRarity?: Rarity | null;
};

export type FriendEquippedItem = {
  id: string;
  name: string;
  slot: WardrobeSlot;
  rarity: Rarity;
  riveIndex: number;
  priceFlies: number;
  icon: string;
};

export function equippedToItems(
  equipped: Partial<Record<string, string | null>> | undefined,
  byId: Record<string, ItemDef>,
): FriendEquippedItem[] {
  const items: FriendEquippedItem[] = [];
  for (const slot of ['skin', 'hat', 'body', 'hand_item'] as const) {
    const id = equipped?.[slot];
    const def = id ? byId[id] : null;
    if (!def) continue;
    items.push({
      id: def.id,
      name: def.name,
      slot: def.slot,
      rarity: def.rarity,
      riveIndex: def.riveIndex,
      priceFlies: def.priceFlies ?? 0,
      icon: def.icon,
    });
  }
  return items;
}

export function highestRarity(
  items: FriendEquippedItem[],
  backgroundRarity?: Rarity | null,
): Rarity | null {
  let top: Rarity | null = null;
  for (const item of items) {
    if (!top || rarityRank[item.rarity] > rarityRank[top]) top = item.rarity;
  }
  if (
    backgroundRarity &&
    (!top || rarityRank[backgroundRarity] > rarityRank[top])
  ) {
    top = backgroundRarity;
  }
  return top;
}

/**
 * @deprecated The pond is generated from a friend's TASK count now, not their
 * flies. Use `pondFliesFrom` from `@/lib/friends/pond`; this stays only as the
 * client-side fallback for a summary that predates `givesYou`.
 */
export function contributionFrom(fliesToday: number): number {
  return Math.floor(Math.max(0, fliesToday) / 2);
}
