import TaskBondModel, { type TaskBondDoc } from '@/lib/models/TaskBond';
import type { FriendshipDoc } from '@/lib/models/Friendship';
import PondFocusRoomModel from '@/lib/models/PondFocusRoom';
import PondKeepsakeModel from '@/lib/models/PondKeepsake';
import FocusSessionModel from '@/lib/models/FocusSession';
import UserModel from '@/lib/models/User';
import { equippedToIndices } from './indices';
import { buildById, getCachedCatalog } from '@/lib/skins/getCatalog';
import {
  isKeepsakeId, KEEPSAKES, keepsakeProgress, partyKeepsake, sharedOccurrences, sharedFocusOverlapSeconds,
  SHARED_FOCUS_MIN_SECONDS, type EarnedKeepsake, type Keepsake, type KeepsakeCounts, type KeepsakeId, type PondRoom,
} from './social';

const FRESH_MS = 3 * 86_400_000;

type Edge = Pick<FriendshipDoc, 'userA' | 'userB' | 'createdAt' | 'mail'>;
type BondDays = Pick<TaskBondDoc, 'fromUserId' | 'toUserId' | 'completedFrom' | 'completedTo' | 'streak'>;

const otherSide = (bond: Pick<TaskBondDoc, 'fromUserId' | 'toUserId'>, userId: string) =>
  bond.fromUserId === userId ? bond.toUserId : bond.fromUserId;

const sharedCount = (bonds: BondDays[]) =>
  bonds.reduce((sum, bond) => sum + sharedOccurrences(bond.completedFrom, bond.completedTo).length, 0);

export async function awardBuddyKeepsakes(bond: Pick<TaskBondDoc, 'fromUserId' | 'toUserId'>) {
  const { fromUserId, toUserId } = bond;
  const bonds = await TaskBondModel.find({
    $or: [{ fromUserId, toUserId }, { fromUserId: toUserId, toUserId: fromUserId }],
    status: { $in: ['active', 'severed'] },
  }).select('fromUserId toUserId completedFrom completedTo streak').lean();
  const goals = sharedCount(bonds);
  const streak = Math.max(0, ...bonds.map((item) => item.streak?.count ?? 0));
  const unlocked = KEEPSAKES.filter((item) =>
    (item.kind === 'goals' && goals >= item.required) || (item.kind === 'streak' && streak >= item.required));
  if (!unlocked.length) return;
  await PondKeepsakeModel.bulkWrite([fromUserId, toUserId].flatMap((userId) =>
    unlocked.map((item) => ({ updateOne: {
      filter: { userId, keepsakeId: item.id },
      update: { $setOnInsert: { userId, keepsakeId: item.id, earnedAt: new Date(), partnerId: otherSide(bond, userId), unseen: true } },
      upsert: true,
    } }))),
  );
}

async function focusTogether(userId: string) {
  const rooms = await PondFocusRoomModel.find({ 'members.userId': userId, endsAt: { $lte: new Date() }, 'members.1': { $exists: true } }).sort({ endsAt: -1 }).limit(50).lean();
  if (!rooms.length) return { count: 0 };
  const sessionIds = rooms.flatMap((room) => room.members.map((member) => member.sessionId));
  const sessions = await FocusSessionModel.find({ id: { $in: sessionIds }, focusSeconds: { $gte: SHARED_FOCUS_MIN_SECONDS } }).select('userId id').lean();
  const focused = new Set(sessions.map((session) => `${session.userId}:${session.id}`));
  const partners = rooms.flatMap((room) => {
    const mine = room.members.find((member) => member.userId === userId);
    if (!mine || !focused.has(`${userId}:${mine.sessionId}`)) return [];
    const other = room.members.find((member) => member.userId !== userId && focused.has(`${member.userId}:${member.sessionId}`) && sharedFocusOverlapSeconds(mine, member, room.endsAt) >= SHARED_FOCUS_MIN_SECONDS);
    return other ? [other.userId] : [];
  });
  return { count: partners.length, partnerId: partners[0] };
}

const top = (entries: { count: number; partnerId?: string }[]) =>
  entries.reduce((best, entry) => (entry.count > best.count ? entry : best), { count: 0 } as { count: number; partnerId?: string });

function friendshipCounts(userId: string, edges: Edge[]) {
  const people = edges.map((edge) => {
    const partnerId = edge.userA === userId ? edge.userB : edge.userA;
    const received = edge.mail?.received;
    return {
      partnerId,
      days: Math.floor((Date.now() - new Date(edge.createdAt).getTime()) / 86_400_000),
      gifts: received?.[partnerId]?.gifts ?? 0,
      stickers: (received?.[partnerId]?.stickers ?? 0) + (received?.[userId]?.stickers ?? 0),
    };
  });
  const most = (key: 'days' | 'gifts' | 'stickers') => top(people.map((person) => ({ count: person[key], partnerId: person.partnerId })));
  const oldest = Math.min(...edges.map((edge) => new Date(edge.createdAt).getTime()));
  return {
    since: Number.isFinite(oldest) ? oldest : Date.now(),
    counts: { friends: { count: people.length }, days: most('days'), gifts: most('gifts'), stickers: most('stickers') },
  };
}

