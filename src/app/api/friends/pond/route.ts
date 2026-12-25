import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import FriendshipModel from '@/lib/models/Friendship';
import TaskBondModel from '@/lib/models/TaskBond';
import TaskModel from '@/lib/models/Task';
import UserModel from '@/lib/models/User';
import PondKeepsakeModel from '@/lib/models/PondKeepsake';
import { activeTracks, loadMilestoneConfig, readMilestoneClaims } from '@/lib/quests/milestonesServer';
import { loadKeepsakes, loadPondRooms, markKeepsakesSeen } from '@/lib/friends/pondServer';
import { sharedOccurrences, isKeepsakeId, type PondData, type PondHabit, type KeepsakeId } from '@/lib/friends/social';
import { getCachedCatalog, buildById } from '@/lib/skins/getCatalog';
import { equippedToIndices } from '@/lib/friends/indices';
import { getZonedToday } from '@/lib/utils';
import { occursOnDate, isCompletedOnDate } from '@/lib/taskOccurrence';
import { currentBuddyTask } from '@/lib/friends/habits';
import { isOneTimeParams, ONE_TIME_OCCURRENCE, buddyScheduleSummary } from '@/lib/buddy/bond';
import { resolveEconomyTimezone, economyWeekKey } from '@/lib/economy/guards';
import { loadFlyEconomyConfig } from '@/lib/economy/config';
import { shiftYMD } from '@/lib/weekStart';
import { countPaidOccurrencesInRange } from '@/lib/economy/ledger';
import { notifyFriendsChanged } from '@/lib/taskSync';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  let userId: string;
  try { userId = await requireUserId(); } catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }); }
  try {
    await connectMongo();
    const tz = await resolveEconomyTimezone(userId, req.nextUrl.searchParams.get('tz'));
    const today = getZonedToday(tz);
    const [edges, bonds, me, catalog, config] = await Promise.all([
      FriendshipModel.find({ $or: [{ userA: userId }, { userB: userId }] }).lean(),
      TaskBondModel.find({ $or: [{ fromUserId: userId }, { toUserId: userId }], status: { $in: ['active', 'severed'] } }).lean(),
      UserModel.findById(userId).select('social duoWeekGift').lean(), getCachedCatalog(), loadFlyEconomyConfig(),
    ]);
    const friendIds = edges.map((edge) => edge.userA === userId ? edge.userB : edge.userA);
    const activeBonds = bonds.filter((bond) => bond.status === 'active' && friendIds.includes(bond.fromUserId === userId ? bond.toUserId : bond.fromUserId));
    const weekStart = economyWeekKey(today);
    const [tasks, partners, keepsakes, rooms, weekCounts] = await Promise.all([
      TaskModel.find({ userId, bondId: { $in: activeBonds.map((bond) => bond.bondId) }, deletedAt: { $exists: false } }).lean(),
      UserModel.find({ _id: { $in: friendIds } }).select('name frogName wardrobe.equipped').lean(),
      loadKeepsakes(userId, today, bonds, edges), loadPondRooms(userId, friendIds),
      Promise.all(activeBonds.map((bond) => countPaidOccurrencesInRange(userId, weekStart, shiftYMD(weekStart, 6), 'buddy', { bondId: bond.bondId }))),
    ]);
    const byId = buildById(catalog);
    const people = new Map(partners.map((partner) => [partner._id, partner]));
    const habits = activeBonds.map((bond, index): PondHabit | null => {
      const from = bond.fromUserId === userId;
      const partnerId = from ? bond.toUserId : bond.fromUserId;
      const person = people.get(partnerId);
      const task = currentBuddyTask(tasks, bond.bondId, today, tz);
      const occurrence = isOneTimeParams(bond.createParams) ? ONE_TIME_OCCURRENCE : today;
      if (!task || (from ? bond.completedFrom : bond.completedTo).includes(occurrence)) return null;
      return {
        bondId: bond.bondId, taskId: task.id, text: task.text,
        partnerId, partnerName: person?.name || person?.frogName || 'Friend', partnerIndices: equippedToIndices(person?.wardrobe?.equipped, byId),
        schedule: buddyScheduleSummary(bond.createParams), dueToday: !!task,
        mineDone: (from ? bond.completedFrom : bond.completedTo).includes(occurrence), partnerDone: (from ? bond.completedTo : bond.completedFrom).includes(occurrence),
        togetherCount: sharedOccurrences(bond.completedFrom, bond.completedTo).length, streak: bond.streak?.count ?? 0, weekProgress: weekCounts[index],
      };
    }).filter((habit): habit is PondHabit => habit !== null).sort((a, b) => Number(b.partnerDone) - Number(a.partnerDone) || a.text.localeCompare(b.text));
    const duo = me?.duoWeekGift;
    const completedToday = new Set(tasks.filter((task) => occursOnDate(task, today, tz) && isCompletedOnDate(task, today)).map((task) => task.bondId)).size;
    const data: PondData = { today, serverNow: Date.now(), habits, completedToday, rooms, keepsakes, pinnedKeepsakeId: (me?.social?.pinnedKeepsakeId as KeepsakeId) ?? null,
      weekReward: { progress: Math.max(0, ...weekCounts), required: config.buddy.duoWeekTasks, giftId: byId[config.buddy.duoWeekGiftItemId]?.slot === 'container' ? config.buddy.duoWeekGiftItemId : undefined, giftName: byId[config.buddy.duoWeekGiftItemId]?.name ?? 'a gift', giftRiveIndex: byId[config.buddy.duoWeekGiftItemId]?.slot === 'container' ? byId[config.buddy.duoWeekGiftItemId].riveIndex : undefined, enabled: config.buddy.duoWeekTasks > 0 && !!config.buddy.duoWeekGiftItemId && config.buddy.duoWeekPerWeek > 0, earned: duo?.weekKey === weekStart && (duo.count ?? 0) > 0 },
    };
    return NextResponse.json(data);
  } catch (error) { console.error('Pond could not load:', error); return NextResponse.json({ error: 'Your pond could not load. Try again.' }, { status: 500 }); }
}

