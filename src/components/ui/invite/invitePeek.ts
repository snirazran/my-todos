import { openPrizePeek, peekEntries, type PeekEntry } from '@/components/ui/win/prizePeek';
import type { BonusReward } from '@/lib/leap/types';
import { rewardFlies, type InviteStep, type RewardTier } from './inviteTypes';

const invited = (count: number) => (count === 1 ? 'a friend' : `${count} friends`);

function inviteLine({ more, have }: InviteStep) {
  if (!have && more === 1) return 'Invite a friend';
  if (!have) return `Invite ${more} friends`;
  return more === 1 ? 'Invite one more friend' : `Invite ${more} more friends`;
}

export function openInvitePeek({ steps, tier, from, onInvite }: {
  steps: InviteStep[];
  tier: RewardTier;
  from: Element;
  onInvite?: () => void;
}) {
  const entries = steps.flatMap((step): PeekEntry[] => {
    const { reward: source, got, tag, have, total } = step;
    const { item } = source;
    const flies = rewardFlies(source);
    if (!item && !flies) return [];
    const reward: BonusReward = item ? { type: 'ITEM', itemId: item.id } : { type: 'FLIES', amount: flies };
    return peekEntries([reward], item ? { [item.id]: item } : {}, (_, word) => got
      ? { tag, status: 'won', how: `You invited ${invited(source.tier)} and got ${word}` }
      : {
          tag,
          status: 'win',
          how: `${inviteLine(step)} to win ${word}`,
          progress: { have, total },
          action: onInvite && { label: 'Invite a friend', run: onInvite },
        }).map((entry) => ({ ...entry, source }));
  });
  openPrizePeek({ from, pick: tier, entries });
}
