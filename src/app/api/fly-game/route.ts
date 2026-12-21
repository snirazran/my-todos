import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectMongo from '@/lib/mongoose';
import { requireSessionAuth } from '@/lib/auth';
import User from '@/lib/models/User';
import FlyGameRun from '@/lib/models/FlyGameRun';
import { FLY_GAME_DURATION_MS, flyGameReward, sanitizeFlyGameName } from '@/lib/flyGame';
import { COUNTDOWN_MS, SAVE_WINDOW_MS, flyDay, replaySwarm } from '@/lib/flyChallenge';
import { dailyRunId, dailySeed, flyBoard, storedStats } from '@/lib/flyChallengeServer';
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
    const run = uid ? await FlyGameRun.findById(dailyRunId(clock.day, uid)).select('score').lean() : null;
    return json({ ...clock, attempted: !!run, score: run?.score });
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

  if (typeof token !== 'string' || token.length < 32 || token.length > 160) {
    return json({ error: 'Invalid game token.' }, 400);
  }
  const hash = tokenHash(token);
  if (action === 'start') {
    if (body.mode !== 'daily' && body.mode !== 'practice') return json({ error: 'Choose a game mode.' }, 400);
    const daily = body.mode === 'daily';
    if (daily && !uid) return json({ error: 'Sign in to enter the daily challenge.' }, 401);
    const clock = flyDay();
    if (daily && body.day !== clock.day) return json({ error: 'A fresh swarm just arrived. Try again.' }, 409);
    const id = daily ? dailyRunId(clock.day, uid!) : randomUUID();
    const seed = daily ? dailySeed(clock.day) : randomBytes(4).readUInt32BE(0);
    const createdAt = new Date(clock.serverNow);
    try {
      await FlyGameRun.create({
        _id: id, mode: body.mode, tokenHash: hash, seed, createdAt,
        ownerUserId: daily ? uid : undefined, day: daily ? clock.day : undefined,
        playerName: sanitizeFlyGameName(body.playerName),
        expiresAt: new Date((daily ? clock.resetsAt : clock.serverNow) + SAVE_WINDOW_MS),
      });
    } catch (error) {
      if (!daily || (error as { code?: number }).code !== 11000) throw error;
      const existing = await FlyGameRun.findOne({ _id: id, tokenHash: hash, verified: false }).select('+seed').lean();
      if (!existing || Date.now() - existing.createdAt.getTime() > SAVE_WINDOW_MS) {
        return json({ error: 'Today’s attempt was already used.' }, 409);
      }
      return json({ runId: id, seed: existing.seed, elapsed: Date.now() - existing.createdAt.getTime() });
    }
    return json({ runId: id, seed, elapsed: Date.now() - clock.serverNow });
  }

  if (typeof runId !== 'string') return json({ error: 'Invalid run.' }, 400);
  if (action === 'submit') {
    const run = await FlyGameRun.findById(runId).select('+tokenHash +seed').lean();
    if (!run?.mode || !timingSafeEqual(Buffer.from(hash), Buffer.from(run.tokenHash)) ||
        (run.mode === 'daily' && (!uid || uid !== run.ownerUserId))) {
      return json({ error: 'This run is unavailable.' }, 403);
    }
    if (run.verified) return json({ result: storedStats(run), reward: flyGameReward(run.score ?? 0) });
    const elapsed = Date.now() - run.createdAt.getTime();
    if (elapsed < FLY_GAME_DURATION_MS + COUNTDOWN_MS - 500 || elapsed > SAVE_WINDOW_MS) {
      return json({ error: 'This run is outside the score submission window.' }, 422);
    }
    const game = replaySwarm(run.seed, body.events);
    if (!game) return json({ error: 'Could not verify those catches.' }, 422);
    const { score, catches, misses, goldHits, trapHits, maxCombo, durationMs } = game.stats;
    const saved = await FlyGameRun.findOneAndUpdate(
      { _id: runId, verified: false },
      {
        $set: {
          score, catches, misses, goldHits, trapHits, maxCombo, durationMs,
          verified: true, submittedAt: new Date(),
          ...(run.mode === 'practice' ? { expiresAt: new Date(Date.now() + 86_400_000) } : {}),
        },
        ...(run.mode === 'daily' ? { $unset: { expiresAt: 1 } } : {}),
      }, { new: true },
    ).lean();
    const final = saved ?? await FlyGameRun.findById(runId).lean();
    if (!final?.verified) return json({ error: 'Run expired.' }, 409);
    return json({ result: storedStats(final), reward: flyGameReward(final.score ?? 0) });
  }

  if (action === 'claim') {
    if (!uid) return json({ error: 'Sign in to bank your flies.' }, 401);
    const run = await FlyGameRun.findOneAndUpdate(
      {
        _id: runId, verified: true, score: { $gt: 0 }, tokenHash: hash,
        claimedBy: { $exists: false },
        $or: [{ ownerUserId: uid }, { ownerUserId: null }],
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
