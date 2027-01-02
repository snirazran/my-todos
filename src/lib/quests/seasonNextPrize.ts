import type { QuestReward, SeasonLane } from '@/lib/quests/types';
import { SIMPLE_GIFT_ID } from '@/lib/quests/seasonLadder';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import { rarityRank, type ItemDef } from '@/lib/skins/catalog';

type Season = Pick<
  QuestSeasonView,
  | 'rewardsByTier' | 'isPremium' | 'tier' | 'tierCount' | 'reachableTier' | 'ended'
  | 'steps' | 'stepsPerTier' | 'stepsToday' | 'maxStepsPerDay'
>;

export type SeasonNextPrize = {
  tier: number;
  lane: SeasonLane;
  reward: QuestReward;
  from: number;
  daysAway: number;
};

const isBig = (reward: QuestReward) =>
  reward.type === 'ITEM' || (reward.type === 'BOX' && reward.itemId !== SIMPLE_GIFT_ID);

export function seasonBigPrize(
  season: Pick<Season, 'isPremium'>,
  entry: Season['rewardsByTier'][number],
  catalog: Record<string, Pick<ItemDef, 'rarity'>>,
): { lane: SeasonLane; reward: QuestReward } | null {
  const rank = (reward: QuestReward) =>
    (reward.type === 'ITEM' ? 10 : 0) + (rarityRank[catalog[reward.itemId ?? '']?.rarity] ?? 0);
  const prizes = [
    ...(season.isPremium ? entry.premiumRewards.map((reward) => ({ lane: 'plus' as const, reward })) : []),
    ...entry.freeRewards.map((reward) => ({ lane: 'free' as const, reward })),
  ].filter(({ reward }) => isBig(reward));
  return prizes.sort((a, b) => rank(b.reward) - rank(a.reward))[0] ?? null;
}

export function seasonNextPrize(
  season: Season,
  catalog: Record<string, Pick<ItemDef, 'rarity'>>,
): SeasonNextPrize | null {
  const reachable = season.reachableTier ?? (season.ended ? season.tier : season.tierCount);
  let from = 0;
  for (const entry of season.rewardsByTier) {
    if (entry.tier > reachable) return null;
    const prize = seasonBigPrize(season, entry, catalog);
    if (!prize) continue;
    if (entry.tier <= season.tier) {
      from = entry.tier;
      continue;
    }
    const stepsLeft = entry.tier * Math.max(1, season.stepsPerTier) - season.steps;
    const perDay = Math.max(1, season.maxStepsPerDay);
    const leftToday = Math.max(0, perDay - season.stepsToday);
    return { ...prize, tier: entry.tier, from, daysAway: Math.ceil(Math.max(0, stepsLeft - leftToday) / perDay) };
  }
  return null;
}
