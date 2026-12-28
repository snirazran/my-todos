import { NextRequest, NextResponse } from 'next/server';
import { RoomConceptLockedError, requireRoomConceptUserId } from '@/lib/room/conceptServer';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { isPremiumActive } from '@/lib/skins/dailyDeal';
import { ensureShopSalesConfig } from '@/lib/models/ShopSalesConfig';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { DEFAULT_ROOM_LOOK, normalizeRoomLook } from '@/lib/room/catalog';
import {
  buildRoomState,
  getFurnitureCatalog,
  type UserRoom,
} from '@/lib/room/furnitureServer';
import {
  isFurnitureBuyable,
  isPlusFurnitureFamily,
  ownedFurnitureSet,
  placeFurniture,
  sanitizeLook,
} from '@/lib/room/furniture';

const MAX_LINES = 8;

type BuyLine = { itemId?: string; expectedPrice?: number };

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

type BuyUser = {
  room?: UserRoom;
  wardrobe?: { flies?: number };
  premiumUntil?: Date | null;
} | null;

export async function POST(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireRoomConceptUserId();
  } catch (error) {
    if (error instanceof RoomConceptLockedError) return json({ error: error.message }, 403);
    return json({ error: 'Sign in to buy furniture' }, 401);
  }
  let body: BuyLine & { items?: BuyLine[]; timezone?: string; place?: boolean };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  const lines: BuyLine[] = Array.isArray(body.items)
    ? body.items
    : [{ itemId: body.itemId, expectedPrice: body.expectedPrice }];
  if (
    !lines.length ||
    lines.length > MAX_LINES ||
    lines.some((line) => typeof line?.itemId !== 'string') ||
    new Set(lines.map((line) => line.itemId)).size !== lines.length
  ) {
    return json({ error: 'Unknown furniture' }, 400);
  }

  try {
    await connectMongo();
    const [catalog, user, config] = await Promise.all([
      getFurnitureCatalog(),
      UserModel.findById(userId).select('room wardrobe.flies premiumUntil').lean() as Promise<BuyUser>,
      ensureShopSalesConfig(),
    ]);
    if (!user) return json({ error: 'User not found' }, 404);
    const items = lines.flatMap((line) => catalog.find((entry) => entry.id === line.itemId) ?? []);
    if (items.length !== lines.length) return json({ error: 'Unknown furniture' }, 400);

    const isPlus = isPremiumActive(user.premiumUntil);
    const state = buildRoomState({
      catalog,
      room: user.room,
      userId,
      timezone: body.timezone || 'UTC',
      isPlus,
      config,
    });
    const owned = ownedFurnitureSet(catalog, user.room);
    const prices: number[] = [];
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      if (owned.has(item.id)) return json({ error: 'Already in your room' }, 400);
      if (!isFurnitureBuyable(item, state.shelf, isPlus)) {
        return json(
          {
            error: isPlusFurnitureFamily(item, state.shelf)
              ? 'This one is a Plus pick'
              : "This piece isn't in the shop today",
          },
          400,
        );
      }
      const sale = state.saleById[item.id];
      const price = isPlus && sale ? sale.price : item.priceFlies;
      const { expectedPrice } = lines[index];
      if (expectedPrice !== undefined && expectedPrice !== price) {
        return json({ error: 'The price changed. Check the updated price before buying.' }, 409);
      }
      prices.push(price);
    }

    const total = prices.reduce((sum, price) => sum + price, 0);
    for (const item of items) owned.add(item.id);
    const currentLook = sanitizeLook(
      catalog,
      owned,
      normalizeRoomLook(user.room?.look ?? DEFAULT_ROOM_LOOK),
    );
    const look = body.place === false ? currentLook : items.reduce(placeFurniture, currentLook);
    const boughtAt = new Date().toISOString();

    const result = await UserModel.updateOne(
      {
        _id: userId,
        'wardrobe.flies': { $gte: total },
        $and: items.flatMap((item) => [
          {
            $or: [
              { [`room.inventory.${item.id}`]: { $exists: false } },
              { [`room.inventory.${item.id}`]: { $lte: 0 } },
            ],
          },
          { 'room.owned': { $ne: item.id } },
        ]),
      },
      {
        $inc: {
          'wardrobe.flies': -total,
          ...Object.fromEntries(items.map((item) => [`room.inventory.${item.id}`, 1])),
        },
        $set: {
          'room.look': look,
          ...Object.fromEntries(items.map((item) => [`room.history.${item.id}`, boughtAt])),
        },
        ...(body.place === false && {
          $addToSet: { 'room.unseen': { $each: items.map((item) => item.id) } },
        }),
      },
    );
    if (result.modifiedCount === 0) return json({ error: 'Not enough flies' }, 400);

    await Promise.all(
      items.map((item, index) =>
        prices[index] > 0
          ? recordAnalyticsEvent({
              userId,
              name: 'fly_spent',
              properties: {
                source: 'furniture_shop',
                discounted: prices[index] < item.priceFlies,
                fly_amount: prices[index],
                is_premium: isPlus,
              },
            })
          : undefined,
      ),
    );

    return json({
      ok: true,
      look,
      owned: Array.from(owned),
      counts: { ...state.counts, ...Object.fromEntries(items.map((item) => [item.id, 1])) },
      unseen: body.place === false ? [...state.unseen, ...items.map((item) => item.id)] : state.unseen,
      flies: (user.wardrobe?.flies ?? 0) - total,
    });
  } catch (error) {
    console.error('Furniture purchase failed:', error);
    return json({ error: 'Purchase failed' }, 500);
  }
}
