import FriendRequestModel from '@/lib/models/FriendRequest';
import LeapWeekModel from '@/lib/models/LeapWeek';
import UserModel from '@/lib/models/User';
import { sanitizeFlyGameName } from '@/lib/flyGame';
import { loadLeapConfig } from '@/lib/leap/config';
import { previousDayKey } from '@/lib/quests/streak';
import { normalizeRoomLook } from '@/lib/room/catalog';
import { readShieldState } from '@/lib/shields/engine';
import { buildById, getCachedCatalog } from '@/lib/skins/getCatalog';
import { computeGap, readLoginStreakState } from '@/lib/streak/loginStreak';
import { shiftYMD } from '@/lib/weekStart';
import { areFriends } from './code';
import { equippedToIndices, equippedToItems } from './indices';
import { REQUEST_REST_DAYS, type FrogProfile, type FrogRelation } from './profile';

export function aliveStreak(user: unknown, today: string): { count: number; today: boolean } {
  const state = readLoginStreakState(user);
  const extended = !!state.lastDayKey && state.lastDayKey === today;
  if (state.count <= 0 || !state.lastDayKey) return { count: 0, today: false };
  if (extended || state.lastDayKey === previousDayKey(today)) return { count: state.count, today: extended };
  // A held Lily Pad only ever covers one day, so anything longer is dead.
  return computeGap(state.lastDayKey, today) === 1 && readShieldState(user).count > 0
    ? { count: state.count, today: false }
    : { count: 0, today: false };
}

export function requestResting(fromUserId: string, toUserId: string) {
  return FriendRequestModel.exists({
    fromUserId,
    toUserId,
    status: 'declined',
    respondedAt: { $gt: new Date(Date.now() - REQUEST_REST_DAYS * 86_400_000) },
  });
}

async function relationOf(me: string, other: string): Promise<FrogRelation> {
  const pending = (fromUserId: string, toUserId: string) =>
    FriendRequestModel.exists({ fromUserId, toUserId, status: 'pending' });
  const [friends, incoming, sent, resting] = await Promise.all([
    areFriends(me, other), pending(other, me), pending(me, other), requestResting(me, other),
  ]);
  if (friends) return 'friend';
  if (incoming) return 'incoming';
  return sent || resting ? 'sent' : 'none';
}

async function leagueOf(userId: string, today: string) {
  const [week, config] = await Promise.all([
    LeapWeekModel.findOne({ userId, weekKey: { $gt: shiftYMD(today, -7) } })
      .sort({ weekKey: -1 }).select('league').lean<{ league?: number }>(),
    loadLeapConfig(),
  ]);
  if (!week) return null;
  return config.leagues[Math.max(0, Math.floor(Number(week.league) || 0))]?.label ?? null;
}

export async function loadFrogProfile(me: string, userId: string, today: string): Promise<FrogProfile | null> {
  const [user, relation, league, catalog] = await Promise.all([
    UserModel.findById(userId)
      .select('frogName premiumUntil room.look quests.loginStreak quests.shields wardrobe.equipped')
      .lean(),
    relationOf(me, userId),
    leagueOf(userId, today),
    getCachedCatalog(),
  ]);
  if (!user) return null;
  const byId = buildById(catalog);
  return {
    userId,
    relation,
    league,
    frogName: sanitizeFlyGameName(user.frogName ?? 'Frog'),
    indices: equippedToIndices(user.wardrobe?.equipped, byId),
    equippedItems: equippedToItems(user.wardrobe?.equipped, byId),
    roomLook: user.room?.look ? normalizeRoomLook(user.room.look) : null,
    streak: aliveStreak(user, today).count,
    premium: !!user.premiumUntil && new Date(user.premiumUntil) > new Date(),
  };
}
