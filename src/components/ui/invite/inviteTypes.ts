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
export type InviteStatus = { claimedCount: number; pendingCount: number };
export type InvitePhase = 'pick' | 'wrapping' | 'ready' | 'sent';

export const PLAIN_FROG: FrogIndices = { skin: 0, hat: 0, body: 0, hand_item: 0 };

export const isBox = (item?: InviteItem | null) => item?.slot === 'container';

export function wear(base: FrogIndices | undefined, item?: InviteItem | null): FrogIndices {
  return { ...PLAIN_FROG, ...base, ...(item && !isBox(item) && { [item.slot]: item.riveIndex }) };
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