export async function loadKeepsakes(userId: string, today: string, bonds: TaskBondDoc[], edges: Edge[]): Promise<Keepsake[]> {
  const byPartner = new Map<string, BondDays[]>();
  for (const bond of bonds) {
    const partnerId = otherSide(bond, userId);
    byPartner.set(partnerId, [...(byPartner.get(partnerId) ?? []), bond]);
  }
  const month = today.slice(0, 7);
  const monthlyDays = new Set(bonds.flatMap((bond) => sharedOccurrences(bond.completedFrom, bond.completedTo)).filter((day) => day.startsWith(`${month}-`)));
  const friendships = friendshipCounts(userId, edges);
  const counts: KeepsakeCounts = {
    goals: top(Array.from(byPartner, ([partnerId, list]) => ({ count: sharedCount(list), partnerId }))),
    streak: top(bonds.map((bond) => ({ count: bond.streak?.count ?? 0, partnerId: otherSide(bond, userId) }))),
    focus: await focusTogether(userId),
    party: { count: monthlyDays.size },
    ...friendships.counts,
  };
  const party = partyKeepsake(month);
  const current: Omit<Keepsake, 'earnedAt'>[] = [...KEEPSAKES, party].map((item) => ({ ...item, progress: keepsakeProgress(item, counts) }));
  const reached = current.filter((item) => item.progress >= item.required);
  const reachedAt = (item: Pick<Keepsake, 'kind' | 'required'>) =>
    item.kind === 'days' ? new Date(friendships.since + item.required * 86_400_000) : new Date();
  if (reached.length) await PondKeepsakeModel.bulkWrite(reached.map((item) => ({ updateOne: {
    filter: { userId, keepsakeId: item.id },
    update: { $setOnInsert: { userId, keepsakeId: item.id, earnedAt: reachedAt(item), partnerId: counts[item.kind].partnerId, unseen: true } }, upsert: true,
  } })));
  const earned = await PondKeepsakeModel.find({ userId }).sort({ earnedAt: -1 }).lean();
  const names = await partnerNames(earned);
  const definitions = [
    ...current,
    ...earned.filter((item) => item.keepsakeId.startsWith('pond-party-') && item.keepsakeId !== party.id).map((item) => partyKeepsake(item.keepsakeId.slice(11))),
  ];
  return definitions.map((item) => {
    const award = earned.find((row) => row.keepsakeId === item.id);
    return {
      ...item,
      earnedAt: award?.earnedAt.toISOString() ?? null,
      progress: award ? item.required : item.progress,
      partnerId: award?.partnerId,
      partnerName: award?.partnerId ? names.get(award.partnerId) : undefined,
    };
  });
}

async function partnerNames(earned: { partnerId?: string }[]) {
  const ids = earned.map((item) => item.partnerId).filter((id): id is string => !!id);
  if (!ids.length) return new Map<string, string>();
  const partners = await UserModel.find({ _id: { $in: ids } }).select('name frogName').lean();
  return new Map(partners.map((partner) => [partner._id, partner.name || partner.frogName || 'Friend']));
}

export async function earnedKeepsakes(userId: string, freshOnly = false): Promise<EarnedKeepsake[]> {
  const earned = await PondKeepsakeModel.find({
    userId, ...(freshOnly && { unseen: true, earnedAt: { $gte: new Date(Date.now() - FRESH_MS) } }),
  }).sort({ earnedAt: -1 }).lean();
  const names = await partnerNames(earned);
  return earned.flatMap((item) => isKeepsakeId(item.keepsakeId) ? [{
    id: item.keepsakeId,
    partnerId: item.partnerId,
    earnedAt: item.earnedAt.toISOString(),
    partnerName: item.partnerId ? names.get(item.partnerId) : undefined,
  }] : []);
}

export async function markKeepsakesSeen(userId: string, ids: KeepsakeId[]) {
  await PondKeepsakeModel.updateMany({ userId, keepsakeId: { $in: ids }, unseen: true }, { $set: { unseen: false } });
}

export async function loadPondRooms(userId: string, friendIds: string[]): Promise<PondRoom[]> {
  const rooms = await PondFocusRoomModel.find({ endsAt: { $gt: new Date() }, $or: [{ hostId: { $in: [userId, ...friendIds] } }, { 'members.userId': userId }], members: { $elemMatch: { leftAt: null } } }).sort({ startedAt: -1 }).limit(20).lean();
  if (!rooms.length) return [];
  const memberIds = Array.from(new Set(rooms.flatMap((room) => [room.hostId, ...room.members.map((member) => member.userId)])));
  const [users, catalog] = await Promise.all([UserModel.find({ _id: { $in: memberIds } }).select('name frogName wardrobe.equipped activeFrogodoroTimer').lean(), getCachedCatalog()]);
  const byId = buildById(catalog);
  const people = new Map(users.map((person) => [person._id, person]));
  return rooms.map((room) => ({
    id: room.id, hostId: room.hostId, hostName: people.get(room.hostId)?.name || people.get(room.hostId)?.frogName || 'Friend', duration: room.duration,
    endsAt: room.endsAt.toISOString(), joined: room.members.some((member) => member.userId === userId && !member.leftAt),
    members: room.members.filter((member) => !member.leftAt).map((member) => {
      const person = people.get(member.userId);
      const timer = person?.activeFrogodoroTimer;
      return { userId: member.userId, name: person?.name || person?.frogName || 'Friend', indices: equippedToIndices(person?.wardrobe?.equipped, byId), focusing: timer?.sessionId === member.sessionId && timer.status === 'running' && timer.phase === 'focus' && !!timer.endsAt && Date.parse(timer.endsAt) > Date.now(), isYou: member.userId === userId };
    }),
  }));
}