async function pinBadge(userId: string, id: unknown) {
  if (id !== null && typeof id !== 'string') return NextResponse.json({ error: 'Choose a badge from your collection.' }, { status: 400 });
  try {
    await connectMongo();
    if (id !== null) {
      const [config, me] = await Promise.all([loadMilestoneConfig(), UserModel.findById(userId).select('milestones').lean()]);
      const earned = activeTracks(config).some((track) => track.id === id) && (readMilestoneClaims(me)[id] ?? 0) > 0;
      if (!earned) return NextResponse.json({ error: 'Collect this badge first.' }, { status: 403 });
    }
    await UserModel.updateOne({ _id: userId }, { $set: { 'social.pinnedBadgeId': id } });
    void notifyFriendsChanged(userId);
    return NextResponse.json({ ok: true, pinnedBadgeId: id });
  } catch (error) { console.error('Badge could not be shown:', error); return NextResponse.json({ error: 'Could not show this badge. Try again.' }, { status: 500 }); }
}

export async function PUT(req: NextRequest) {
  let userId: string;
  try { userId = await requireUserId(); } catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }); }
  let body: { keepsakeId?: unknown; badgeId?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'Choose a keepsake from your collection.' }, { status: 400 });
  if ('badgeId' in body) return pinBadge(userId, body.badgeId);
  const id = body.keepsakeId;
  if (id !== null && !isKeepsakeId(id)) return NextResponse.json({ error: 'Choose a keepsake from your collection.' }, { status: 400 });
  try {
    await connectMongo();
    if (id && !(await PondKeepsakeModel.exists({ userId, keepsakeId: id }))) return NextResponse.json({ error: 'Earn this keepsake first.' }, { status: 403 });
    await UserModel.updateOne({ _id: userId }, { $set: { 'social.pinnedKeepsakeId': id } });
    void notifyFriendsChanged(userId);
    return NextResponse.json({ ok: true, pinnedKeepsakeId: id });
  } catch { return NextResponse.json({ error: 'Could not wear this keepsake. Try again.' }, { status: 500 }); }
}

export async function PATCH(req: NextRequest) {
  let userId: string;
  try { userId = await requireUserId(); } catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }); }
  let body: { seen?: unknown } | null;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const seen = Array.isArray(body?.seen) ? body.seen.slice(0, 60).filter(isKeepsakeId) : [];
  if (!seen.length) return NextResponse.json({ error: 'Choose memories from your collection.' }, { status: 400 });
  try {
    await connectMongo();
    await markKeepsakesSeen(userId, seen);
    return NextResponse.json({ ok: true });
  } catch (error) { console.error('Memories could not be marked as seen:', error); return NextResponse.json({ error: 'Could not save this. Try again.' }, { status: 500 }); }
}
