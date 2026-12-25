import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { defaultSeasonName } from '@/lib/quests/seasonCalendar';
import {
  SEASON_GIFT_ID,
  SEASON_GIFT_NAME,
  SEASON_SKIN_SLOTS,
  type QuestSeasonTierReward,
  type SeasonPassConfig,
  type SeasonSkinIds,
  type SeasonSkinSlot,
  type SeasonSlotRarities,
} from '@/lib/quests/seasonLadder';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import type { SeasonPalette } from '@/lib/seasonPaletteCore';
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
  now: string;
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

export function ownItems(season: AdminSeason, itemMonths: Record<string, string>) {
  const tagged = season.monthKey ? Object.keys(itemMonths).filter((id) => itemMonths[id] === season.monthKey) : [];
  return tagged.length >= 2 ? tagged : null;
}

export function slotOf(season: AdminSeason, itemId: string): SeasonSkinSlot | null {
  return SEASON_SKIN_SLOTS.find((slot) => season.skinIds[slot.key] === itemId)?.key ?? null;
}

export function dayOf(season: AdminSeason, itemId: string) {
  return season.tierRewards.find((entry) =>
    [...entry.freeRewards, ...entry.premiumRewards].some((reward) => reward.type === 'ITEM' && reward.itemId === itemId),
  )?.tier ?? null;
}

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
