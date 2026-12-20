import type { ItemDef, WardrobeSlot } from './catalog';
import { isEverydayItem, isShopBuyable, type DailyDeal } from './dailyDeal';

export type FittingPick = {
  item: ItemDef;
  price: number;
  locked: boolean;
  owned: boolean;
  variants: ItemDef[];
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

export function fittingPicks(data: ShopData, anchor: ItemDef, pairing: boolean): FittingPick[] {
  const { catalog, wardrobe, isPremium } = data;
  const everyday = data.everydayItemIds && new Set(data.everydayItemIds);
  const deals = new Map(data.dailyDeals?.map((d) => [d.itemId, d]));
  const pick = (item: ItemDef): FittingPick => {
    const deal = deals.get(item.id);
    const owned = (wardrobe.inventory[item.id] ?? 0) > 0;
    return {
      item,
      price: deal?.onSale ? deal.dealPrice : item.priceFlies ?? 0,
      locked: !!deal?.plusOnly && !isPremium && !owned,
      owned,
      variants: [],
    };
  };

  const worn = new Set(Object.values(wardrobe.equipped));
  const look = catalog.filter((i) => worn.has(i.id) && i.slot !== anchor.slot);
  const matching = new Set<string>();
  const season = new Set<string>();
  for (const piece of [anchor, ...look]) {
    for (const outfit of OUTFITS) {
      if (outfit.includes(artKey(piece))) outfit.forEach((key) => matching.add(key));
    }
    for (const set of data.seasonSets ?? []) {
      if (set.ids.includes(piece.id)) set.ids.forEach((id) => season.add(id));
    }
  }
  const match = (item: ItemDef) =>
    matching.has(artKey(item)) || season.has(item.id) ||
    (!!item.color && (item.color === anchor.color || look.some((p) => p.color === item.color)));

  const groups = new Map<string, ItemDef[]>();
  const choices: FittingPick[] = [];
  const initial = pick(anchor);
  for (const item of catalog) {
    if (item.slot === 'container' || (item.priceFlies ?? 0) <= 0) continue;
    const deal = deals.get(item.id);
    const available = everyday
      ? everyday.has(item.id)
      : isShopBuyable(item) && isEverydayItem(item);
    if (!available && (!deal || (deal.sale && !isPremium))) continue;
    const option = pick(item);
    const key = itemTileKey(item);
    if (!option.locked && item.variantGroup) {
      const group = groups.get(key) ?? [];
      group.push(item);
      groups.set(key, group);
    }
    if (option.owned || key === itemTileKey(anchor) || (pairing && item.slot === anchor.slot)) continue;
    choices.push(option);
  }

  const affordable = (p: FittingPick) => p.price <= wardrobe.flies;
  const distance = (p: FittingPick) => Math.abs(p.price - Math.min(initial.price, wardrobe.flies));
  choices.sort((a, b) =>
    Number(affordable(b)) - Number(affordable(a)) ||
    Number(b.item.slot === anchor.slot) - Number(a.item.slot === anchor.slot) ||
    distance(a) - distance(b),
  );

  const picks = pairing ? [] : [initial];
  const used = new Set([itemTileKey(anchor)]);
  const take = (accept: (p: FittingPick) => boolean) => {
    const next = choices.find((p) => accept(p) && !used.has(itemTileKey(p.item)));
    if (!next) return false;
    picks.push(next);
    used.add(itemTileKey(next.item));
    return true;
  };
  const open = (p: FittingPick) => !p.locked;
  const complements = (p: FittingPick) => p.item.slot !== anchor.slot && match(p.item);
  if (pairing) {
    // Keep the equipped piece in view and offer two different slots where possible.
    const newSlot = (p: FittingPick) => !picks.some((other) => other.item.slot === p.item.slot);
    for (let i = 0; i < 2; i++) {
      if (take((p) => open(p) && complements(p) && newSlot(p))) continue;
      if (!take((p) => open(p) && newSlot(p))) take(open);
    }
  } else {
    const budget = (p: FittingPick) => open(p) && affordable(p);
    take(budget);
    take(budget);
    take((p) => open(p) && complements(p));
    while (picks.length < 4) {
      if (!take(open)) break;
    }
    // Members can try the same Plus pick at its actual price.
    const plusPick = (p: FittingPick) => !!deals.get(p.item.id)?.plusOnly;
    if (picks.some(plusPick) || !take(plusPick)) take(open);
  }
  return picks.map((p) => ({ ...p, variants: p.locked ? [] : groups.get(itemTileKey(p.item)) ?? [] }));
}
