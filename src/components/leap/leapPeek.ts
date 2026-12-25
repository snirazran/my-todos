import { peekEntries, type PeekCatalog, type PeekEntry, type PeekItem } from '@/components/ui/win/prizePeek';
import type { BonusReward, LeapView } from '@/lib/leap/types';
import { leagueLocked, leapPlusChestWaiting, tasksWord } from './leapCopy';

type Lane = 'free' | 'plus';
type Actions = { onUpgrade?: () => void; onOpen?: () => void };

function rarityPool(view: LeapView, reward: BonusReward): PeekItem[] {
  if (reward.type !== 'RARITY_ITEM') return [];
  const catalog = view.rewardCatalog as PeekCatalog;
  return (view.rarityPreview?.[reward.rarity] ?? []).flatMap(({ id }) => (catalog[id] ? [{ ...catalog[id], id }] : []));
}

export function leapPeek(view: LeapView, league: number, lane: Lane, rewards: BonusReward[], { onUpgrade, onOpen }: Actions = {}): PeekEntry[] {
  const { chest, hops } = view.week;
  const entry = view.leagues[league];
  const current = league === chest.league;
  const claimed = current && (lane === 'plus' ? chest.plusClaimed : chest.claimed);
  const landed = current && chest.landed;
  const goal = entry ? `Finish ${tasksWord(entry.taskGoal)} a week` : 'Reach your weekly goal';
  const progress = current && entry ? { have: hops, total: entry.taskGoal } : undefined;
  const tag = lane === 'plus' ? 'Plus' : undefined;
  return peekEntries(
    rewards,
    view.rewardCatalog as PeekCatalog,
    (_, word) => {
      if (claimed) return { tag, status: 'won', how: 'You opened this week’s gift' };
      if (lane === 'plus' && !view.isPremium) {
        const waiting = current && leapPlusChestWaiting(view);
        return {
          tag,
          status: 'plus',
          how: waiting ? `You already reached the goal. ${word === 'it' ? 'It’s' : 'They’re'} waiting for you.` : `${goal} with Plus to win ${word}`,
          progress: waiting ? undefined : progress,
          upgrade: onUpgrade && { title: waiting ? 'Open it with Plus' : 'Get it with Plus', run: onUpgrade },
        };
      }
      if (landed) return { tag, status: 'ready', how: 'You reached your weekly goal', action: onOpen && { label: 'Open your gift', run: onOpen } };
      if (entry && leagueLocked(view, league)) return { tag, status: 'win', how: `Reach ${entry.label}, then finish ${tasksWord(entry.taskGoal)} a week` };
      return { tag, status: 'win', how: `${goal} to win ${word}`, progress };
    },
    (reward) => rarityPool(view, reward),
  );
}
