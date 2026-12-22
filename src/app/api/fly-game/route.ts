import { createHash, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectMongo from '@/lib/mongoose';
import { requireSessionAuth } from '@/lib/auth';
import User from '@/lib/models/User';
import FlyGameRun from '@/lib/models/FlyGameRun';
import { flyGameReward, sanitizeFlyGameName } from '@/lib/flyGame';
import { DAY_MS, SAVE_WINDOW_MS, flyDay } from '@/lib/flyChallenge';
import { claimPrize, dailyRunId, flyBoard, runFields, storedStats, waitingPrize } from '@/lib/flyChallengeServer';
import { hopSeed, replayHop } from '@/lib/thornHop';
import { recordAnalyticsEvent } from '@/lib/analytics/server';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { 'Cache-Control': 'private, no-store' },
});
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

async function playerId() {
  const auth = await requireSessionAuth().catch(() => null);
  return auth?.uid;
}

function sessionMismatch(req: NextRequest, uid?: string) {
  const expected = req.headers.get('X-Fly-Player');
  return expected && expected !== uid;
}

export async function GET(req: NextRequest) {
  const uid = await playerId();
  if (sessionMismatch(req, uid)) return json({ error: 'Couldn’t sync your Frogress profile. Try again.' }, 401);
  await connectMongo();
  const query = req.nextUrl.searchParams;
  if (query.get('view') === 'status') {
    const clock = flyDay();
    const [run, prize] = uid ? await Promise.all([
      FlyGameRun.findById(dailyRunId(clock.day, uid)).select('score').lean(),
      waitingPrize(uid),
    ]) : [null, null];
    return json({ ...clock, attempted: !!run, score: run?.score, prize });
  }
  return json(await flyBoard(uid, query.get('day') === 'yesterday'));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: 'Invalid request' }, 400);
  const { action, token, runId } = body;
  const uid = await playerId();
  if (sessionMismatch(req, uid)) return json({ error: 'Couldn’t sync your Frogress profile. Try again.' }, 401);
  await connectMongo();

  if (action === 'reminder') {
    if (!uid) return json({ error: 'Sign in to set a reminder.' }, 401);
    if (typeof body.enabled !== 'boolean') return json({ error: 'Invalid setting' }, 400);
    const updated = await User.updateOne({
      _id: uid,
      ...(body.enabled ? { 'notificationPrefs.enabled': true, 'notificationPrefs.fcmTokens.0': { $exists: true } } : {}),
    }, { $set: { 'notificationPrefs.flyCatch': body.enabled } });
    if (!updated.matchedCount) return json({ error: 'Enable notifications in settings first.' }, 409);
    return json({ reminder: body.enabled });
  }

  if (action === 'prize') {
    if (!uid) return json({ error: 'Sign in to bank your flies.' }, 401);
    if (typeof body.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.day)) return json({ error: 'Invalid day.' }, 400);
    const prize = await claimPrize(uid, body.day);
    return prize ? json(prize) : json({ error: 'Nothing to collect.' }, 409);
  }

  if (typeof token !== 'string' || token.length < 32 || token.length > 160) {
    return json({ error: 'Invalid game token.' }, 400);
  }
  const hash = tokenHash(token);
  if (action === 'submit') {
    const clock = flyDay();
    const late = body.day === clock.yesterday && clock.serverNow - (clock.resetsAt - DAY_MS) < SAVE_WINDOW_MS;
    if (body.day !== clock.day && !late) return json({ error: 'A new course just grew. Try again.' }, 409);
    const day: string = body.day;
    const seed = hopSeed(day);
    const stats = replayHop(seed, body.taps);
    if (!stats) return json({ error: 'Could not verify that run.' }, 422);
    const playerName = sanitizeFlyGameName(body.playerName);
    const fields = { ...runFields(stats), playerName, tokenHash: hash, verified: true };

    if (!uid) {
      const _id = randomUUID();
      await FlyGameRun.create({
        _id, game: 'hop', mode: 'practice', seed, ...fields,
        expiresAt: new Date(clock.serverNow + DAY_MS),
      });
      return json({ runId: _id, result: stats, reward: flyGameReward(stats.score) });
    }

    const _id = dailyRunId(day, uid);
    try {
      await FlyGameRun.create({ _id, game: 'hop', mode: 'daily', day, seed, ownerUserId: uid, ...fields });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      await FlyGameRun.updateOne({ _id, score: { $lt: stats.score } }, { $set: fields });
    }
    const best = await FlyGameRun.findById(_id).lean();
    if (!best) return json({ error: 'Couldn’t save that run. Try again.' }, 409);
    return json({ runId: _id, result: storedStats(best), reward: flyGameReward(best.score ?? 0) });
  }

  if (typeof runId !== 'string') return json({ error: 'Invalid run.' }, 400);
  if (action === 'claim') {
    if (!uid) return json({ error: 'Sign in to bank your flies.' }, 401);
    const run = await FlyGameRun.findOneAndUpdate(
      {
        _id: runId, verified: true, score: { $gt: 0 },
        claimedBy: { $exists: false },
        $or: [{ ownerUserId: uid }, { ownerUserId: null, tokenHash: hash }],
      },
      { $set: { claimedBy: uid, claimedAt: new Date() } },
      { new: true },
    );
    if (!run) return json({ error: 'Invalid or already claimed reward.' }, 409);
    const amount = flyGameReward(run.score ?? 0);
    const user = await User.findOneAndUpdate(
      { _id: uid, 'flyGameReward.claimedAt': { $exists: false } },
      {
        $inc: { 'wardrobe.flies': amount },
        $set: { flyGameReward: { runId, score: run.score, amount, claimedAt: new Date() } },
      }, { new: true },
    );
    if (!user) {
      await FlyGameRun.updateOne(
        { _id: runId, claimedBy: uid },
        { $unset: { claimedBy: 1, claimedAt: 1 } },
      );
      return json({ error: 'Starter reward already claimed.' }, 409);
    }
    await FlyGameRun.updateOne({ _id: runId }, { $set: { rewardAmount: amount, ownerUserId: uid } });
    await recordAnalyticsEvent({
      userId: uid, name: 'fly_earned', properties: { source: 'fly_game', fly_amount: amount },
    });
    return json({ claimed: true, amount, balance: user.wardrobe?.flies ?? amount });
  }
  return json({ error: 'Unknown action' }, 400);
}
