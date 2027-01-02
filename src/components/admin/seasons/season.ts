import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { defaultSeasonName } from '@/lib/quests/seasonCalendar';
import {
  buildSeasonPassLadder,
  SEASON_GIFT_ID,
  SEASON_GIFT_NAME,
  SEASON_ITEM_TIERS,
  SEASON_PACK_IDS,
  seasonPlusItemIds,
  seasonSetFromPlusTiers,
  type QuestSeasonTierReward,
  type SeasonPassConfig,
  type SeasonPlusTiers,
  type SeasonSkinIds,
  type SeasonSlotRarities,
} from '@/lib/quests/seasonLadder';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import type { SeasonPalette } from '@/lib/seasonPaletteCore';
import type { AvailabilityWindow, PuzzleTagged } from '@/lib/skins/availability';
import type { WardrobeSlot } from '@/lib/skins/catalog';

export type SizeKey = 'mobile' | 'tablet' | 'web' | 'webLarge';
export type SeasonImages = Record<SizeKey, string>;
export type SeasonFocus = { x: number; y: number };

export type AdminSeason = SeasonPassConfig & {
  id: string;
  monthKey: string | null;
  name: string;
  images: SeasonImages;
  focus: SeasonFocus | null;
  palette: SeasonPalette | null;
  paletteSeed: string | null;
  heroItemId: string | null;
  startsAt: string;
  endsAt: string;
  skinIds: SeasonSkinIds;
  plusTiers?: SeasonPlusTiers | null;
  set?: { ids: string[]; heroId: string | null } | null;
  tierRewards: QuestSeasonTierReward[];
  isActive: boolean;
};

export type AdminTemplate = SeasonPassConfig & {
  slotRarities: SeasonSlotRarities;
  skinPool: WardrobeSlot[];
};

export type CalendarPayload = {
  seasons: AdminSeason[];
  template: AdminTemplate;
  itemMonths: Record<string, string>;
  itemWindows?: Record<string, AvailabilityWindow & PuzzleTagged>;
  now: string;
};

export type PlusPlan = {
  tiers: SeasonPlusTiers;
  heroId: string | null;
  exclusive: boolean;
};

export type RewardCatalog = Record<string, QuestRewardCatalogItem>;
export type SeasonStatus = 'live' | 'upcoming' | 'ended';

const DAY_MS = 86_400_000;

export function withSeasonGift(catalog: RewardCatalog): RewardCatalog {
  return {
    ...catalog,
    [SEASON_GIFT_ID]: { id: SEASON_GIFT_ID, name: SEASON_GIFT_NAME, slot: 'container', rarity: 'rare', riveIndex: 1 },
  };
}

export function seasonStatus(season: AdminSeason, now: number): SeasonStatus {
  if (new Date(season.startsAt).getTime() > now) return 'upcoming';
  if (new Date(season.endsAt).getTime() > now) return 'live';
  return 'ended';
}

export function coverOf(images?: SeasonImages | null) {
  return images ? images.web || images.webLarge || images.tablet || images.mobile || '' : '';
}

export function formatDay(iso: string | number, utc: boolean) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(utc ? { timeZone: 'UTC' } : {}),
  });
}

export function dateRange(season: AdminSeason) {
  const utc = !!season.monthKey;
  return `${formatDay(season.startsAt, utc)} – ${formatDay(new Date(season.endsAt).getTime() - 1, utc)}`;
}

export function countdown(season: AdminSeason, status: SeasonStatus, now: number) {
  const days = Math.ceil((new Date(status === 'upcoming' ? season.startsAt : season.endsAt).getTime() - now) / DAY_MS);
  const count = `${days} day${days === 1 ? '' : 's'}`;
  if (status === 'upcoming') return `Starts in ${count}`;
  if (status === 'live') return `Live, ${count} left`;
  return `Ended ${formatDay(season.endsAt, !!season.monthKey)}`;
}

export function planOf(season: AdminSeason, itemMonths: Record<string, string>, live: boolean): PlusPlan {
  const tiers: SeasonPlusTiers = { ...season.plusTiers };
  if (!season.plusTiers) {
    const spare: string[] = [];
    for (const entry of season.tierRewards) {
      const ids = entry.premiumRewards.flatMap((reward) => (reward.type === 'ITEM' && reward.itemId ? [reward.itemId] : []));
      if (ids.length > 0) tiers[entry.tier] = ids[0];
      spare.push(...ids.slice(1));
    }
    for (let tier = 1; tier <= season.tierCount && spare.length > 0; tier += 1) {
      if (!tiers[tier]) tiers[tier] = spare.shift()!;
    }
  }
  const ids = seasonPlusItemIds(tiers);
  const month = season.monthKey ?? '';
  const tagged = ids.some((id) => itemMonths[id] === month) && ids.every((id) => (itemMonths[id] ?? '') >= month);
  return {
    tiers,
    heroId: season.set?.heroId ?? null,
    exclusive: !!month && (tagged || (!season.plusTiers && !live)),
  };
}

