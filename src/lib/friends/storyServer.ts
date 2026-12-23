import FriendshipModel from '@/lib/models/Friendship';
import TaskBondModel from '@/lib/models/TaskBond';
import PondFocusRoomModel from '@/lib/models/PondFocusRoom';
import FocusSessionModel from '@/lib/models/FocusSession';
import PondKeepsakeModel from '@/lib/models/PondKeepsake';
import UserModel from '@/lib/models/User';
import { buddyScheduleSummary, isOneTimeParams, ONE_TIME_OCCURRENCE } from '@/lib/buddy/bond';
import { furnitureCounts } from '@/lib/room/furniture';
import { buildById, getCachedCatalog } from '@/lib/skins/getCatalog';
import { getZonedYMD } from '@/lib/utils';
import { friendshipKey } from './code';
import type { Parcel } from './gifts';
import { KEEPSAKES, SHARED_FOCUS_MIN_SECONDS, sharedFocusOverlapSeconds, sharedOccurrences } from './social';
import { friendDays, friendMilestone, storyMoments, swappedMail, togetherLog, type FriendStory } from './story';

const FOCUS_ROOM_LIMIT = 200;
const RECENT_MAIL_LIMIT = 12;
const STORY_KEEPSAKES = new Set<string>(['seven-together', 'thirty-together', 'in-step', 'study-buddies', 'pen-pals']);
const SHARED_KEEPSAKES = KEEPSAKES.filter((item) => STORY_KEEPSAKES.has(item.id));

async function sharedFocus(me: string, friend: string) {
  const rooms = await PondFocusRoomModel.find({
    'members.userId': { $all: [me, friend] },
    endsAt: { $lte: new Date() },
  }).sort({ endsAt: -1 }).limit(FOCUS_ROOM_LIMIT).lean();
  if (!rooms.length) return [];
  const sessions = await FocusSessionModel.find({
    userId: { $in: [me, friend] },
    id: { $in: rooms.flatMap((room) => room.members.map((member) => member.sessionId)) },
    focusSeconds: { $gte: SHARED_FOCUS_MIN_SECONDS },
  }).select('userId id').lean();
  const banked = new Set(sessions.map((session) => `${session.userId}:${session.id}`));
  return rooms.flatMap((room) => {
    const side = (userId: string) =>
      room.members.find((member) => member.userId === userId && banked.has(`${userId}:${member.sessionId}`));
    const mine = side(me);
    const theirs = side(friend);
    if (!mine || !theirs) return [];
    const seconds = sharedFocusOverlapSeconds(mine, theirs, room.endsAt);
    return seconds >= SHARED_FOCUS_MIN_SECONDS ? [{ at: room.startedAt, minutes: Math.round(seconds / 60) }] : [];
  });
}

export async function loadFriendStory(me: string, friend: string, timezone: string): Promise<FriendStory | null> {
  const [userA, userB] = friendshipKey(me, friend);
  const friendship = await FriendshipModel.findOne({ userA, userB }).lean();
  if (!friendship) return null;
  const dayOf = (date: Date | string) => getZonedYMD(new Date(date), timezone);
  const today = dayOf(new Date());

  const [bonds, rooms, awards, users, catalog] = await Promise.all([
    TaskBondModel.find({
      $or: [{ fromUserId: me, toUserId: friend }, { fromUserId: friend, toUserId: me }],
      status: { $in: ['active', 'severed'] },
    }).lean(),
    sharedFocus(me, friend),
    PondKeepsakeModel.find({
      userId: me, partnerId: friend, keepsakeId: { $in: SHARED_KEEPSAKES.map((item) => item.id) },
    }).lean(),
    UserModel.find({ _id: { $in: [me, friend] } })
      .select('wardrobe.friendFlyTotals wardrobe.inventory room.inventory room.owned').lean(),
    getCachedCatalog(),
  ]);

  const mine = users.find((user) => user._id === me);
  const theirs = users.find((user) => user._id === friend);
  const byId = buildById(catalog);
  const clothes = Object.entries(theirs?.wardrobe?.inventory ?? {})
    .filter(([id, count]) => count > 0 && byId[id] && byId[id].slot !== 'container').length;
  const furniture = Object.keys(furnitureCounts(theirs?.room)).length;

  const since = dayOf(friendship.createdAt);
  const days = friendDays(since, today);
  const log = togetherLog(bonds, dayOf);
  const total = (value: number | undefined) => Math.max(0, Math.floor(value ?? 0));

  return {
    since,
    days,
    milestone: friendMilestone(days),
    goals: log.length,
    focus: { minutes: rooms.reduce((sum, room) => sum + room.minutes, 0), sessions: rooms.length },
    flies: {
      received: total(mine?.wardrobe?.friendFlyTotals?.[friend]),
      sent: total(theirs?.wardrobe?.friendFlyTotals?.[me]),
    },
    ...swappedMail(friendship.mail, me, friend),
    habits: bonds.filter((bond) => bond.status === 'active').flatMap((bond) => {
      const from = bond.fromUserId === me;
      const occurrence = isOneTimeParams(bond.createParams) ? ONE_TIME_OCCURRENCE : today;
      const mineDone = (from ? bond.completedFrom : bond.completedTo).includes(occurrence);
      const theirsDone = (from ? bond.completedTo : bond.completedFrom).includes(occurrence);
      if (occurrence === ONE_TIME_OCCURRENCE && mineDone && theirsDone) return [];
      return [{
        bondId: bond.bondId,
        text: bond.initialText,
        schedule: buddyScheduleSummary(bond.createParams),
        together: sharedOccurrences(bond.completedFrom, bond.completedTo).length,
        streak: bond.streak?.count ?? 0,
        mineDone,
        theirsDone,
      }];
    }).sort((a, b) => b.streak - a.streak || b.together - a.together),
    moments: storyMoments({
      since,
      days,
      log,
      focus: rooms.map((room) => ({ date: dayOf(room.at), minutes: room.minutes })),
      keepsakes: awards.flatMap((award) => {
        const item = SHARED_KEEPSAKES.find((entry) => entry.id === award.keepsakeId);
        return item ? [{ id: item.id, name: item.name, date: dayOf(award.earnedAt) }] : [];
      }),
    }),
    pieces: clothes + furniture,
  };
}

export async function recordFriendMail(from: string, to: string, parcel: Parcel) {
  const [userA, userB] = friendshipKey(from, to);
  const sticker = parcel.contents.kind === 'sticker' ? parcel.contents : parcel.attachedSticker;
  const inc: Record<string, number> = {};
  if (parcel.contents.kind !== 'sticker') inc[`mail.received.${to}.gifts`] = 1;
  if (sticker) inc[`mail.received.${to}.stickers`] = 1;
  await FriendshipModel.updateOne({ userA, userB }, {
    $inc: inc,
    ...(sticker && {
      $push: { 'mail.recent': { $each: [{ to, sticker: sticker.id, at: Date.now() }], $slice: -RECENT_MAIL_LIMIT } },
    }),
  });
}
