import UserModel from '@/lib/models/User';
import CatalogItemModel from '@/lib/models/CatalogItem';
import { rarityRank, type Rarity } from '@/lib/skins/catalog';
import { packName } from '@/lib/packs/names';
import { PLUS_SOURCES, type EarnedPrize, type PlusSource, type PlusUse } from '@/lib/plus/story';
import { buildById, getCachedCatalog } from '@/lib/skins/getCatalog';
import type { EarnedOutfit } from '@/lib/plus/rewards';

// Keep the total even when we only retain the most recent examples.
const MAX_OUTFIT_IDS = 24;

export type PlusEarned = {
  since?: string | null;
  flies: number;
  rareItems: number;
  rareItemIds: string[];
  tracked: boolean;
  prizes: number;
  saved: number;
  itemIds: string[];
  uses: PlusUse[];
};

const count = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));
const idList = (value: unknown) => (Array.isArray(value)
  ? value.slice(-MAX_OUTFIT_IDS).filter((id): id is string => typeof id === 'string' && id.length > 0)
  : []);

export function readPlusEarned(raw: unknown): PlusEarned {
  const value = (raw ?? {}) as Partial<Omit<PlusEarned, 'uses'>> & {
    uses?: Partial<Record<PlusSource, number>>;
    by?: Partial<Record<PlusSource, number>>;
  };
  return {
    since: typeof value.since === 'string' ? value.since : null,
    flies: Math.max(0, Number(value.flies) || 0),
    rareItems: Math.max(0, Number(value.rareItems) || 0),
    rareItemIds: idList(value.rareItemIds),
    tracked: value.tracked === true,
    prizes: count(value.prizes),
    saved: count(value.saved),
    itemIds: idList(value.itemIds),
    uses: PLUS_SOURCES.map((source) => ({ source, times: count(value.uses?.[source]), flies: count(value.by?.[source]) }))
      .filter(({ times }) => times > 0),
  };
}

export function plusFlyBonus(granted: number, multiplier: number) {
  if (!(multiplier > 1) || !(granted > 0)) return 0;
  return granted - Math.round(granted / multiplier);
}

export function isRareOutfit(
  item: { rarity?: string; slot?: string; kind?: string } | null | undefined,
) {
  if (!item || item.kind === 'background' || item.kind === 'furniture' || item.slot === 'container') {
    return false;
  }
  const rank = rarityRank[item.rarity as Rarity];
  return rank !== undefined && rank >= rarityRank.rare;
}

export async function rareOutfitIds(itemIds: string[]) {
  if (!itemIds.length) return [];
  const byId = buildById(await getCachedCatalog());
  return itemIds.filter((id) => isRareOutfit(byId[id]));
}

export function pushEarnedItems(itemIds: string[], rareItemIds: string[]) {
  const lists = [['plusEarned.itemIds', itemIds], ['plusEarned.rareItemIds', rareItemIds]] as const;
  const pushes = lists.filter(([, ids]) => ids.length).map(([path, ids]) => [path, { $each: ids, $slice: -MAX_OUTFIT_IDS }]);
  return pushes.length ? { $push: Object.fromEntries(pushes) } : {};
}

export function countPlusUse(source: PlusSource, { flies = 0, prizes = 0, rareItems = 0, saved = 0 }) {
  return Object.fromEntries(Object.entries({
    [`plusEarned.uses.${source}`]: 1,
    [`plusEarned.by.${source}`]: flies,
    'plusEarned.flies': flies,
    'plusEarned.prizes': prizes,
    'plusEarned.rareItems': rareItems,
    'plusEarned.saved': saved,
  }).filter(([, amount]) => amount > 0));
}

export async function loadEarnedPrizes(earned: PlusEarned, inventory: Record<string, number> = {}): Promise<EarnedPrize[]> {
  const ids = Array.from(new Set((earned.itemIds.length ? earned.itemIds : earned.rareItemIds).slice().reverse()))
    .filter((id) => inventory[id] > 0);
  if (!ids.length) return [];
  try {
    const items = await CatalogItemModel.find(
      { id: { $in: ids }, hidden: { $ne: true } },
      { id: 1, name: 1, slot: 1, riveIndex: 1, rarity: 1, _id: 0 },
    ).lean<EarnedPrize[]>();
    return items
      .filter((item) => item.name && Number.isFinite(item.riveIndex))
      .map((item) => ({ ...item, name: packName(item) }))
      .sort((a, b) => Number(b.slot !== 'container') - Number(a.slot !== 'container')
        || (rarityRank[b.rarity] ?? 0) - (rarityRank[a.rarity] ?? 0)
        || ids.indexOf(a.id) - ids.indexOf(b.id));
  } catch {
    return [];
  }
}

export async function loadPreviewOutfits(
  earned: PlusEarned,
  startedAt: string | null,
  inventory: Record<string, number> = {},
): Promise<EarnedOutfit[]> {
  // Inventory dates alone can't distinguish a Plus bonus from a purchase.
  if (!startedAt || earned.since !== `preview:${startedAt}` || !earned.rareItems) return [];
  const ids = Array.from(new Set(earned.rareItemIds.slice().reverse())).filter((id) => inventory[id] > 0);
  if (!ids.length) return [];
  try {
    const items = await CatalogItemModel.find(
      { id: { $in: ids }, hidden: { $ne: true }, slot: { $ne: 'container' } },
      { id: 1, name: 1, slot: 1, riveIndex: 1, _id: 0 },
    ).lean<EarnedOutfit[]>();
    const byId = new Map(items.map((item) => [item.id, item]));
    return ids.flatMap((id) => {
      const item = byId.get(id);
      return item?.name && Number.isFinite(item.riveIndex) ? [item] : [];
    });
  } catch {
    return [];
  }
}

export async function recordPlusEarned(
  userId: string,
  source: PlusSource,
  earned: { flies?: number; itemIds?: string[]; saved?: number; used?: boolean },
) {
  const flies = count(earned.flies);
  const itemIds = earned.itemIds ?? [];
  if (!flies && !itemIds.length && !earned.used) return;
  try {
    const rareItemIds = await rareOutfitIds(itemIds);
    await UserModel.updateOne(
      { _id: userId },
      {
        $inc: countPlusUse(source, { flies, prizes: itemIds.length, rareItems: rareItemIds.length, saved: count(earned.saved) }),
        ...pushEarnedItems(itemIds, rareItemIds),
      },
    );
  } catch (err) {
    console.error('Plus earned record failed:', err);
  }
}

export async function resetPlusEarned(userId: string, since: string) {
  await UserModel.updateOne(
    { _id: userId, 'plusEarned.since': { $ne: since } },
    { $set: { plusEarned: { since, tracked: true, flies: 0, rareItems: 0 } } },
  );
}
