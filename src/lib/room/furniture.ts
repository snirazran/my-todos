import type { Rarity } from '@/lib/skins/catalog';
import {
  DEFAULT_ROOM_LOOK,
  ROOM_CATALOG,
  ROOM_DEFAULT_COLOUR,
  ROOM_SPOTS,
  normalizeRoomLook,
  roomAssetUrl,
  type RoomBasic,
  type RoomLook,
  type RoomSpot,
} from '@/lib/room/catalog';

export const FURNITURE_BASICS_THEME = 'basics';

export const FURNITURE_SPOTS = [...ROOM_SPOTS, 'floor', 'doormat'] as const;
export type FurnitureSpot = RoomSpot | RoomBasic;

export const FURNITURE_COLLECTIONS = ['everyday', 'special'] as const;
export type FurnitureCollection = (typeof FURNITURE_COLLECTIONS)[number];

export type FurnitureItem = {
  id: string;
  name: string;
  spot: FurnitureSpot;
  theme: string;
  colour: string | null;
  rarity: Rarity;
  priceFlies: number;
  collection: FurnitureCollection;
  hidden: boolean;
  image?: string | null;
};

export const FURNITURE_SPOT_LABEL: Record<FurnitureSpot, string> = {
  bed: 'Bed',
  wallpaper: 'Wallpaper',
  window: 'Window',
  'wall-decor': 'Wall art',
  door: 'Door',
  dresser: 'Dresser',
  lamp: 'Lamp',
  'floor-item': 'Corner piece',
  floor: 'Floor',
  doormat: 'Doormat',
};

export const FURNITURE_WIDE_SPOTS: ReadonlySet<FurnitureSpot> = new Set<FurnitureSpot>([
  'wallpaper',
  'floor',
]);

const isBasicSpot = (spot: FurnitureSpot): spot is RoomBasic =>
  spot === 'floor' || spot === 'doormat';

export function isFurnitureSpot(value: unknown): value is FurnitureSpot {
  return typeof value === 'string' && (FURNITURE_SPOTS as readonly string[]).indexOf(value) !== -1;
}

export function furnitureAssetPath(
  spot: FurnitureSpot,
  theme: string,
  colour: string | null,
): string | null {
  if (isBasicSpot(spot)) {
    if (theme !== FURNITURE_BASICS_THEME) return null;
    return ROOM_CATALOG.basics[spot].colours[colour ?? ROOM_DEFAULT_COLOUR] ?? null;
  }
  const entry = ROOM_CATALOG.themes.find((t) => t.id === theme)?.items[spot];
  if (!entry) return null;
  if (!colour) return entry.image;
  return entry.colours?.[colour] ?? null;
}

export function furnitureImageUrl(item: Pick<FurnitureItem, 'spot' | 'theme' | 'colour' | 'image'>) {
  const path = item.image || furnitureAssetPath(item.spot, item.theme, item.colour);
  return path ? roomAssetUrl(path) : null;
}

export function furnitureShopArtUrl(item: Pick<FurnitureItem, 'spot' | 'theme' | 'colour' | 'image'>) {
  const path = item.image || furnitureAssetPath(item.spot, item.theme, item.colour);
  return path ? roomAssetUrl(`shop/${path}`) : null;
}

export function furnitureColourHex(colour: string | null): string | null {
  if (!colour || colour === ROOM_DEFAULT_COLOUR) return null;
  return ROOM_CATALOG.palettes.items[colour] ?? ROOM_CATALOG.palettes.floors[colour] ?? null;
}

export function furnitureThemeName(theme: string) {
  return ROOM_CATALOG.themes.find((t) => t.id === theme)?.name ?? null;
}

export function furnitureFamilyKey(item: Pick<FurnitureItem, 'spot' | 'theme'>) {
  return `${item.theme}:${item.spot}`;
}

export function isFreeFurniture(item: Pick<FurnitureItem, 'priceFlies'>) {
  return item.priceFlies <= 0;
}

