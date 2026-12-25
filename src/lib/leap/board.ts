import connectMongo from '@/lib/mongoose';
import LeapWeekModel from '@/lib/models/LeapWeek';
import UserModel from '@/lib/models/User';
import { getCachedCatalog, buildById } from '@/lib/skins/getCatalog';
import { equippedToIndices, type FrogIndices } from '@/lib/friends/indices';
import { friendIdsOf } from '@/lib/friends/code';
import { sanitizeFlyGameName } from '@/lib/flyGame';
import { HOP_KEY_SEPARATOR } from './hopKey';
import { LEAP_PLACE_DAILY_CAP, LEAP_PLACE_MIN_FROGS, rankedHops } from './place';

export const LEAP_BOARD_TOP = 10;
export const LEAP_BOARD_COUNT_FROM = 100;
const CACHE_MS = 60_000;

export type LeapBoardEntry = {
  userId?: string;
  friend?: boolean;
  rank: number;
  frogName: string;
  indices: FrogIndices;
  hops: number;
  isMe: boolean;
};

export type LeapBoardView = {
  weekKey: string;
  league: number;
  total: number | null;
  myRank: number;
  myHops: number;
  lastWeekHops: number | null;
  top: LeapBoardEntry[];
  faces: FrogIndices[];
  near?: LeapBoardEntry[];
  placePrizes: boolean;
};

type CachedBoard = {
  at: number;
  total: number;
  frogs: number;
  top: Array<{ userId: string; hops: number }>;
  people: Map<string, { frogName: string; indices: FrogIndices }>;
};

const cache = new Map<string, CachedBoard>();

const NEAR_ABOVE = 1;
const NEAR_BELOW = 4;

const RANKED_HOPS = {
  $let: {
    vars: {
      days: {
        $map: {
          input: { $ifNull: ['$hopKeys', []] },
          as: 'key',
          in: { $arrayElemAt: [{ $split: ['$$key', HOP_KEY_SEPARATOR] }, -1] },
        },
      },
    },
    in: {
      $sum: {
        $map: {
          input: { $setUnion: ['$$days'] },
          as: 'day',
          in: {
            $min: [
              LEAP_PLACE_DAILY_CAP,
              { $size: { $filter: { input: '$$days', as: 'other', cond: { $eq: ['$$other', '$$day'] } } } },
            ],
          },
        },
      },
    },
  },
};

const frogsPlaying = (weekKey: string, league: number, exceptUserId?: string) =>
  LeapWeekModel.countDocuments({
    weekKey,
    league,
    'hopKeys.0': { $exists: true },
    ...(exceptUserId ? { userId: { $ne: exceptUserId } } : {}),
  });

async function rankOf(args: { userId: string; weekKey: string; league: number; hops: number }) {
  const { userId, weekKey, league, hops } = args;
  const [row] = await LeapWeekModel.aggregate<{ ahead: number }>([
    { $match: { weekKey, league, userId: { $ne: userId }, [`hopKeys.${hops}`]: { $exists: true } } },
    { $project: { _id: 0, hops: RANKED_HOPS } },
    { $match: { hops: { $gt: hops } } },
    { $count: 'ahead' },
  ]);
  return (row?.ahead ?? 0) + 1;
}

export async function leapWeekPlace(args: {
  userId: string;
  weekKey: string;
  league: number;
  hopKeys: string[];
}) {
  const { userId, weekKey, league, hopKeys } = args;
  const [rank, others] = await Promise.all([
    rankOf({ userId, weekKey, league, hops: rankedHops(hopKeys) }),
    frogsPlaying(weekKey, league, userId),
  ]);
  return { rank, frogs: others + 1 };
}

async function loadPeople(userIds: string[]) {
  const people = new Map<string, { frogName: string; indices: FrogIndices }>();
  if (!userIds.length) return people;
  const users = await UserModel.find(
    { _id: { $in: userIds } },
    { frogName: 1, 'wardrobe.equipped': 1 },
  ).lean<Array<{ _id: unknown; frogName?: string; wardrobe?: { equipped?: Record<string, string | null> } }>>();
  const byId = buildById(await getCachedCatalog());
  users.forEach((user) => {
    people.set(String(user._id), {
      frogName: sanitizeFlyGameName(user.frogName ?? 'Frog'),
      indices: equippedToIndices(user.wardrobe?.equipped, byId),
    });
  });
  return people;
}

