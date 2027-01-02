import connectMongo from '@/lib/mongoose';
import FurnitureItemModel from '@/lib/models/FurnitureItem';
import FurnitureReleaseModel from '@/lib/models/FurnitureRelease';
import { DEFAULT_ROOM_LOOK, normalizeRoomLook, type RoomLook } from '@/lib/room/catalog';
import { csvToFurniture } from '@/lib/room/furnitureCsv';
import { DEFAULT_FURNITURE_CSV } from '@/lib/room/furnitureDefaults';
import {
  furnitureCounts,
  furnitureImageUrl,
  furnitureFamilyKey,
  type FurnitureDiscount,
  furnitureSpecialShelf,
  isTradeableFurniture,
  ownedFurnitureSet,
  sanitizeLook,
  type FurnitureInventory,
  type FurnitureItem,
} from '@/lib/room/furniture';
import { computeDealPrice, shopDay, rerollsUsed, type DealReroll } from '@/lib/skins/dailyDeal';
import { rerollNeedsAd, rerollsAllowed, type ShopSalesConfig } from '@/lib/skins/shopSales';
import type { ItemDef } from '@/lib/skins/catalog';

export type UserRoom = {
  inventory?: FurnitureInventory;
  owned?: string[];
  look?: RoomLook;
  history?: Record<string, string>;
  unseen?: string[];
  reroll?: DealReroll | null;
  lampOn?: boolean;
};

const CACHE_TTL_MS = 5 * 60_000;
let cache: { at: number; items: FurnitureItem[] } | null = null;

export function invalidateFurnitureCache() {
  cache = null;
}

function toItem(doc: Partial<FurnitureItem>): FurnitureItem {
  return {
    id: String(doc.id),
    name: String(doc.name),
    spot: doc.spot as FurnitureItem['spot'],
    theme: String(doc.theme),
    colour: doc.colour ?? null,
    rarity: (doc.rarity as FurnitureItem['rarity']) ?? 'common',
    priceFlies: doc.priceFlies ?? 0,
    collection: (doc.collection as FurnitureItem['collection']) ?? 'everyday',
    hidden: !!doc.hidden,
    image: doc.image ?? null,
  };
}

const FURNITURE_RELEASES = [
  {
    id: 'six-themes-2026-12',
    themes: [
      'retro-arcade',
      'mushroom-forest',
      'pirate-ship',
      'zen-garden',
      'candy-bakery',
      'potion-lab',
    ],
  },
];

async function deliverFurnitureReleases() {
  const delivered = new Set(
    (await FurnitureReleaseModel.find({}).select('releaseId').lean()).map((doc) => doc.releaseId),
  );
  const pending = FURNITURE_RELEASES.filter((release) => !delivered.has(release.id));
  if (pending.length === 0) return false;
  const defaults = csvToFurniture(DEFAULT_FURNITURE_CSV);
  for (const release of pending) {
    const items = defaults.filter((item) => release.themes.includes(item.theme));
    await FurnitureItemModel.bulkWrite(
      items.map((item) => ({
        updateOne: { filter: { id: item.id }, update: { $setOnInsert: item }, upsert: true },
      })),
      { ordered: false },
    );
    await FurnitureReleaseModel.updateOne(
      { releaseId: release.id },
      { $setOnInsert: { releaseId: release.id, deliveredAt: new Date() } },
      { upsert: true },
    );
  }
  return true;
}

export async function getFurnitureCatalog(): Promise<FurnitureItem[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.items;
  await connectMongo();
  let docs = await FurnitureItemModel.find({}).lean();
  if (docs.length === 0) {
    await FurnitureItemModel.insertMany(csvToFurniture(DEFAULT_FURNITURE_CSV), {
      ordered: false,
    }).catch(() => undefined);
    docs = await FurnitureItemModel.find({}).lean();
  }
  const added = await deliverFurnitureReleases().catch((error) => {
    console.error('Furniture release failed:', error);
    return false;
  });
  if (added) docs = await FurnitureItemModel.find({}).lean();
  const items = docs.map(toItem);
  cache = { at: Date.now(), items };
  return items;
}

export function defaultFurnitureCatalog() {
  return csvToFurniture(DEFAULT_FURNITURE_CSV);
}

export function furnitureToPrize(item: FurnitureItem): ItemDef & {
  kind: 'furniture';
  imageUrl: string;
} {
  return {
    id: item.id,
    name: item.name,
    slot: 'skin',
    rarity: item.rarity,
    riveIndex: 0,
    icon: '',
    priceFlies: item.priceFlies,
    kind: 'furniture',
    imageUrl: furnitureImageUrl(item) ?? '',
  };
}