export type FurnitureInventory = Record<string, number>;

export type FurnitureOwnership = {
  inventory?: FurnitureInventory | null;
  owned?: string[] | null;
};

export function furnitureCounts(room: FurnitureOwnership | null | undefined): FurnitureInventory {
  const counts: FurnitureInventory = {};
  const inventory = room?.inventory ?? {};
  Object.keys(inventory).forEach((id) => {
    const count = Number(inventory[id] ?? 0);
    if (count > 0) counts[id] = count;
  });
  (room?.owned ?? []).forEach((id) => {
    if (!(id in inventory)) counts[id] = 1;
  });
  return counts;
}

export function ownedFurnitureSet(
  catalog: FurnitureItem[],
  room: FurnitureOwnership | null | undefined,
) {
  const counts = furnitureCounts(room);
  const set = new Set(Object.keys(counts).filter((id) => counts[id] > 0));
  catalog.forEach((item) => {
    if (isFreeFurniture(item)) set.add(item.id);
  });
  return set;
}

function pieceColour(item: Pick<FurnitureItem, 'colour'>) {
  return item.colour && item.colour !== ROOM_DEFAULT_COLOUR ? item.colour : null;
}

export function furnitureMatchesLook(item: FurnitureItem, look: RoomLook) {
  if (isBasicSpot(item.spot)) {
    return (item.colour ?? ROOM_DEFAULT_COLOUR) === look[item.spot].colour;
  }
  const piece = look[item.spot];
  return piece.theme === item.theme && (piece.colour ?? null) === pieceColour(item);
}

export function placeFurniture(look: RoomLook, item: FurnitureItem): RoomLook {
  if (isBasicSpot(item.spot)) {
    return normalizeRoomLook({
      ...look,
      [item.spot]: { colour: item.colour ?? ROOM_DEFAULT_COLOUR },
    });
  }
  const colour = pieceColour(item);
  return normalizeRoomLook({
    ...look,
    [item.spot]: colour ? { theme: item.theme, colour } : { theme: item.theme },
  });
}

export function lookPieceItem(
  catalog: FurnitureItem[],
  look: RoomLook,
  spot: FurnitureSpot,
): FurnitureItem | null {
  return catalog.find((item) => item.spot === spot && furnitureMatchesLook(item, look)) ?? null;
}

export function ownsLook(catalog: FurnitureItem[], owned: Set<string>, look: RoomLook) {
  return FURNITURE_SPOTS.every((spot) => {
    const item = lookPieceItem(catalog, look, spot);
    return !!item && owned.has(item.id);
  });
}

export function sanitizeLook(catalog: FurnitureItem[], owned: Set<string>, look: RoomLook) {
  let next = normalizeRoomLook(look);
  FURNITURE_SPOTS.forEach((spot) => {
    const item = lookPieceItem(catalog, next, spot);
    if (item && owned.has(item.id)) return;
    next = { ...next, [spot]: DEFAULT_ROOM_LOOK[spot] };
  });
  return next;
}

export type FurnitureFamily = {
  key: string;
  spot: FurnitureSpot;
  theme: string;
  items: FurnitureItem[];
};

export function groupFurnitureFamilies(items: FurnitureItem[]): FurnitureFamily[] {
  const map = new Map<string, FurnitureFamily>();
  items.forEach((item) => {
    const key = furnitureFamilyKey(item);
    const family = map.get(key);
    if (family) family.items.push(item);
    else map.set(key, { key, spot: item.spot, theme: item.theme, items: [item] });
  });
  return Array.from(map.values()).map((family) => ({
    ...family,
    items: family.items.slice().sort((a, b) => {
      if (!a.colour !== !b.colour) return a.colour ? 1 : -1;
      return a.priceFlies - b.priceFlies || a.id.localeCompare(b.id);
    }),
  }));
}

