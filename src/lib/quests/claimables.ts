import type { QuestReward, QuestRewards } from './types';

export type Claimable = {
  id: string;
  reward?: QuestReward;
  rewards?: QuestRewards;
} & (
  | { kind: 'objective'; questId: string; objectiveId: string; placement: 'daily'; objectiveLabel: string }
  | { kind: 'milestone'; trackId: string; label: string }
  | { kind: 'season'; seasonId: string; seasonName: string; tier: number; tierCount: number }
  | { kind: 'sweep'; sweepTier: 'standard' | 'golden'; sweepMega: boolean; sweepPendingRolls: number }
  | { kind: 'moveToWeb' }
);

// A single season button collects multiple tiers. Sweep rolls are collected one at a time.
export function countClaimableRewards(items: Claimable[]) {
  return items.reduce((total, item) => {
    if (item.kind === 'season') return total + item.tierCount;
    if (item.kind === 'sweep') return total + item.sweepPendingRolls;
    return total + 1;
  }, 0);
}

export function questClaimRequest(item: Claimable) {
  switch (item.kind) {
    case 'objective':
      return {
        path: 'claim-objective',
        label: item.objectiveLabel,
        params: { questId: item.questId, objectiveId: item.objectiveId },
      };
    case 'milestone':
      return { path: 'milestones/claim', label: item.label, params: { trackId: item.trackId } };
    case 'season':
      return { path: 'season/claim', label: item.seasonName, params: { seasonId: item.seasonId } };
    case 'sweep':
      return { path: 'streak/claim', label: 'Daily quest prize', params: {} };
    case 'moveToWeb':
      return { path: 'move-to-web/claim', label: 'Try Frogress on the web', params: {} };
  }
}
