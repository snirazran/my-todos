import { createHash } from 'node:crypto';
import FlyGameRun, { type FlyGameRunDoc } from '@/lib/models/FlyGameRun';
import Friendship from '@/lib/models/Friendship';
import User from '@/lib/models/User';
import { sanitizeFlyGameName } from './flyGame';
import { EMPTY_STATS, flyDay, flyStreak, type FlyBoard, type FlyStanding } from './flyChallenge';

export function dailyRunId(day: string, uid: string) {
  return 'daily:' + day + ':' + createHash('sha256').update(uid).digest('hex');
}

export function dailySeed(day: string) {
  return createHash('sha256').update('fly-catch-v2:' + day).digest().readUInt32BE(0);
}

export function storedStats(row: FlyGameRunDoc) {
  return {
    ...EMPTY_STATS,
    score: row.score ?? 0, catches: row.catches ?? 0, misses: row.misses ?? 0,
    goldHits: row.goldHits ?? 0, trapHits: row.trapHits ?? 0, maxCombo: row.maxCombo ?? 0,
  };
}

async function standings(day: string, uid: string | undefined, mine?: FlyGameRunDoc, users?: string[]): Promise<FlyStanding> {
  const filter = { day, verified: true, ...(users ? { ownerUserId: { $in: users } } : {}) };
  const [rows, total, ahead] = await Promise.all([
    FlyGameRun.find(filter).sort({ score: -1, maxCombo: -1, submittedAt: 1 })
      .select('score maxCombo playerName ownerUserId').limit(10).lean(),
    FlyGameRun.countDocuments(filter),
    mine?.verified ? FlyGameRun.countDocuments({
      ...filter,
      $or: [{ score: { $gt: mine.score } }, { score: mine.score, maxCombo: { $gt: mine.maxCombo } }],
    }) : null,
  ]);
  let place = 1;
  const leaders = rows.map((row, i) => {
    if (i && (row.score !== rows[i - 1].score || row.maxCombo !== rows[i - 1].maxCombo)) place = i + 1;
    return {
      name: row.playerName, score: row.score ?? 0, maxCombo: row.maxCombo ?? 0,
      rank: place, me: !!uid && row.ownerUserId === uid,
    };
  });
  const rank = ahead === null ? null : ahead + 1;
  if (mine && rank && !leaders.some(row => row.me)) {
    leaders.push({ name: mine.playerName, score: mine.score ?? 0, maxCombo: mine.maxCombo ?? 0, me: true, rank });
  }
  return { leaders, total, rank };
}

export async function flyBoard(uid: string | undefined, yesterday: boolean): Promise<FlyBoard> {
  const clock = flyDay();
  const boardDay = yesterday ? clock.yesterday : clock.day;
  const [user, edges, history, run] = await Promise.all([
    uid ? User.findById(uid).select('frogName flyGameReward notificationPrefs.flyCatch').lean() : null,
    uid ? Friendship.find({ $or: [{ userA: uid }, { userB: uid }] }).select('userA userB').lean() : [],
    uid ? FlyGameRun.find({ ownerUserId: uid, day: { $exists: true }, verified: true })
      .select('day score -_id').sort({ day: -1 }).lean() : [],
    uid ? FlyGameRun.findById(dailyRunId(boardDay, uid)).lean() : null,
  ]);
  const [everyone, friends] = await Promise.all([
    standings(boardDay, uid, run ?? undefined),
    uid ? standings(boardDay, uid, run ?? undefined,
      [uid, ...edges.map(e => e.userA === uid ? e.userB : e.userA)]) : null,
  ]);
  return {
    ...clock, boardDay, everyone, friends, eligible: !!uid,
    attempted: !!run, result: run?.verified ? storedStats(run) : null,
    best: history.reduce((best, entry) => Math.max(best, entry.score ?? 0), 0),
    streak: flyStreak(history.map(row => row.day!), clock.day),
    playerName: run?.playerName ?? sanitizeFlyGameName(user?.frogName),
    reminder: !!user?.notificationPrefs?.flyCatch,
    rewardClaimed: !!user?.flyGameReward?.claimedAt,
  };
}
