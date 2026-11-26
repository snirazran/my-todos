import { NextRequest, NextResponse } from 'next/server';
import { RoomConceptLockedError, requireRoomConceptUserId } from '@/lib/room/conceptServer';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { isPremiumActive } from '@/lib/skins/dailyDeal';
import { consumeAdView, refundAdView } from '@/lib/rewards/adBudget';
import { ensureShopSalesConfig } from '@/lib/models/ShopSalesConfig';
import { rerollNeedsAd, rerollsAllowed } from '@/lib/skins/shopSales';
import {
  buildRoomState,
  furnitureRoomDayKey,
  getFurnitureCatalog,
  type UserRoom,
} from '@/lib/room/furnitureServer';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

type RerollUser = { room?: UserRoom; premiumUntil?: Date | null } | null;

export async function POST(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireRoomConceptUserId();
  } catch (error) {
    if (error instanceof RoomConceptLockedError) return json({ error: error.message }, 403);
    return json({ error: 'Unauthorized' }, 401);
  }
  let body: { timezone?: unknown; viaAd?: unknown } = {};
  try {
    body = await req.json();
  } catch {}
  const timezone = typeof body.timezone === 'string' && body.timezone ? body.timezone : 'UTC';
  const viaAd = body.viaAd === true;

  try {
    await connectMongo();
    const [user, config, catalog] = await Promise.all([
      UserModel.findById(userId).select('room premiumUntil').lean() as Promise<RerollUser>,
      ensureShopSalesConfig(),
      getFurnitureCatalog(),
    ]);
    if (!user) return json({ error: 'User not found' }, 404);

    const isPlus = isPremiumActive(user.premiumUntil);
    const allowed = rerollsAllowed(config, isPlus);
    if (allowed <= 0) return json({ error: 'Rerolls are a Plus perk', rerollsLeft: 0 }, 403);
    const { dayKey } = furnitureRoomDayKey(timezone, config);
    const stored = user.room?.reroll ?? null;
    const used = stored && stored.date === dayKey ? Math.max(0, Math.min(allowed, stored.count)) : 0;
    if (used >= allowed) return json({ error: 'No rerolls left today', rerollsLeft: 0 }, 429);

    const needsAd = rerollNeedsAd(config, isPlus, used);
    if (needsAd && !viaAd) {
      return json({ error: 'Watch a short ad to reroll', rerollsLeft: allowed - used }, 403);
    }
    if (needsAd) {
      const spend = await consumeAdView({ userId, placement: 'shop_reroll', premium: false, tz: timezone });
      if (!spend.ok) {
        return json({ error: 'No ad rerolls left today', reason: spend.reason, rerollsLeft: 0 }, 429);
      }
    }

    const next = used + 1;
    const claimed = await UserModel.findOneAndUpdate(
      {
        _id: userId,
        $or: [
          { 'room.reroll': { $exists: false } },
          { 'room.reroll': null },
          { 'room.reroll.date': { $ne: dayKey } },
          { 'room.reroll.count': used },
        ],
      },
      { $set: { 'room.reroll': { date: dayKey, count: next } } },
      { projection: { _id: 1 } },
    ).lean();
    if (!claimed) {
      if (needsAd) await refundAdView({ userId, placement: 'shop_reroll', tz: timezone });
      return json({ error: 'Try again' }, 409);
    }

    const state = buildRoomState({
      catalog,
      room: { ...(user.room ?? {}), reroll: { date: dayKey, count: next } },
      userId,
      timezone,
      isPlus,
      config,
    });

    return json({ ok: true, ...state, guest: false });
  } catch (error) {
    console.error('Furniture reroll failed:', error);
    return json({ error: 'Could not refresh the picks' }, 500);
  }
}
