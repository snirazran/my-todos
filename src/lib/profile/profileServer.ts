import connectMongo from '@/lib/mongoose';
import UserModel, { type UserDoc } from '@/lib/models/User';
import TaskModel from '@/lib/models/Task';
import FocusSessionModel from '@/lib/models/FocusSession';
import { adventureTickets } from '@/lib/adventure/adventure';
import { shownBadge } from '@/lib/friends/badge';
import { STICKER_LIFETIME } from '@/lib/friends/gifts';
import { earnedKeepsakes } from '@/lib/friends/pondServer';
import { isKeepsakeId } from '@/lib/friends/social';
import { loadLeapConfig } from '@/lib/leap/config';
import { readLeapState } from '@/lib/leap/state';
import { readPlusEarned } from '@/lib/plus/earned';
import { activeTracks, loadMilestoneConfig, readMilestoneClaims } from '@/lib/quests/milestonesServer';
import { rarityRank, type ItemDef } from '@/lib/skins/catalog';
import { getCachedCatalog } from '@/lib/skins/getCatalog';
import { getZonedToday, getZonedYMD } from '@/lib/utils';
import { normalizeWeekStart } from '@/lib/weekStart';
import {
  buildPondStory,
  missingFromBook,
  readStickerBook,
  type DayCount,
  type ProfileStory,
  type ShowcaseItem,
} from './profile';

const SHOWCASE_SIZE = 3;
const FAVORITE_MIN_WEARS = 3;

const FIELDS = [
  'createdAt premiumUntil plusEarned tags weekStartsOn frogTraits adventureBook quests.leap',
  'wardrobe.inventory wardrobe.inventoryHistory styleShuffle.equipCounts',
  'milestones social.pinnedBadgeId social.pinnedKeepsakeId',
  '+pondStickers +stickerBook',
].join(' ');

type TaskTotals = {
  days: { _id: string; tasks: number }[];
  tags: { _id: string; tasks: number }[];
};

async function taskTotals(userId: string): Promise<TaskTotals> {
  const [totals] = await TaskModel.aggregate<TaskTotals>([
    { $match: { userId, isTutorial: { $ne: true }, 'completedDates.0': { $exists: true } } },
    { $project: { _id: 0, completedDates: 1, tags: 1 } },
    {
      $facet: {
        days: [
          { $unwind: '$completedDates' },
          { $group: { _id: '$completedDates', tasks: { $sum: 1 } } },
        ],
        tags: [
          { $unwind: '$tags' },
          { $group: { _id: '$tags', tasks: { $sum: { $size: '$completedDates' } } } },
          { $sort: { tasks: -1, _id: 1 } },
        ],
      },
    },
  ]);
  return totals ?? { days: [], tags: [] };
}

function focusByDay(userId: string) {
  return FocusSessionModel.aggregate<{ _id: string; seconds: number }>([
    { $match: { userId } },
    { $group: { _id: '$date', seconds: { $sum: '$focusSeconds' } } },
    { $match: { seconds: { $gte: 60 } } },
  ]);
}

function showcase(user: UserDoc, catalog: readonly ItemDef[]) {
  const inventory = user.wardrobe?.inventory ?? {};
  const history = user.wardrobe?.inventoryHistory ?? {};
  const wears = user.styleShuffle?.equipCounts ?? {};
  const owned = catalog.filter((item) => item.slot !== 'container' && (inventory[item.id] ?? 0) > 0);
  const favorite = owned.reduce<ItemDef | null>(
    (top, item) =>
      (wears[item.id] ?? 0) >= FAVORITE_MIN_WEARS && (wears[item.id] ?? 0) > (top ? wears[top.id] ?? 0 : 0)
        ? item
        : top,
    null,
  );
  const rarest = owned
    .filter((item) => item !== favorite)
    .sort(
      (a, b) =>
        rarityRank[b.rarity] - rarityRank[a.rarity] ||
        String(history[b.id] ?? '').localeCompare(String(history[a.id] ?? '')),
    );
  const items = (favorite ? [favorite, ...rarest] : rarest).slice(0, SHOWCASE_SIZE);
  return {
    owned: owned.length,
    showcase: items.map(({ id, name, slot, rarity, riveIndex }): ShowcaseItem => ({
      id,
      name,
      slot,
      rarity,
      riveIndex,
      ...(id === favorite?.id ? { favorite: true } : {}),
    })),
  };
}

