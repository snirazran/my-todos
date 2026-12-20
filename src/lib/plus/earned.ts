import UserModel from '@/lib/models/User';
import CatalogItemModel from '@/lib/models/CatalogItem';
import { rarityRank, type Rarity } from '@/lib/skins/catalog';
import { buildById, getCachedCatalog } from '@/lib/skins/getCatalog';
import type { EarnedOutfit } from '@/lib/plus/rewards';

// Keep the total even when we only retain the most recent examples.
const MAX_OUTFIT_IDS = 24;

export type PlusEarned = {
  since?: string | null;
  flies: number;
  rareItems: number;
  rareItemIds: string[];
};

export function readPlusEarned(raw: unknown): PlusEarned {
  const value = (raw ?? {}) as Partial<PlusEarned>;
  return {
    since: typeof value.since === 'string' ? value.since : null,
    flies: Math.max(0, Number(value.flies) || 0),
    rareItems: Math.max(0, Number(value.rareItems) || 0),
    rareItemIds: Array.isArray(value.rareItemIds)
      ? value.rareItemIds.slice(-MAX_OUTFIT_IDS).filter((id) => typeof id === 'string' && id.length > 0)
      : [],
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

export function pushEarnedOutfits(ids: string[]) {
  return ids.length
    ? { $push: { 'plusEarned.rareItemIds': { $each: ids, $slice: -MAX_OUTFIT_IDS } } }
    : {};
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
  earned: { flies?: number; rareItemIds?: string[] },
) {
  const flies = Math.max(0, Math.round(earned.flies ?? 0));
  const rareItemIds = earned.rareItemIds ?? [];
  if (!flies && !rareItemIds.length) return;
  try {
    await UserModel.updateOne(
      { _id: userId },
      {
        $inc: { 'plusEarned.flies': flies, 'plusEarned.rareItems': rareItemIds.length },
        ...pushEarnedOutfits(rareItemIds),
      },
    );
  } catch (err) {
    console.error('Plus earned record failed:', err);
  }
}

export async function resetPlusEarned(userId: string, since: string) {
  await UserModel.updateOne(
    { _id: userId, 'plusEarned.since': { $ne: since } },
    { $set: { plusEarned: { since, flies: 0, rareItems: 0 } } },
  );
}
