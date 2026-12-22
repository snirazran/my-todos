import type { ItemDef, WardrobeSlot } from './catalog';
import { isEverydayItem, isShopBuyable, type DailyDeal } from './dailyDeal';

export type FittingPick = {
  item: ItemDef;
  price: number;
  plus: boolean;
  locked: boolean;
  owned: boolean;
  variants: ItemDef[];
};

export type LookPlan = {
  picks: FittingPick[];
  matches: boolean;
  set: { owned: number; total: number } | null;
};

export function itemTileKey(item: ItemDef) {
  return item.variantGroup
    ? `family:${item.slot}|${item.variantGroup}|${item.rarity}`
    : `item:${item.id}`;
}

// Rive artwork coordinates, independent of translated names and catalog IDs.
const OUTFITS = [
  ['hat:8', 'body:11', 'hand_item:10'], // inspector
  ['hat:2', 'body:5', 'hand_item:4'], // wizard
  ['hat:3', 'body:6', 'hand_item:5'],
  ['hat:4', 'body:7', 'hand_item:16'],
  ['hat:5', 'body:8', 'hand_item:7'],
  ['hat:6', 'body:9', 'hand_item:8', 'hand_item:9'],
  ['hat:7', 'body:10', 'hand_item:11'],
  ['hat:9', 'body:12', 'hand_item:12'],
  ['hat:10', 'body:13', 'hand_item:13', 'hand_item:14'],
  ['hat:11', 'body:14', 'hand_item:15'],
  ['hat:26', 'body:23', 'hand_item:7'], // ghost
  ['hat:31', 'body:41'],
  ['hat:40', 'body:42', 'hand_item:33'],
  ['hat:43', 'body:59', 'hand_item:43'],
  ['hat:44', 'body:60', 'hand_item:44'],
  ['hat:45', 'body:61', 'hand_item:45'],
];
const artKey = (item: ItemDef) => `${item.slot}:${item.riveIndex}`;

const LOOK_PICKS = 3;
const FREE_BETWEEN_PLUS = 3;

type ShopData = {
  catalog: ItemDef[];
  everydayItemIds?: string[];
  dailyDeals?: DailyDeal[];
  isPremium?: boolean;
  seasonSets?: { ids: string[] }[];
  wardrobe: {
    inventory: Record<string, number>;
    equipped: Partial<Record<WardrobeSlot, string | null>>;
    flies: number;
  };
};

function shopFloor(data: ShopData) {
  const { catalog, wardrobe, isPremium } = data;
  const everyday = data.everydayItemIds && new Set(data.everydayItemIds);
  const deals = new Map(data.dailyDeals?.map((deal) => [deal.itemId, deal]));
  const owns = (item: ItemDef) => (wardrobe.inventory[item.id] ?? 0) > 0;
  const groups = new Map<string, ItemDef[]>();
  const pick = (item: ItemDef): FittingPick => {
    const deal = deals.get(item.id);
    const owned = owns(item);
    return {
      item,
      price: deal?.onSale ? deal.dealPrice : item.priceFlies ?? 0,
      plus: !!deal?.plusOnly,
      locked: !!deal?.plusOnly && !isPremium && !owned,
      owned,
      variants: groups.get(itemTileKey(item)) ?? [],
    };
  };
  const onSale = catalog.filter((item) => {
    if (item.slot === 'container' || (item.priceFlies ?? 0) <= 0) return false;
    return deals.has(item.id) || (everyday
      ? everyday.has(item.id)
      : isShopBuyable(item) && isEverydayItem(item));
  });
  for (const item of onSale) {
    if (!item.variantGroup || (deals.get(item.id)?.plusOnly && !isPremium && !owns(item))) continue;
    const key = itemTileKey(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return { onSale, deals, pick, owns };
}

function onePerFamily(picks: FittingPick[]) {
  const seen = new Set<string>();
  return picks.filter((pick) => {
    const key = itemTileKey(pick.item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function browseShelf(data: ShopData, anchor: ItemDef): FittingPick[] {
  const { onSale, deals, pick, owns } = shopFloor(data);
  const anchorKey = itemTileKey(anchor);
  const listed = onSale.map((item) => (itemTileKey(item) === anchorKey ? anchor : item))
    .filter((item) => item.id === anchor.id || !owns(item));
  const dealOrder = Array.from(deals.keys());
  const special = listed
    .filter((item) => deals.has(item.id))
    .sort((a, b) => dealOrder.indexOf(a.id) - dealOrder.indexOf(b.id));
  const plus = onePerFamily(special.filter((item) => deals.get(item.id)?.plusOnly).map(pick));
  const open = onePerFamily([
    ...special.filter((item) => !deals.get(item.id)?.plusOnly),
    ...listed.filter((item) => !deals.has(item.id)),
  ].map(pick));
  const shelf: FittingPick[] = [];
  open.forEach((entry, index) => {
    shelf.push(entry);
    if ((index + 1) % FREE_BETWEEN_PLUS === 0) shelf.push(...plus.splice(0, 1));
  });
  shelf.push(...plus);
  if (!shelf.some((entry) => entry.item.id === anchor.id)) shelf.unshift(pick(anchor));
  return shelf;
}

export function plusRack(data: ShopData, anchor: ItemDef): FittingPick[] {
  const { onSale, pick } = shopFloor(data);
  return onePerFamily(onSale.map(pick)).filter(
    (entry) => entry.plus && !entry.owned && itemTileKey(entry.item) !== itemTileKey(anchor),
  );
}

export function planLook(data: ShopData, anchor: ItemDef): LookPlan {
  const { catalog, wardrobe } = data;
  const { onSale, pick, owns } = shopFloor(data);
  const outfit = OUTFITS.find((keys) => keys.includes(artKey(anchor)));
  const slots = new Map<string, boolean>();
  for (const item of catalog) {
    if (!outfit?.includes(artKey(item))) continue;
    slots.set(item.slot, !!slots.get(item.slot) || owns(item));
  }
  const set = slots.size > 1
    ? { owned: Array.from(slots.values()).filter(Boolean).length, total: slots.size }
    : null;

  const season = new Set(
    data.seasonSets?.filter(({ ids }) => ids.includes(anchor.id)).flatMap(({ ids }) => ids) ?? [],
  );
  const matchRank = (item: ItemDef) =>
    outfit?.includes(artKey(item)) ? 3
      : season.has(item.id) ? 2
        : item.color && item.color === anchor.color ? 1 : 0;
  const anchorPrice = pick(anchor).price;
  const choices = onSale
    .filter((item) => item.slot !== anchor.slot)
    .map(pick)
    .filter((entry) => !entry.owned && !entry.locked)
    .sort((a, b) =>
      matchRank(b.item) - matchRank(a.item) ||
      Number(b.price <= wardrobe.flies) - Number(a.price <= wardrobe.flies) ||
      Math.abs(a.price - anchorPrice) - Math.abs(b.price - anchorPrice),
    );
  const matching = choices.filter((entry) => matchRank(entry.item) > 0);
  const picks: FittingPick[] = [];
  for (const entry of matching.length ? matching : choices) {
    if (picks.length >= LOOK_PICKS) break;
    if (!picks.some((other) => other.item.slot === entry.item.slot)) picks.push(entry);
  }
  return { picks, set, matches: matching.length > 0 };
}