export async function loadFurniturePrizes() {
  const catalog = await getFurnitureCatalog();
  return catalog.filter(isTradeableFurniture).map(furnitureToPrize);
}

export function furnitureGrant(
  room: UserRoom | null | undefined,
  ids: string[],
  now = new Date(),
) {
  const inc: Record<string, number> = {};
  const set: Record<string, unknown> = {};
  const legacy = room?.owned ?? [];
  const inventory = room?.inventory ?? {};
  ids.forEach((id) => {
    const key = `room.inventory.${id}`;
    const base = !(id in inventory) && legacy.indexOf(id) !== -1 ? 1 : 0;
    inc[key] = (inc[key] ?? 0) + 1 + (inc[key] === undefined ? base : 0);
    if (!room?.history?.[id]) set[`room.history.${id}`] = now.toISOString();
  });
  set['room.unseen'] = Array.from(new Set([...(room?.unseen ?? []), ...ids]));
  return { inc, set };
}

export function applyFurnitureDelta(
  room: UserRoom | null | undefined,
  deltas: Record<string, number>,
  now = new Date(),
): UserRoom {
  const inventory: FurnitureInventory = { ...furnitureCounts(room) };
  const history: Record<string, string> = { ...(room?.history ?? {}) };
  Object.keys(deltas).forEach((id) => {
    inventory[id] = (inventory[id] ?? 0) + deltas[id];
    if (deltas[id] > 0 && !history[id]) history[id] = now.toISOString();
  });
  Object.keys(inventory).forEach((id) => {
    if (inventory[id] <= 0) delete inventory[id];
  });
  const gained = Object.keys(deltas).filter((id) => deltas[id] > 0);
  const unseen = Array.from(new Set([...(room?.unseen ?? []), ...gained])).filter(
    (id) => inventory[id] > 0,
  );
  const next: UserRoom = { ...(room ?? {}), inventory, history, unseen };
  delete next.owned;
  return next;
}

export function furnitureRoomDayKey(timezone: string, config?: ShopSalesConfig, now = new Date()) {
  return shopDay(now, timezone || 'UTC', config);
}

export function buildRoomState({
  catalog,
  room,
  userId,
  timezone,
  isPlus,
  config,
  rerollOverride,
}: {
  catalog: FurnitureItem[];
  room: UserRoom | undefined;
  userId: string;
  timezone: string;
  isPlus: boolean;
  config?: ShopSalesConfig;
  rerollOverride?: number;
}) {
  const counts = furnitureCounts(room);
  const owned = ownedFurnitureSet(catalog, room);
  const look = sanitizeLook(catalog, owned, normalizeRoomLook(room?.look ?? DEFAULT_ROOM_LOOK));
  const { dayKey, endsAt } = furnitureRoomDayKey(timezone, config);
  const allowed = config ? rerollsAllowed(config, isPlus) : 0;
  const used = rerollsUsed(room?.reroll ?? undefined, dayKey, allowed);
  const rerollCount = rerollOverride ?? used;
  const dayStart = new Date(Date.parse(endsAt) - 86_400_000).toISOString();
  const history = room?.history ?? {};
  const ownedBeforeToday = new Set(
    Array.from(owned).filter((id) => !history[id] || history[id] < dayStart),
  );
  const discount = (config?.saleDiscountPercent ?? 0) / 100;
  const shelf = furnitureSpecialShelf({
    dailySeed: discount > 0 ? `${userId}|${dayKey}` : undefined,
    catalog,
    owned: ownedBeforeToday,
    seed: rerollCount > 0 ? `${userId}|${dayKey}|${rerollCount}` : `${userId}|${dayKey}`,
  });
  const saleById: Record<string, FurnitureDiscount> = {};
  if (shelf.saleFamily) {
    for (const item of catalog) {
      if (item.hidden || item.collection !== 'special' || item.priceFlies <= 1 ||
          furnitureFamilyKey(item) !== shelf.saleFamily) continue;
      const price = computeDealPrice(item.priceFlies, discount);
      const percent = Math.round(100 * (item.priceFlies - price) / item.priceFlies);
      if (percent > 0) saleById[item.id] = { price, percent };
    }
  }
  return {
    catalog,
    saleById,
    owned: Array.from(owned),
    counts,
    unseen: (room?.unseen ?? []).filter((id) => owned.has(id)),
    look,
    lampOn: room?.lampOn !== false,
    specialFamilies: shelf.free,
    plusFamilies: shelf.plus,
    shelf,
    endsAt,
    dayKey,
    isPlus,
    rerollsAllowed: allowed,
    rerollsUsed: used,
    rerollsLeft: Math.max(0, allowed - used),
    rerollFree: config ? used < allowed && !rerollNeedsAd(config, isPlus, used) : false,
  };
}
