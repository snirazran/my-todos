import { prizeFor, type Prize, type PrizeItem } from '@/lib/plus/rewards';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import { rarityRank, type Rarity } from '@/lib/skins/catalog';

const FETCH_LIMIT_MS = 3_000;
const SHOWN_PRIZES = 5;

export type SeasonOffer = {
  id: string;
  kind: 'active' | 'grace';
  name: string;
  count: number;
  prizes: Prize[];
};

type Catalog = Record<string, PrizeItem & { rarity?: Rarity }>;
type SeasonData = {
  activeSeason?: QuestSeasonView | null;
  graceSeason?: QuestSeasonView | null;
  rewardCatalog?: Catalog;
};

function offerFrom(
  season: QuestSeasonView | null | undefined,
  kind: SeasonOffer['kind'],
  catalog: Catalog,
): SeasonOffer | null {
  if (!season?.isPremium || !season.claimablePlusTiers.length) return null;
  const free = new Set(season.claimableFreeTiers);
  const plus = new Set(season.claimablePlusTiers);
  const plusRewards = season.rewardsByTier
    .filter(({ tier }) => plus.has(tier))
    .flatMap(({ premiumRewards }) => premiumRewards);
  const rewards = season.rewardsByTier
    .filter(({ tier }) => free.has(tier))
    .flatMap(({ freeRewards }) => freeRewards)
    .concat(plusRewards);
  const rank = ({ reward }: Prize) => {
    const rarity = reward.type === 'ITEM' && reward.itemId ? catalog[reward.itemId]?.rarity : undefined;
    return (reward.type === 'ITEM' ? 10 : 0) + (rarity ? rarityRank[rarity] : 0);
  };
  const seen = new Set<string>();
  const prizes = plusRewards
    .map((reward) => prizeFor(reward, catalog))
    .sort((a, b) => rank(b) - rank(a))
    .filter(({ reward, item }) => {
      const key = item ? `${item.slot}-${item.riveIndex}` : reward.type;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, SHOWN_PRIZES);
  return { id: season.id, kind, name: season.name, count: rewards.length, prizes };
}

export function readySeasonOffer(data: SeasonData | null | undefined): SeasonOffer | null {
  const catalog = data?.rewardCatalog ?? {};
  return offerFrom(data?.activeSeason, 'active', catalog) ?? offerFrom(data?.graceSeason, 'grace', catalog);
}

export async function fetchSeasonOffer(): Promise<SeasonOffer | null> {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  try {
    const res = await fetch(`/api/quests?timezone=${encodeURIComponent(timezone)}`, {
      signal: AbortSignal.timeout(FETCH_LIMIT_MS),
    });
    return res.ok ? readySeasonOffer(await res.json()) : null;
  } catch {
    return null;
  }
}