function hashString(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const FURNITURE_SPECIAL_SLOTS = 6;
export const FURNITURE_PLUS_SLOTS = 6;

const RARITY_RANK: Record<Rarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
};

export function familyTopRarity(family: FurnitureFamily): Rarity {
  return family.items.reduce<Rarity>(
    (top, item) => (RARITY_RANK[item.rarity] > RARITY_RANK[top] ? item.rarity : top),
    'common',
  );
}

export type FurnitureDiscount = { price: number; percent: number };
export type FurnitureShelf = { free: string[]; plus: string[]; saleFamily?: string };

export function furnitureSpecialShelf({
  catalog,
  owned,
  seed,
  dailySeed,
  freeSlots = FURNITURE_SPECIAL_SLOTS,
  plusSlots = FURNITURE_PLUS_SLOTS,
}: {
  catalog: FurnitureItem[];
  owned: Set<string>;
  seed: string;
  dailySeed?: string;
  freeSlots?: number;
  plusSlots?: number;
}): FurnitureShelf {
  const families = groupFurnitureFamilies(
    catalog.filter((item) => !item.hidden && item.collection === 'special' && !isFreeFurniture(item)),
  );
  const ranked = families
    .map((family) => ({
      family,
      fresh: family.items.some((item) => !owned.has(item.id)),
      rank: hashString(`${seed}|${family.key}`),
    }))
    .sort((a, b) => (a.fresh === b.fresh ? a.rank - b.rank : a.fresh ? -1 : 1));
  // Reserve one public slot for the same family all day, even on a reroll.
  // Prefer rare pieces, and never move legendary furniture into the sale.
  const saleFamily = dailySeed && freeSlots > 0
    ? ranked.filter(({ fresh, family }) => fresh && familyTopRarity(family) !== 'legendary')
        .map(({ family }) => ({
          key: family.key,
          rare: familyTopRarity(family) === 'rare',
          rank: hashString(`${dailySeed}|sale|${family.key}`),
        }))
        .sort((a, b) => Number(b.rare) - Number(a.rare) || a.rank - b.rank || a.key.localeCompare(b.key))[0]?.key
    : undefined;
  const taken = new Set<string>();
  if (saleFamily) taken.add(saleFamily);
  const take = (list: typeof ranked, count: number) => {
    const out: string[] = [];
    list.forEach(({ family }) => {
      if (out.length >= count || taken.has(family.key)) return;
      taken.add(family.key);
      out.push(family.key);
    });
    return out;
  };
  const plus = take(
    ranked.filter(({ family }) => RARITY_RANK[familyTopRarity(family)] >= RARITY_RANK.epic),
    plusSlots,
  );
  if (plus.length < plusSlots) plus.push(...take(ranked, plusSlots - plus.length));
  const free = saleFamily ? [saleFamily] : [];
  free.push(...take(
    ranked.filter(({ family }) => RARITY_RANK[familyTopRarity(family)] < RARITY_RANK.legendary),
    freeSlots - free.length,
  ));
  if (free.length < freeSlots) free.push(...take(ranked, freeSlots - free.length));
  return { free, plus, saleFamily };
}

export function isFurnitureBuyable(
  item: FurnitureItem,
  shelf: FurnitureShelf,
  isPlus: boolean,
) {
  if (item.hidden || isFreeFurniture(item)) return false;
  if (item.collection === 'everyday') return true;
  const key = furnitureFamilyKey(item);
  if (shelf.free.indexOf(key) !== -1) return true;
  return isPlus && shelf.plus.indexOf(key) !== -1;
}

export function isPlusFurnitureFamily(item: FurnitureItem, shelf: FurnitureShelf) {
  const key = furnitureFamilyKey(item);
  return shelf.free.indexOf(key) === -1 && shelf.plus.indexOf(key) !== -1;
}

export function isTradeableFurniture(item: FurnitureItem) {
  return !item.hidden && !isFreeFurniture(item);
}