async function loadNear(args: {
  userId: string;
  weekKey: string;
  league: number;
  myHops: number;
  myRank: number;
}): Promise<LeapBoardEntry[]> {
  const { userId, weekKey, league, myHops, myRank } = args;
  const side = (ahead: boolean) =>
    LeapWeekModel.aggregate<{ userId: string; hops: number }>([
      { $match: { weekKey, league, userId: { $ne: userId } } },
      { $project: { _id: 0, userId: 1, hops: RANKED_HOPS } },
      { $match: { hops: ahead ? { $gt: myHops } : { $lte: myHops, $gt: 0 } } },
      { $sort: { hops: ahead ? 1 : -1 } },
      { $limit: ahead ? NEAR_ABOVE : NEAR_BELOW },
    ]);
  const [above, below] = await Promise.all([side(true), side(false)]);
  const people = await loadPeople([...above, ...below].map((row) => row.userId));
  const entry = (row: { userId: string; hops: number }, rank: number): LeapBoardEntry => ({
    userId: row.userId,
    rank,
    frogName: people.get(row.userId)?.frogName ?? 'Frog',
    indices: people.get(row.userId)?.indices ?? { skin: 0, hat: 0, body: 0, hand_item: 0 },
    hops: row.hops,
    isMe: false,
  });
  return [
    ...above.map((row, index) => entry(row, myRank - above.length + index)),
    ...below.map((row, index) => entry(row, myRank + 1 + index)),
  ];
}

async function loadBoard(weekKey: string, league: number): Promise<CachedBoard> {
  const key = `${weekKey}:${league}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;

  const match = { weekKey, league };
  const [total, frogs, top] = await Promise.all([
    LeapWeekModel.countDocuments(match),
    frogsPlaying(weekKey, league),
    LeapWeekModel.aggregate<{ userId: string; hops: number }>([
      { $match: match },
      { $project: { _id: 0, userId: 1, hops: RANKED_HOPS, updatedAt: 1 } },
      { $sort: { hops: -1, updatedAt: 1 } },
      { $limit: LEAP_BOARD_TOP },
    ]),
  ]);

  const people = await loadPeople(top.map((row) => row.userId));

  const board: CachedBoard = { at: Date.now(), total, frogs, top, people };
  cache.set(key, board);
  if (cache.size > 200) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  return board;
}

export async function getLeapBoard(
  userId: string,
  options: { near?: boolean } = {},
): Promise<LeapBoardView | null> {
  await connectMongo();
  const mine = await LeapWeekModel.findOne({ userId })
    .sort({ weekKey: -1 })
    .select({ weekKey: 1, league: 1, hopKeys: 1 })
    .lean<{ weekKey: string; league?: number; hopKeys?: string[] }>();
  if (!mine) return null;
  const league = Math.max(0, Math.floor(Number(mine.league) || 0));
  const myHops = rankedHops(mine.hopKeys ?? []);
  const board = await loadBoard(mine.weekKey, league);

  const [myRank, lastWeek] = await Promise.all([
    rankOf({ userId, weekKey: mine.weekKey, league, hops: myHops }),
    LeapWeekModel.findOne({ userId, weekKey: { $lt: mine.weekKey } })
      .sort({ weekKey: -1 })
      .select({ hopKeys: 1, hops: 1 })
      .lean<{ hopKeys?: string[]; hops?: number }>(),
  ]);
  const total = Math.max(board.total, myRank);
  const lastWeekHops = lastWeek?.hopKeys?.length ? rankedHops(lastWeek.hopKeys) : (lastWeek?.hops ?? 0);

  const [near, friendIds] = options.near
    ? await Promise.all([
        loadNear({ userId, weekKey: mine.weekKey, league, myHops, myRank }),
        friendIdsOf(userId),
      ])
    : [undefined, []];
  const friends = new Set(friendIds);

  const top = board.top.map((row, index) => {
    const person = board.people.get(row.userId);
    return {
      ...(row.userId !== userId && { userId: row.userId, friend: friends.has(row.userId) }),
      rank: index + 1,
      frogName: person?.frogName ?? 'Frog',
      indices: person?.indices ?? { skin: 0, hat: 0, body: 0, hand_item: 0 },
      hops: row.hops,
      isMe: row.userId === userId,
    };
  });

  return {
    weekKey: mine.weekKey,
    league,
    total: total >= LEAP_BOARD_COUNT_FROM ? total : null,
    myRank,
    myHops,
    lastWeekHops: lastWeekHops > 0 ? lastWeekHops : null,
    top,
    faces: top.filter((entry) => !entry.isMe).slice(0, 3).map((entry) => entry.indices),
    placePrizes: board.frogs >= LEAP_PLACE_MIN_FROGS,
    ...(near ? { near: near.map((entry) => ({ ...entry, friend: friends.has(entry.userId!) })) } : {}),
  };
}
