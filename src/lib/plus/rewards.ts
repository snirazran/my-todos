import type { BonusReward, LeapView } from '@/lib/leap/types';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import type { QuestReward } from '@/lib/quests/types';
import type { RoomLook } from '@/lib/room/catalog';
import type { FurnitureSpot } from '@/lib/room/furniture';
import type { ItemDef, WardrobeSlot } from '@/lib/skins/catalog';

export type EarnedOutfit = Pick<ItemDef, 'id' | 'name' | 'slot' | 'riveIndex'>;
export type PrizeItem = Pick<ItemDef, 'name' | 'riveIndex'> & {
  slot: WardrobeSlot | 'background';
  imageUrl?: string;
};
type Catalog = Record<string, PrizeItem>;
export type Prize = { reward: BonusReward; item?: PrizeItem };
export type TierPrize = { tier: number; reward: QuestReward };
export type PreviewPrize = Prize & { tier: number; reached: boolean; season: string };
type Season = Pick<QuestSeasonView,
  'name' | 'tier' | 'tierCount' | 'claimedPlusTiers' | 'rewardsByTier' | 'ended' | 'reachableTier'
>;

export type PlusFocus =
  | { kind: 'season'; name: string; tier: number; reached: boolean; ready: number; prizes: Prize[] }
  | { kind: 'leap'; league: string; current: boolean; landed: boolean; target: number; days: number; prizes: Prize[] }
  | { kind: 'room'; name: string; look: RoomLook; spot: FurnitureSpot; night: boolean; frogIndices?: Partial<Record<WardrobeSlot, number>> };

export function prizeFor(reward: BonusReward, catalog: Catalog): Prize {
  const id = reward.type === 'RARITY_ITEM' || reward.type === 'SHIELD'
    ? undefined : reward.itemId ?? reward.backgroundId;
  return { reward, item: id ? catalog[id] : undefined };
}

export function seasonThumbnail(season: QuestSeasonView | null | undefined, catalog: Catalog) {
  if (!season) return;
  const free = season.claimableFreeTiers[0];
  const plus = season.claimablePlusTiers[0];
  const tier = free ?? plus ?? season.tier + 1;
  if (tier > (season.reachableTier ?? (season.ended ? season.tier : season.tierCount))) return;
  const row = season.rewardsByTier.find((entry) => entry.tier === tier);
  if (!row) return;
  const options = free != null ? row.freeRewards : plus != null ? row.premiumRewards
    : [...row.freeRewards, ...row.premiumRewards];
  const prizes = options.map((reward) => prizeFor(reward, catalog));
  return prizes.find(({ item, reward }) => item && reward.type === 'ITEM')
    ?? prizes.find(({ item }) => item) ?? prizes[0];
}

// Unlocking a lane can yield multiple prizes at a single tier. Count each
// reward entry once, never the number of flies in a stack.
export function unclaimedPlusPrizes(season: Season, through = season.tier): TierPrize[] {
  const claimed = new Set(season.claimedPlusTiers);
  return season.rewardsByTier.flatMap((row) =>
    row.tier > through || row.tier > season.tierCount || claimed.has(row.tier)
      ? [] : row.premiumRewards.map((reward) => ({ tier: row.tier, reward })),
  );
}

export function nextPreviewPrize(
  season: Season, catalog: Catalog, inventory: Record<string, number>,
): PreviewPrize | undefined {
  const eligible = unclaimedPlusPrizes(season, season.reachableTier ?? season.tier)
    .filter(({ reward }) => {
      const id = reward.itemId;
      if (!id || !catalog[id]?.name || inventory[id] > 0) return false;
      return reward.type === 'ITEM' || reward.type === 'BOX';
    });
  // Prefer a new outfit over another box. Within each group, show what can
  // be collected now before showing a goal for a later tier.
  const next = eligible.find(({ reward }) => reward.type === 'ITEM') ?? eligible[0];
  if (!next) return;
  return {
    ...prizeFor(next.reward, catalog), tier: next.tier,
    reached: next.tier <= season.tier, season: season.name,
  };
}

export function seasonFocus(season: Season, catalog: Catalog, selected?: TierPrize): PlusFocus | undefined {
  const available = unclaimedPlusPrizes(season, season.reachableTier ?? (season.ended ? season.tier : season.tierCount));
  const ready = available.filter((entry) => entry.tier <= season.tier);
  const primary = selected && available.find(({ tier, reward }) =>
    tier === selected.tier && (reward === selected.reward ||
      (reward.type === selected.reward.type && reward.itemId === selected.reward.itemId &&
        reward.backgroundId === selected.reward.backgroundId && reward.amount === selected.reward.amount)));
  const first = primary ?? ready.find(({ reward }) => reward.type === 'ITEM' && catalog[reward.itemId ?? ''])
    ?? available[0];
  if (!first) return;
  const prizes = [first, ...ready.filter((entry) => entry !== first)]
    .slice(0, 3).map(({ reward }) => prizeFor(reward, catalog));
  return { kind: 'season', name: season.name, tier: first.tier, reached: first.tier <= season.tier, ready: ready.length, prizes };
}

export function leapFocus(view?: LeapView | null, index = view?.week.chest.league): PlusFocus | undefined {
  if (!view?.enabled || index == null) return;
  const { chest, leap } = view.week;
  const current = index === chest.league;
  const league = view.leagues[index];
  const rewards = current ? chest.plusRewards : league?.plusWeekRewards;
  if (!rewards?.length || (current && chest.plusClaimed)) return;
  const prizes = [...rewards].sort((a, b) => Number(a.type === 'FLIES') - Number(b.type === 'FLIES'))
    .map((reward) => prizeFor(reward, view.rewardCatalog as Catalog));
  return {
    kind: 'leap', current, league: league?.label ?? '', landed: current && chest.landed,
    target: current && leap.available ? leap.target : 0, days: leap.minDays, prizes,
  };
}