export function withPlan(season: AdminSeason, plan: PlusPlan): AdminSeason {
  return {
    ...season,
    plusTiers: plan.tiers,
    set: seasonSetFromPlusTiers(plan.tiers, season.tierCount, plan.heroId),
    tierRewards: buildSeasonPassLadder(season.tierCount, {}, null, plan.tiers),
  };
}

export function usualPacks(tierCount: number) {
  return buildSeasonPassLadder(tierCount, {}, null, {}).map((entry) => entry.premiumRewards[0].itemId!);
}

export const isPack = (id: string | undefined) => !!id && SEASON_PACK_IDS.includes(id);

export function placeOnTier(plan: PlusPlan, tier: number, id: string, usual: string[]): PlusPlan {
  const tiers = { ...plan.tiers };
  const before = tiers[tier];
  const from = isPack(id) ? undefined : Object.keys(tiers).find((key) => tiers[key] === id);
  if (from) {
    if (before) tiers[from] = before;
    else delete tiers[from];
  }
  tiers[tier] = id;
  return tidy({ ...plan, tiers }, usual);
}

export function swapTiers(plan: PlusPlan, from: number, to: number, usual: string[]): PlusPlan {
  const { [from]: mine, [to]: theirs, ...rest } = plan.tiers;
  const tiers: SeasonPlusTiers = { ...rest };
  if (!mine && !theirs) Object.assign(tiers, { [from]: usual[to - 1], [to]: usual[from - 1] });
  if (theirs) tiers[from] = theirs;
  if (mine) tiers[to] = mine;
  return tidy({ ...plan, tiers }, usual);
}

export function clearTier(plan: PlusPlan, tier: number, usual: string[]): PlusPlan {
  const { [tier]: _, ...tiers } = plan.tiers;
  return tidy({ ...plan, tiers }, usual);
}

export function tidy(plan: PlusPlan, usual: string[]): PlusPlan {
  const tiers = Object.fromEntries(Object.entries(plan.tiers).filter(([tier, id]) => id !== usual[Number(tier) - 1]));
  const ids = seasonPlusItemIds(tiers);
  return { ...plan, tiers, heroId: plan.heroId && ids.includes(plan.heroId) ? plan.heroId : (ids[ids.length - 1] ?? null) };
}

export const samePlan = (a: PlusPlan, b: PlusPlan) =>
  a.heroId === b.heroId &&
  a.exclusive === b.exclusive &&
  Object.keys(a.tiers).length === Object.keys(b.tiers).length &&
  Object.entries(a.tiers).every(([tier, id]) => b.tiers[tier] === id);

export const nextEmptyTier = (plan: PlusPlan, after: number, tierCount: number) => {
  const last = Math.min(SEASON_ITEM_TIERS, tierCount);
  return Array.from({ length: last }, (_, index) => ((after + index) % last) + 1).find((tier) => !plan.tiers[tier]) ?? null;
};

export function seasonItemIds(season: AdminSeason) {
  if (season.set?.ids.length) return season.set.ids;
  const ids = season.tierRewards.flatMap((entry) =>
    [...entry.freeRewards, ...entry.premiumRewards].flatMap((reward) =>
      reward.type === 'ITEM' && reward.itemId ? [reward.itemId] : [],
    ),
  );
  return Array.from(new Set(ids));
}

export function missingParts(season: AdminSeason | undefined): Array<'picture' | 'items'> {
  if (!season) return ['picture'];
  return [
    ...(coverOf(season.images) ? [] : ['picture' as const]),
    ...(seasonItemIds(season).length >= 2 ? [] : ['items' as const]),
  ];
}

export function hasDefaultName(season: AdminSeason) {
  return !!season.monthKey && season.name === defaultSeasonName(season.monthKey);
}

export function previewSeason(
  season: AdminSeason,
  draft: { name: string; images: SeasonImages; focus: SeasonFocus | null; palette: SeasonPalette | null },
): QuestSeasonView {
  const tier = Math.min(4, Math.max(1, season.tierCount - 1));
  const done = Array.from({ length: tier }, (_, index) => index + 1);
  const dailyTaskGoal = season.tasksPerStep * season.maxStepsPerDay;
  return {
    ...season,
    ...draft,
    endsAt: new Date(Date.now() + 26 * DAY_MS).toISOString(),
    graceEndsAt: new Date(Date.now() + 29 * DAY_MS).toISOString(),
    ended: false,
    tier,
    reachableTier: season.tierCount,
    steps: tier * season.stepsPerTier,
    stepsIntoTier: 0,
    tasksToday: Math.max(0, dailyTaskGoal - 1),
    stepsToday: 0,
    dailyTaskGoal,
    flyBalance: 0,
    purchasedTiers: 0,
    isPremium: false,
    claimedFreeTiers: done,
    claimedPlusTiers: [],
    claimableFreeTiers: [],
    claimablePlusTiers: [],
    claimableCount: 0,
    claimable: false,
    rewardsByTier: season.tierRewards.filter((entry) => entry.tier <= season.tierCount),
    set: season.set ? { ...season.set, ownedIds: [] } : null,
  };
}
