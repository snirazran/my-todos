import type { PeekCatalog, PeekEntry } from '@/components/ui/win/prizePeek';
import { peekEntries } from '@/components/ui/win/prizePeek';
import { unclaimedPlusPrizes } from '@/lib/plus/rewards';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import type { QuestReward, SeasonLane } from '@/lib/quests/types';

const MOST_WAITING = 8;

export type SeasonPick = { tier: number; lane: SeasonLane; rewards: QuestReward[] };
type Actions = {
  onUpgrade?: (pick: { tier: number; reward: QuestReward }) => void;
  onClaim?: () => void;
};

const tierName = (tier: number) => `Tier\u00a0${tier}`;

function laneEntries(season: QuestSeasonView, catalog: PeekCatalog, { tier, lane, rewards }: SeasonPick, { onUpgrade, onClaim }: Actions) {
  const claimed = (lane === 'plus' ? season.claimedPlusTiers : season.claimedFreeTiers).includes(tier);
  const reached = tier <= season.tier;
  const reachable = season.reachableTier ?? (season.ended ? season.tier : season.tierCount);
  const needsPlus = lane === 'plus' && !season.isPremium;
  const waiting = needsPlus ? unclaimedPlusPrizes(season).length : 0;
  const progress = { have: season.tier, total: tier };
  return rewards.flatMap((reward) =>
    peekEntries([reward], catalog, (_, word): Omit<PeekEntry, 'prize'> => {
      const tag = tierName(tier);
      if (claimed) return { tag, status: 'won', how: `You collected ${word} at ${tierName(tier)}` };
      if (tier > reachable) return { tag, status: 'missed', how: `There isn’t enough time left to reach ${tierName(tier)}` };
      if (needsPlus) {
        return {
          tag,
          status: 'plus',
          how: reached
            ? `You already reached ${tierName(tier)}. ${word === 'it' ? 'It’s' : 'They’re'} waiting for you.`
            : `Reach ${tierName(tier)} with Plus to win ${word}`,
          progress: reached ? undefined : progress,
          upgrade: onUpgrade && {
            title: 'Unlock with Plus',
            sub: waiting ? `${waiting} ${waiting === 1 ? 'reward' : 'rewards'} ready for you` : 'Extra rewards as you climb',
            run: () => onUpgrade({ tier, reward }),
          },
        };
      }
      if (reached) return { tag, status: 'ready', how: `You reached ${tierName(tier)}`, action: onClaim && { label: 'Claim', run: onClaim } };
      return { tag, status: 'win', how: `Reach ${tierName(tier)} to win ${word}`, progress };
    }),
  );
}

export function seasonPeek(season: QuestSeasonView, catalog: PeekCatalog, pick: SeasonPick, actions: Actions): PeekEntry[] {
  const chosen = laneEntries(season, catalog, pick, actions);
  if (pick.lane !== 'plus' || season.isPremium) return chosen;
  const others = unclaimedPlusPrizes(season)
    .filter(({ tier, reward }) => tier !== pick.tier || !pick.rewards.includes(reward))
    .slice(0, MOST_WAITING)
    .flatMap(({ tier, reward }) => laneEntries(season, catalog, { tier, lane: 'plus', rewards: [reward] }, actions));
  return [...chosen, ...others];
}

export function seasonPieceHome(season: QuestSeasonView, itemId: string): SeasonPick | null {
  for (const { tier, freeRewards, premiumRewards } of season.rewardsByTier) {
    for (const [lane, rewards] of [['free', freeRewards], ['plus', premiumRewards]] as const) {
      const reward = rewards.find((entry) => entry.itemId === itemId);
      if (reward) return { tier, lane, rewards: [reward] };
    }
  }
  return null;
}