async function collectedStickers(user: UserDoc) {
  const missing = missingFromBook(user.pondStickers ?? [], user.stickerBook, STICKER_LIFETIME);
  await Promise.all(
    Object.entries(missing).map(([id, entry]) =>
      UserModel.updateOne(
        { _id: user._id, [`stickerBook.${id}`]: { $exists: false } },
        { $set: { [`stickerBook.${id}`]: entry } },
      ),
    ),
  ).catch((error) => console.error('Error saving stickers to the album:', error));
  return readStickerBook({ ...missing, ...(user.stickerBook ?? {}) });
}

async function bestLeague(user: UserDoc): Promise<ProfileStory['bestLeague']> {
  const leap = readLeapState(user);
  if (!leap) return null;
  const { leagues } = await loadLeapConfig();
  const index = Math.min(Math.max(leap.bestLeague, leap.league), leagues.length - 1);
  return leagues[index] ? { index, label: leagues[index].label } : null;
}

export async function loadProfileStory(userId: string, timezone: string): Promise<ProfileStory | null> {
  await connectMongo();
  const [user, totals, focus, catalog, milestones] = await Promise.all([
    UserModel.findById(userId).select(FIELDS).lean<UserDoc>(),
    taskTotals(userId),
    focusByDay(userId),
    getCachedCatalog(),
    loadMilestoneConfig(),
  ]);
  if (!user) return null;

  const today = getZonedToday(timezone);
  const days = new Map<string, DayCount>();
  totals.days.forEach(({ _id, tasks }) => days.set(_id, { date: _id, tasks, focusSeconds: 0 }));
  focus.forEach(({ _id, seconds }) => {
    const day = days.get(_id) ?? { date: _id, tasks: 0, focusSeconds: 0 };
    days.set(_id, { ...day, focusSeconds: seconds });
  });

  const names = new Map((user.tags ?? []).map((tag) => [tag.id, tag]));
  const top = totals.tags.find(({ _id }) => names.has(_id));
  const tag = top && names.get(top._id);
  const [stickers, league, memories] = await Promise.all([collectedStickers(user), bestLeague(user), earnedKeepsakes(userId)]);
  const earned = readPlusEarned(user.plusEarned);
  const pinnedMemory = user.social?.pinnedKeepsakeId;
  const plus = new Date(user.premiumUntil ?? 0).getTime() > Date.now();

  return {
    today,
    pond: buildPondStory({
      days: Array.from(days.values()),
      joined: getZonedYMD(new Date(user.createdAt), timezone),
      today,
      weekStartsOn: normalizeWeekStart(user.weekStartsOn),
    }),
    topTag: tag ? { name: tag.name, color: tag.color, tasks: top.tasks } : null,
    bestLeague: league,
    tickets: adventureTickets(user.adventureBook),
    storiesHeard: Math.max(0, Math.floor(Number(user.adventureBook?.story?.next) || 0)),
    stickers,
    memories,
    badge: shownBadge(activeTracks(milestones), readMilestoneClaims(user), user.social?.pinnedBadgeId),
    memoryId: isKeepsakeId(pinnedMemory) ? pinnedMemory : null,
    traits: user.frogTraits ?? {},
    closet: showcase(user, catalog),
    plusEarned:
      plus && (earned.flies > 0 || earned.rareItems > 0)
        ? { flies: earned.flies, rareItems: earned.rareItems }
        : null,
  };
}
