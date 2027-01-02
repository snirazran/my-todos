import QuestSeasonModel, { type QuestSeasonDoc } from '@/lib/models/QuestSeason';
import { normalizeSeasonSet } from '@/lib/quests/seasonLadder';
import CatalogItemModel from '@/lib/models/CatalogItem';
import { packName } from '@/lib/packs/names';
import { getZonedYMD } from '@/lib/utils';
import { nextPreviewPrize, previewRows, type PrizeItem } from '@/lib/plus/rewards';
import {
  accrueSeasonSteps, findRunningSeason, getUserQuestSeasonState, readSeasonPassConfig,
  readSeasonTierRewards, reachableSeasonTier, seasonTierFromSteps, tasksCompletedToday,
} from '@/lib/quests/seasons';

export type SeasonSetSummary = {
  seasonId: string;
  name: string;
  image: string | null;
  ids: string[];
};

const MAX_SETS = 24;

export async function loadSeasonSetSummaries(now: Date = new Date()): Promise<SeasonSetSummary[]> {
  try {
    const seasons = await QuestSeasonModel.find(
      { startsAt: { $lte: now }, 'seasonSet.ids.1': { $exists: true } },
      { seasonId: 1, name: 1, images: 1, seasonSet: 1, startsAt: 1 },
    )
      .sort({ startsAt: -1 })
      .limit(MAX_SETS)
      .lean<QuestSeasonDoc[]>();
    return seasons.flatMap((season) => {
      const set = normalizeSeasonSet(season.seasonSet);
      if (!set) return [];
      const images = season.images;
      return [
        {
          seasonId: season.seasonId,
          name: season.name,
          image: images?.web || images?.webLarge || images?.tablet || images?.mobile || null,
          ids: set.ids,
        },
      ];
    });
  } catch {
    return [];
  }
}

export type SeasonSetProgress = { name: string; total: number; have: number };

export async function loadPreviewSeason(
  user: { wardrobe?: { inventory?: Record<string, number> } } | null,
  timezone: string,
  now: Date = new Date(),
) {
  let seasonSet: SeasonSetProgress | null = null;
  try {
    const season = await findRunningSeason(now);
    if (!user || !season) return { seasonSet };
    const set = normalizeSeasonSet(season.seasonSet);
    const owned = user.wardrobe?.inventory ?? {};
    if (set) seasonSet = {
      name: season.name,
      total: set.ids.length,
      have: set.ids.filter((id) => (owned[id] ?? 0) > 0).length,
    };
    // Project today's progress without banking it or creating catalog entries.
    const config = readSeasonPassConfig(season);
    const todayKey = getZonedYMD(now, timezone);
    const { state } = accrueSeasonSteps({
      state: getUserQuestSeasonState(user, season.seasonId, config.tierCount),
      config, todayKey, tasksToday: tasksCompletedToday(user, todayKey), seasonRunning: true,
    });
    const reachableTier = reachableSeasonTier(state, config, season.endsAt, now, timezone);
    const pass = {
      name: season.name, images: season.images, tier: seasonTierFromSteps(state.steps, config), tierCount: config.tierCount,
      claimedPlusTiers: state.claimedPlusTiers, rewardsByTier: readSeasonTierRewards(season),
      reachableTier, ended: false, steps: state.steps, stepsPerTier: config.stepsPerTier,
    };
    const rows = previewRows(pass);
    if (!rows.some((row) => row.premiumRewards.some(({ itemId }) => itemId && !owned[itemId]))) return { seasonSet };
    // Resolve both lanes once so switching tiers never needs a network request.
    const ids = new Set(rows.flatMap((row) => [...row.freeRewards, ...row.premiumRewards])
      .flatMap((reward) => reward.itemId ? [reward.itemId] : []));
    const items = await CatalogItemModel.find(
      { id: { $in: Array.from(ids) }, hidden: { $ne: true } },
      { id: 1, name: 1, slot: 1, riveIndex: 1, _id: 0 },
    ).lean<Array<PrizeItem & { id: string }>>();
    const nextPrize = nextPreviewPrize(pass, Object.fromEntries(items.map((item) => [item.id, { ...item, name: packName(item) }])), owned);
    return { seasonSet, nextPrize };
  } catch {
    return { seasonSet };
  }
}
