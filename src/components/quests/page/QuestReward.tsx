import { RewardTile, rewardLabel, sortStreakPrizes, type QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { hasItemArt } from '@/components/ui/skins/ItemArt';
import { ITEM_ART_DROP } from '@/lib/skins/itemArt.generated';
import type { QuestReward } from '@/lib/quests/types';
import { cn } from '@/lib/utils';
import styles from './QuestPage.module.css';

type Catalog = Record<string, QuestRewardCatalogItem>;

const ART_SHARE = 0.84;
const BARE = 'border-0 bg-transparent from-transparent to-transparent bg-none shadow-none';

export function QuestPrizeTile({ rewards, catalog, isPremium, title, onOpen }: {
  rewards: QuestReward[];
  catalog: Catalog;
  isPremium: boolean;
  title: string;
  onOpen: (from: Element) => void;
}) {
  const [reward] = sortStreakPrizes(rewards, catalog);
  const amount = Math.max(1, reward.amount ?? 1);
  const item = catalog[reward.itemId ?? reward.backgroundId ?? ''];
  const drop = (item && ITEM_ART_DROP[`${item.slot}:${item.riveIndex}`]) ?? 0;
  const wearable = item && hasItemArt(item);
  return (
    <button
      type="button"
      onClick={(event) => onOpen(event.currentTarget)}
      aria-label={`See rewards for ${title}, ${rewards.map((entry) => rewardLabel(entry, catalog, isPremium)).join(', ')}`}
      className={cn('relative size-[54px] shrink-0 touch-manipulation rounded-[16px] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary narrow:size-12', styles.burst)}
    >
      <span className="absolute inset-0 grid place-items-center" style={wearable ? { transform: `scale(1.15) translateY(${-drop * ART_SHARE}%)` } : undefined}>
        <RewardTile
          reward={reward}
          rewardCatalog={catalog}
          isPremium={isPremium}
          paused
          still
          hideBadge
          flySize={42}
          className={cn(reward.type === 'BOX' ? 'size-[92%]' : 'size-full', BARE)}
        />
      </span>
      {amount > 1 && (
        <span className="absolute -bottom-1 -right-1 rounded-lg bg-white px-1.5 py-0.5 text-[12px] font-black leading-none text-[#2b4a22] shadow-[0_1.5px_0_rgba(20,40,20,0.2)]">×{amount}</span>
      )}
    </button>
  );
}
