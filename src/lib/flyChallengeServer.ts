import { createHash } from 'node:crypto';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import FlyGameRun, { type FlyGameRunDoc } from '@/lib/models/FlyGameRun';
import Friendship from '@/lib/models/Friendship';
import User from '@/lib/models/User';
import { sanitizeFlyGameName } from './flyGame';
import { DAY_MS, SAVE_WINDOW_MS, flyDay, flyStreak, type FlyBoard, type FlyPlayer, type FlyRung } from './flyChallenge';
import { PRIZE_DAYS, placePrize, type FlyPrize, type FlyPrizeClaim } from './flyPrize';
import { fieldSize, placeOf } from './flyRace';
import { equippedToIndices } from './friends/indices';
import { buildById, getCachedCatalog } from './skins/getCatalog';
import { TICK_MS, type HopStats } from './thornHop';

export function dailyRunId(day: string, uid: string) {
  return 'hop:' + day + ':' + createHash('sha256').update(uid).digest('hex');
}

export function runFields(stats: HopStats) {
  return {
    score: stats.score, trees: stats.trees, catches: stats.flies, goldHits: stats.gold,
    durationMs: Math.round(stats.ticks * TICK_MS), submittedAt: new Date(),
  };
}

export function storedStats(row: FlyGameRunDoc): HopStats {
  return {
    score: row.score ?? 0, trees: row.trees ?? 0, flies: row.catches ?? 0,
    gold: row.goldHits ?? 0, ticks: Math.round((row.durationMs ?? 0) / TICK_MS),
  };
}

type Run = { ownerUserId: string; playerName: string; score: number; submittedAt?: Date };
type Tally = { score: number; count: number; first: Run; last: Run };

const TALLY_MS = 15_000;
const BIG_DAY = 2_000;
const TOP = 10;
const PODIUM = 3;
const SIDE = 3;
const RUN_FIELDS = 'score playerName ownerUserId submittedAt';
const tallies = new Map<string, { at: number; rows: Tally[] }>();

const dayRuns = (day: string) => ({ day, game: 'hop' as const, verified: true });

async function tallyDay(day: string) {
  const held = tallies.get(day);
  if (held && Date.now() - held.at < TALLY_MS) return held.rows;
  const run = { ownerUserId: '$ownerUserId', playerName: '$playerName' };
  const rows = await FlyGameRun.aggregate<Tally>([
    { $match: dayRuns(day) },
    { $sort: { score: -1, submittedAt: 1 } },
    { $group: { _id: '$score', count: { $sum: 1 }, first: { $first: run }, last: { $last: run } } },
    { $project: { _id: 0, score: '$_id', count: 1, first: 1, last: 1 } },
    { $sort: { score: 1 } },
  ]);
  tallies.clear();
  if (rows.reduce((sum, row) => sum + row.count, 0) > BIG_DAY) tallies.set(day, { at: Date.now(), rows });
  return rows;
}

function ladderFor(rows: Tally[], uid: string | undefined, score: number | undefined): Array<FlyRung & { owner: string }> {
  return rows.flatMap(row => {
    const count = row.count - (row.score === score ? 1 : 0);
    if (count < 1) return [];
    const other = row.first.ownerUserId === uid ? row.last : row.first;
    return [{ score: row.score, count, name: other.playerName, owner: other.ownerUserId }];
  });
}

async function looksOf(ids: string[]) {
  const [users, catalog] = await Promise.all([
    User.find({ _id: { $in: ids } }).select('frogName wardrobe.equipped').lean(),
    getCachedCatalog(),
  ]);
  const byId = buildById(catalog);
  return new Map(users.map(user => [String(user._id), {
    name: sanitizeFlyGameName(user.frogName),
    indices: equippedToIndices(user.wardrobe?.equipped, byId),
  }]));
}

async function around(day: string, uid: string, mine: FlyGameRunDoc) {
  const others = { ...dayRuns(day), ownerUserId: { $ne: uid } };
  const score = mine.score ?? 0;
  const [above, below] = await Promise.all([
    FlyGameRun.find({ ...others, score: { $gt: score } }).sort({ score: 1, submittedAt: -1 }).select(RUN_FIELDS).limit(SIDE).lean<Run[]>(),
    FlyGameRun.find({ ...others, score: { $lte: score } }).sort({ score: -1, submittedAt: 1 }).select(RUN_FIELDS).limit(SIDE).lean<Run[]>(),
  ]);
  return [...above.reverse(), mine as Run, ...below];
}

