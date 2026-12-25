import { RewardTile, rewardLabel, sortStreakPrizes, type QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { FlyMark } from '@/components/ui/FlyAmount';
import { hasRewardQuantityBadge } from '@/lib/quests/rewardQuantity';
import type { QuestReward } from '@/lib/quests/types';
import { cn } from '@/lib/utils';
import styles from './QuestPage.module.css';

type Catalog = Record<string, QuestRewardCatalogItem>;

const BARE = 'border-0 bg-transparent from-transparent to-transparent bg-none shadow-none';

export function QuestPrizeChip({ rewards, catalog, isPremium, title, onOpen, small = false }: {
  rewards: QuestReward[];
  catalog: Catalog;
  isPremium: boolean;
  title: string;
  onOpen: (from: Element) => void;
  small?: boolean;
}) {
  const [reward] = sortStreakPrizes(rewards, catalog);
  if (!reward) return null;
  const names = rewards.map((entry) => rewardLabel(entry, catalog, isPremium)).join(', ');
  const flies = reward.type === 'FLIES';
  return (
    <button
      type="button"
      onClick={(event) => onOpen(event.currentTarget)}
      aria-label={`See rewards for ${title}, ${names}`}
      data-fly-source={flies ? '' : undefined}
      className={cn('-my-2.5 inline-flex h-11 shrink-0 touch-manipulation items-center gap-0.5 rounded-xl text-[15px] font-black tabular-nums text-foreground transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', small && 'text-[14px]')}
    >
      {flies
        ? <FlyMark size={small ? 24 : 30} />
        : <RewardTile reward={reward} rewardCatalog={catalog} isPremium={isPremium} paused still hideBadge className={cn('size-9', BARE)} />}
      {(flies || hasRewardQuantityBadge(reward)) && <span>{flies ? rewardLabel(reward, catalog, isPremium).split(' ')[0] : `×${Math.max(1, reward.amount ?? 1)}`}</span>}
      {rewards.length > 1 && <span className="text-[13px] text-muted-foreground">+{rewards.length - 1}</span>}
    </button>
  );
}

export function QuestPrizeTile({ rewards, catalog, isPremium, title, onOpen }: {
  rewards: QuestReward[];
  catalog: Catalog;
  isPremium: boolean;
  title: string;
  onOpen: (from: Element) => void;
}) {
  const [reward] = sortStreakPrizes(rewards, catalog);
  const amount = Math.max(1, reward.amount ?? 1);
  return (
    <button
      type="button"
      onClick={(event) => onOpen(event.currentTarget)}
      aria-label={`See rewards for ${title}, ${rewards.map((entry) => rewardLabel(entry, catalog, isPremium)).join(', ')}`}
      className={cn('relative grid h-[66px] w-[54px] shrink-0 touch-manipulation place-items-center rounded-[16px] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary narrow:w-12', styles.burst)}
    >
      <RewardTile
        reward={reward}
        rewardCatalog={catalog}
        isPremium={isPremium}
        paused
        still
        hideBadge
        flySize={44}
        className={cn(reward.type === 'BOX' ? 'h-[60px] w-12' : 'size-[62px]', BARE)}
      />
      {amount > 1 && (
        <span className="absolute -bottom-1 -right-1 rounded-lg bg-white px-1.5 py-0.5 text-[12px] font-black leading-none text-[#2b4a22] shadow-[0_1.5px_0_rgba(20,40,20,0.2)]">×{amount}</span>
      )}
    </button>
  );
}
