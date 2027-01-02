import ReferralModel from '@/lib/models/Referral';
import type { InviteRewardTier } from '@/lib/models/InviteConfig';
import type { QuestRewards } from '@/lib/quests/types';

export function tierRewards(tier: InviteRewardTier): QuestRewards {
  if (tier.rewards?.length) return tier.rewards;
  return [
    ...(tier.flies && tier.flies > 0
      ? [{ type: 'FLIES' as const, amountMode: 'fixed' as const, amount: tier.flies }]
      : []),
    ...(tier.itemId ? [{ type: 'ITEM' as const, itemId: tier.itemId }] : []),
  ];
}

const tierItems = (tier: InviteRewardTier) =>
  tierRewards(tier).flatMap((reward) =>
    (reward.type === 'ITEM' || reward.type === 'BOX') && reward.itemId ? [reward.itemId] : [],
  );

export async function receivedInviteTiers(
  inviterId: string,
  tiers: InviteRewardTier[],
  inventory: Record<string, number> | undefined,
): Promise<number[]> {
  const joined = await ReferralModel.find({ inviterId, claimedByUserId: { $ne: null } })
    .select('inviterReward')
    .lean();
  const records = joined.flatMap(({ inviterReward }) => (inviterReward ? [inviterReward] : []));
  const unrecorded = joined.length - records.length;
  const items = new Set(records.flatMap(({ itemIds }) => itemIds));
  const paid = new Set(records.flatMap(({ tier, flies }) => (flies > 0 ? [tier] : [])));
  return tiers
    .filter((tier) => {
      const wanted = tierItems(tier);
      const before = tier.tier <= unrecorded;
      return wanted.length
        ? wanted.every((id) => items.has(id) || (before && (inventory?.[id] ?? 0) > 0))
        : before || paid.has(tier.tier);
    })
    .map(({ tier }) => tier);
}

export function nextInviteTier(tiers: InviteRewardTier[], received: number[], joined: number) {
  return [...tiers]
    .sort((a, b) => a.tier - b.tier)
    .find(({ tier }) => tier <= joined && !received.includes(tier));
}
