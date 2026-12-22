import { createHash } from 'node:crypto';
import FlyGameRun, { type FlyGameRunDoc } from '@/lib/models/FlyGameRun';
import Friendship from '@/lib/models/Friendship';
import User from '@/lib/models/User';
import { sanitizeFlyGameName } from './flyGame';
import { flyDay, flyStreak, type FlyBoard, type FlyStanding } from './flyChallenge';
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

async function standings(day: string, uid: string | undefined, mine?: FlyGameRunDoc, users?: string[]): Promise<FlyStanding> {
  const filter = { day, game: 'hop' as const, verified: true, ...(users ? { ownerUserId: { $in: users } } : {}) };
  const above = { ...filter, score: { $gt: mine?.score ?? -1 } };
  const [rows, total, ahead, next] = await Promise.all([
    FlyGameRun.find(filter).sort({ score: -1, submittedAt: 1 })
      .select('score playerName ownerUserId').limit(10).lean(),
    FlyGameRun.countDocuments(filter),
    mine ? FlyGameRun.countDocuments(above) : null,
    mine ? FlyGameRun.findOne(above).sort({ score: 1 }).select('score playerName').lean() : null,
  ]);
  let place = 1;
  const leaders = rows.map((row, i) => {
    if (i && row.score !== rows[i - 1].score) place = i + 1;
    return {
      name: row.playerName, score: row.score ?? 0,
      rank: place, me: !!uid && row.ownerUserId === uid,
    };
  });
  const rank = ahead === null ? null : ahead + 1;
  if (mine && rank && !leaders.some(row => row.me)) {
    leaders.push({ name: mine.playerName, score: mine.score ?? 0, me: true, rank });
  }
  return { leaders, total, rank, next: next ? { name: next.playerName, score: next.score ?? 0 } : null };
}

export async function flyBoard(uid: string | undefined, yesterday: boolean): Promise<FlyBoard> {
  const clock = flyDay();
  const boardDay = yesterday ? clock.yesterday : clock.day;
  const [user, edges, history, run] = await Promise.all([
    uid ? User.findById(uid).select('frogName flyGameReward notificationPrefs.flyCatch').lean() : null,
    uid ? Friendship.find({ $or: [{ userA: uid }, { userB: uid }] }).select('userA userB').lean() : [],
    uid ? FlyGameRun.find({ ownerUserId: uid, day: { $exists: true }, verified: true })
      .select('day score game -_id').sort({ day: -1 }).lean() : [],
    uid ? FlyGameRun.findById(dailyRunId(boardDay, uid)).lean() : null,
  ]);
  const [everyone, friends] = await Promise.all([
    standings(boardDay, uid, run ?? undefined),
    uid ? standings(boardDay, uid, run ?? undefined,
      [uid, ...edges.map(e => e.userA === uid ? e.userB : e.userA)]) : null,
  ]);
  return {
    ...clock, boardDay, everyone, friends, eligible: !!uid,
    attempted: !!run, result: run ? storedStats(run) : null,
    best: history.reduce((best, entry) => entry.game === 'hop' ? Math.max(best, entry.score ?? 0) : best, 0),
    streak: flyStreak(history.map(row => row.day!), clock.day),
    playerName: run?.playerName ?? sanitizeFlyGameName(user?.frogName),
    reminder: !!user?.notificationPrefs?.flyCatch,
    rewardClaimed: !!user?.flyGameReward?.claimedAt,
  };
}
