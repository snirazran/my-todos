import { NextRequest, NextResponse } from 'next/server';
import { RoomConceptLockedError, requireRoomConceptUserId } from '@/lib/room/conceptServer';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { normalizeRoomLook } from '@/lib/room/catalog';
import {
  buildRoomState,
  defaultFurnitureCatalog,
  getFurnitureCatalog,
  type UserRoom,
} from '@/lib/room/furnitureServer';
import { furnitureMatchesLook, ownedFurnitureSet, ownsLook } from '@/lib/room/furniture';
import { isPremiumActive } from '@/lib/skins/dailyDeal';
import { ensureShopSalesConfig } from '@/lib/models/ShopSalesConfig';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

type RoomUser = { room?: UserRoom; premiumUntil?: Date | null } | null;

export async function GET(req: NextRequest) {
  const timezone = req.nextUrl.searchParams.get('timezone') || 'UTC';
  let userId: string;
  try {
    userId = await requireRoomConceptUserId();
  } catch (error) {
    if (error instanceof RoomConceptLockedError) return json({ error: error.message }, 403);
    let catalog;
    try {
      catalog = await getFurnitureCatalog();
    } catch {
      catalog = defaultFurnitureCatalog();
    }
    return json({
      ...buildRoomState({ catalog, room: undefined, userId: 'guest', timezone, isPlus: false }),
      guest: true,
    });
  }
  try {
    await connectMongo();
    const [catalog, user, config] = await Promise.all([
      getFurnitureCatalog(),
      UserModel.findById(userId).select('room premiumUntil').lean() as Promise<RoomUser>,
      ensureShopSalesConfig(),
    ]);
    if (!user) return json({ error: 'User not found' }, 404);
    return json({
      ...buildRoomState({
        catalog,
        room: user.room,
        userId,
        timezone,
        isPlus: isPremiumActive(user.premiumUntil),
        config,
      }),
      guest: false,
    });
  } catch (error) {
    console.error('Room state failed:', error);
    return json({ error: 'Could not load your room' }, 500);
  }
}

export async function PUT(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireRoomConceptUserId();
  } catch (error) {
    if (error instanceof RoomConceptLockedError) return json({ error: error.message }, 403);
    return json({ error: 'Unauthorized' }, 401);
  }
  let body: { look?: unknown; lampOn?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (typeof body.lampOn === 'boolean' && body.look === undefined) {
    try {
      await connectMongo();
      await UserModel.updateOne({ _id: userId }, { $set: { 'room.lampOn': body.lampOn } });
      return json({ ok: true, lampOn: body.lampOn });
    } catch (error) {
      console.error('Room lamp save failed:', error);
      return json({ error: 'Could not save your lamp' }, 500);
    }
  }
  try {
    await connectMongo();
    const [catalog, user] = await Promise.all([
      getFurnitureCatalog(),
      UserModel.findById(userId).select('room').lean() as Promise<RoomUser>,
    ]);
    if (!user) return json({ error: 'User not found' }, 404);
    const look = normalizeRoomLook(body.look);
    const owned = ownedFurnitureSet(catalog, user.room);
    if (!ownsLook(catalog, owned, look)) {
      return json({ error: "You don't own every piece in that room yet" }, 400);
    }
    const placed = (user.room?.unseen ?? []).filter((id) =>
      catalog.some((item) => item.id === id && furnitureMatchesLook(item, look)),
    );
    await UserModel.updateOne(
      { _id: userId },
      {
        $set: { 'room.look': look },
        ...(placed.length > 0 && { $pull: { 'room.unseen': { $in: placed } } }),
      },
    );
    return json({ ok: true, look });
  } catch (error) {
    console.error('Room look save failed:', error);
    return json({ error: 'Could not save your room' }, 500);
  }
}

export async function PATCH(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireRoomConceptUserId();
  } catch (error) {
    if (error instanceof RoomConceptLockedError) return json({ error: error.message }, 403);
    return json({ error: 'Unauthorized' }, 401);
  }
  const body = (await req.json().catch(() => null)) as { action?: string } | null;
  if (body?.action !== 'markSeen') return json({ error: 'Unknown action' }, 400);
  try {
    await connectMongo();
    await UserModel.updateOne({ _id: userId }, { $unset: { 'room.unseen': '' } });
    return json({ ok: true });
  } catch (error) {
    console.error('Room seen failed:', error);
    return json({ error: 'Could not update your room' }, 500);
  }
}
