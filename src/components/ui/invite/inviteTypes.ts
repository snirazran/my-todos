import type { QuestReward } from '@/lib/quests/types';
import type { ItemDef } from '@/lib/skins/catalog';
import type { FrogIndices } from '@/lib/friends/indices';

export type InviteItem = Pick<ItemDef, 'id' | 'name' | 'slot' | 'rarity' | 'riveIndex'>;

export type RewardTier = {
  tier: number;
  label: string;
  flies?: number;
  itemId?: string | null;
  item?: InviteItem | null;
  rewards?: QuestReward[];
};

export type GiftOption = { id: string; name: string; itemId: string; item?: InviteItem | null };
export type InviteConfig = { rewards: RewardTier[]; giftOptions: GiftOption[] };
export type InviteStatus = { claimedCount: number; pendingCount?: number; received?: number[] };
export type InviteStep = { reward: RewardTier; got: boolean; more: number; have: number; total: number; label: string; tag: string };
export type InvitePhase = 'pick' | 'wrapping' | 'ready' | 'sent';

export const PLAIN_FROG: FrogIndices = { skin: 0, hat: 0, body: 0, hand_item: 0 };

export const isBox = (item?: InviteItem | null) => item?.slot === 'container';

export function wear(base: FrogIndices | undefined, item?: InviteItem | null): FrogIndices {
  return { ...PLAIN_FROG, ...base, ...(item && !isBox(item) && { [item.slot]: item.riveIndex }) };
}

const friends = (count: number) => (count === 1 ? '1 friend' : `${count} friends`);

export function inviteSteps(tiers: RewardTier[], status?: InviteStatus): InviteStep[] {
  const joined = status?.claimedCount ?? 0;
  const received = new Set(status?.received);
  let last = joined;
  return [...tiers].sort((a, b) => a.tier - b.tier).map((reward) => {
    const { tier, label } = reward;
    if (received.has(tier)) return { reward, got: true, more: 0, have: tier, total: tier, label, tag: friends(tier) };
    last = Math.max(last + 1, tier);
    const more = last - joined;
    if (last === tier) return { reward, got: false, more, have: joined, total: tier, label, tag: friends(tier) };
    const short = more === 1 ? 'Next friend' : `${more} more`;
    return { reward, got: false, more, have: 0, total: more, label: short, tag: short };
  });
}

export function giftName(gift: GiftOption | null) {
  return gift ? gift.name || gift.item?.name || 'Welcome outfit' : '';
}

export function rewardFlies(reward?: RewardTier | null) {
  const flies = reward?.rewards?.find((entry) => entry.type === 'FLIES');
  if (flies?.type === 'FLIES') return (flies.amountMode === 'random' ? flies.maxAmount : flies.amount) ?? 0;
  return reward?.flies ?? 0;
}

export function rewardName(reward?: RewardTier | null) {
  if (!reward) return '';
  if (reward.item) return reward.item.name;
  const flies = rewardFlies(reward);
  return flies ? `${flies.toLocaleString()} ${flies === 1 ? 'fly' : 'flies'}` : 'A surprise';
}