export async function flyBoard(uid: string | undefined, yesterday: boolean): Promise<FlyBoard> {
  const clock = flyDay();
  const boardDay = yesterday ? clock.yesterday : clock.day;
  const [user, edges, history, run, rows, top] = await Promise.all([
    uid ? User.findById(uid).select('frogName flyGameReward notificationPrefs.flyCatch').lean() : null,
    uid ? Friendship.find({ $or: [{ userA: uid }, { userB: uid }] }).select('userA userB').lean() : [],
    uid ? FlyGameRun.find({ ownerUserId: uid, day: { $exists: true }, verified: true })
      .select('day score game -_id').sort({ day: -1 }).lean() : [],
    uid ? FlyGameRun.findById(dailyRunId(boardDay, uid)).lean() : null,
    tallyDay(boardDay),
    FlyGameRun.find(dayRuns(boardDay)).sort({ score: -1, submittedAt: 1 }).select(RUN_FIELDS).limit(TOP).lean<Run[]>(),
  ]);
  const friendIds = edges.map(edge => edge.userA === uid ? edge.userB : edge.userA);
  const ladder = ladderFor(rows, uid, run?.score);
  const place = (score: number) => placeOf(ladder, score) + (run && run.score! > score ? 1 : 0);
  const rank = run ? place(run.score ?? 0) : null;
  const inTop = !run || top.some(row => row.ownerUserId === uid);
  const [near, friendRuns] = await Promise.all([
    inTop ? [] : around(boardDay, uid!, run),
    friendIds.length ? FlyGameRun.find({ ...dayRuns(boardDay), ownerUserId: { $in: friendIds } }).select(RUN_FIELDS).lean<Run[]>() : [],
  ]);
  const leaders = inTop ? top : top.slice(0, PODIUM);
  const looks = await looksOf([...leaders, ...near].map(row => row.ownerUserId).concat(ladder.map(rung => rung.owner), friendIds, uid ?? []));
  const profile = (id: string) => uid && id !== uid ? { userId: id, friend: friendIds.includes(id) } : {};
  const player = (row: Run): FlyPlayer => ({
    ...profile(row.ownerUserId),
    name: row.playerName, score: row.score, rank: place(row.score), me: row.ownerUserId === uid,
    indices: looks.get(row.ownerUserId)?.indices,
  });
  const shown = new Set(leaders.map(row => row.ownerUserId));
  const played = [...friendRuns, ...(run ? [run as Run] : [])]
    .sort((a, b) => b.score - a.score || Number(a.submittedAt) - Number(b.submittedAt));
  const friends = uid ? [
    ...played.map(row => ({
      ...player(row),
      rank: 1 + played.filter(other => other.score > row.score).length,
      passedYou: !!run && row.score > run.score! && Number(row.submittedAt) > Number(run.submittedAt),
    })),
    ...friendIds.filter(id => looks.has(id) && !friendRuns.some(row => row.ownerUserId === id)).map((id): FlyPlayer => ({
      ...profile(id), ...looks.get(id)!, score: null, rank: null, me: false,
    })),
  ] : null;
  return {
    ...clock, boardDay, friends, rank,
    ladder: ladder.map(({ owner, ...rung }) => ({ ...rung, indices: looks.get(owner)?.indices })),
    eligible: !!uid,
    total: fieldSize(ladder) + (run ? 1 : 0),
    leaders: leaders.map(player),
    near: near.filter(row => !shown.has(row.ownerUserId)).map(player),
    attempted: !!run, result: run ? storedStats(run) : null,
    best: history.reduce((best, entry) => entry.game === 'hop' ? Math.max(best, entry.score ?? 0) : best, 0),
    streak: flyStreak(history.map(row => row.day!), clock.day),
    playerName: run?.playerName ?? sanitizeFlyGameName(user?.frogName),
    reminder: !!user?.notificationPrefs?.flyCatch,
    rewardClaimed: !!user?.flyGameReward?.claimedAt,
  };
}

export async function waitingPrize(uid: string, day?: string): Promise<FlyPrize | null> {
  const settled = Date.now() - SAVE_WINDOW_MS;
  const window = { $lt: flyDay(settled).day, $gte: flyDay(settled - PRIZE_DAYS * DAY_MS).day };
  const run = await FlyGameRun.findOne({
    ownerUserId: uid, verified: true, game: 'hop', score: { $gt: 0 }, day: day ? { ...window, $eq: day } : window,
  }).select('day score').sort({ day: -1 }).lean();
  if (!run) return null;
  const user = await User.findById(uid).select('flyGamePrize').lean();
  if (!user || (user.flyGamePrize && user.flyGamePrize.day >= run.day!)) return null;
  const field = dayRuns(run.day!);
  const [ahead, total] = await Promise.all([
    FlyGameRun.countDocuments({ ...field, score: { $gt: run.score! } }),
    FlyGameRun.countDocuments(field),
  ]);
  return { day: run.day!, rank: ahead + 1, total, amount: placePrize(ahead + 1, total) };
}

export async function claimPrize(uid: string, day: string): Promise<FlyPrizeClaim | null> {
  const prize = await waitingPrize(uid, day);
  if (!prize) return null;
  const user = await User.findOneAndUpdate(
    { _id: uid, $or: [{ 'flyGamePrize.day': { $exists: false } }, { 'flyGamePrize.day': { $lt: day } }] },
    { $inc: { 'wardrobe.flies': prize.amount }, $set: { flyGamePrize: { ...prize, claimedAt: new Date() } } },
    { new: true },
  ).select('wardrobe.flies').lean();
  if (!user) return null;
  await recordAnalyticsEvent({
    userId: uid, name: 'fly_earned', properties: { source: 'fly_game', fly_amount: prize.amount },
  });
  return { ...prize, balance: user.wardrobe?.flies ?? prize.amount };
}
