import { openPrizePeek, peekEntries, type PeekEntry } from '@/components/ui/win/prizePeek';
import type { BonusReward } from '@/lib/leap/types';
import { rewardFlies, type RewardTier } from './inviteTypes';

const friends = (count: number) => (count === 1 ? 'a friend' : `${count} friends`);

export function openInvitePeek({ tiers, tier, joined, from, onInvite }: {
  tiers: RewardTier[];
  tier: RewardTier;
  joined: number;
  from: Element;
  onInvite?: () => void;
}) {
  const entries = tiers.flatMap((source): PeekEntry[] => {
    const { item, tier: count } = source;
    const flies = rewardFlies(source);
    if (!item && !flies) return [];
    const reward: BonusReward = item ? { type: 'ITEM', itemId: item.id } : { type: 'FLIES', amount: flies };
    return peekEntries([reward], item ? { [item.id]: item } : {}, (_, word) => {
      const tag = `${count} ${count === 1 ? 'friend' : 'friends'}`;
      if (joined >= count) return { tag, status: 'won', how: `You invited ${friends(count)} and got ${word}` };
      return {
        tag,
        status: 'win',
        how: `Invite ${friends(count)} to win ${word}`,
        progress: { have: joined, total: count },
        action: onInvite && { label: 'Invite a friend', run: onInvite },
      };
    }).map((entry) => ({ ...entry, source }));
  });
  openPrizePeek({ from, pick: tier, entries });
}
