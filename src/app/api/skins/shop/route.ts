import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import UserModel, { type UserDoc } from '@/lib/models/User';
import type { UserWardrobe } from '@/lib/types/UserDoc';
import { getFullCatalog, buildById } from '@/lib/skins/getCatalog';
import { isPremiumActive } from '@/lib/skins/dailyDeal';
import { loadShopRotation } from '@/lib/skins/shopRotationServer';
import { availabilityStateAt } from '@/lib/skins/availability';
import { isTradeOnlyRarity } from '@/lib/skins/catalog';
import { readWishlistPins } from '@/lib/skins/wishlist';
import { bumpQuestMetric } from '@/lib/quests/metrics';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { recordPlusEarned } from '@/lib/plus/earned';

const json = (body: unknown, init = 200) =>
  NextResponse.json(body, { status: init });

type LeanUser = UserDoc & { _id: string };

export async function POST(req: NextRequest) {
  try {
    const userId = await requireUserId();

    let body: { itemId?: string; timezone?: string; look?: { itemId: string; price: number }[] };
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }
    const bulk = body?.look !== undefined;
    const lines = bulk ? body.look : [{ itemId: body?.itemId, price: undefined }];
    if (!Array.isArray(lines) || !lines.length || lines.length > 4 || (bulk && body.itemId !== undefined)) {
      return json({ error: 'Choose up to four pieces' }, 400);
    }
    const timezone = body.timezone || 'UTC';
    await connectMongo();
    const fullCatalog = await getFullCatalog();
    const byId = buildById(fullCatalog);
    const slots = new Set<string>();
    const items = [];
    for (const line of lines) {
      const id = line?.itemId;
      if (!id || typeof id !== 'string' || !Object.hasOwn(byId, id)) return json({ error: 'Unknown item' }, 400);
      const item = byId[id];
      if (bulk && (slots.has(item.slot) || item.slot === 'container')) {
        return json({ error: 'Choose one piece per clothing slot' }, 400);
      }
      slots.add(item.slot);
      const state = availabilityStateAt(item);
      if (state !== 'active') {
        return json({ error: state === 'scheduled' ? 'This item is not in the shop yet' : 'This item has left the shop' }, 400);
      }
      items.push({ item, quote: line.price });
    }
    const user = (await UserModel.findById(userId).lean()) as LeanUser | null;
    if (!user) return json({ error: 'User not found' }, 404);

    // init if missing
    if (!user.wardrobe) {
      if (bulk) return json({ error: 'Refresh the shop and try again' }, 409);
      const { item: { id: itemId, rarity } } = items[0];
      if (isTradeOnlyRarity(rarity)) {
        return json({ error: "This item isn't in the shop today" }, 400);
      }
      const init: UserWardrobe = {
        equipped: {},
        inventory: { [itemId]: 1 },
        inventoryHistory: { [itemId]: new Date().toISOString() },
        unseenItems: [itemId],
        flies: 0,
      };
      await UserModel.updateOne(
        { _id: user._id },
        { $set: { wardrobe: init } },
      );
      await bumpQuestMetric({ userId, metric: 'skin_acquired' });
      return json({ ok: true });
    }

    const isPlus = isPremiumActive(user.premiumUntil);
    const rotation = await loadShopRotation({
      catalog: fullCatalog,
      wardrobe: user.wardrobe,
      timezone,
      isPlus,
    });
    const increments: Record<string, number> = {};
    const history: Record<string, string> = {};
    const conditions: Record<string, unknown> = { _id: user._id };
    const purchases = [];
    let total = 0;
    for (const { item, quote } of items) {
      const deal = rotation.deals.find((d) => d.itemId === item.id);
      const everyday = rotation.everydayIds.includes(item.id);
      if (!deal && (!everyday || isTradeOnlyRarity(item.rarity))) {
        return json({ error: `${item.name} is no longer in the shop` }, 409);
      }
      if (deal?.plusOnly && !isPlus) return json({ error: 'This one is for Plus members today' }, 403);
      const price = deal?.onSale ? deal.dealPrice : item.priceFlies ?? 0;
      if (bulk && price !== quote) return json({ error: 'Prices changed. Review your look again.' }, 409);
      const key = `wardrobe.inventory.${item.id}`;
      if (bulk) conditions[key] = { $not: { $gt: 0 } };
      increments[key] = 1;
      if (!user.wardrobe.inventoryHistory?.[item.id]) {
        history[`wardrobe.inventoryHistory.${item.id}`] = new Date().toISOString();
      }
      total += price;
      purchases.push({ item, price, deal, everyday });
    }

    // One conditional document write for the entire look. A repeated request
    // cannot charge twice, even if both requests read the same initial balance.
    const ids = purchases.map(({ item }) => item.id);
    const pull: Record<string, unknown> = {
      'wardrobe.wishlistItems': { kind: 'item', itemId: { $in: ids } },
    };
    const legacy = user.wardrobe.wishlist;
    const clearLegacy = legacy && readWishlistPins({ wishlist: legacy }).some(
      (pin) => pin.kind === 'item' && ids.includes(pin.itemId),
    );
    if (clearLegacy) conditions['wardrobe.wishlist'] = legacy;
    const result = await UserModel.updateOne(
      { ...conditions, 'wardrobe.flies': { $gte: total } },
      {
        $inc: { ...increments, 'wardrobe.flies': -total },
        $pull: pull,
        $addToSet: { 'wardrobe.unseenItems': { $each: ids } },
        ...(Object.keys(history).length && { $set: history }),
        ...(clearLegacy && { $unset: { 'wardrobe.wishlist': '' } }),
      },
    );
    if (!result.modifiedCount) {
      return json({ error: bulk ? 'Your balance or closet changed. Review your look again.' : 'Not enough flies' }, bulk ? 409 : 400);
    }

    await bumpQuestMetric({ userId, metric: 'skin_acquired', amount: purchases.length });
    await Promise.allSettled(purchases.map(({ item, price, deal, everyday }) => recordAnalyticsEvent({
      userId,
      name: 'skin_purchased',
      properties: {
        rarity: item.rarity, slot: item.slot, flies_spent: price,
        discounted: !!deal?.onSale,
        shelf: everyday ? 'everyday' : deal?.plusOnly ? 'special_plus' : 'special',
        is_premium: isPlus,
      },
    })));
    if (isPlus) {
      for (const { item, price, deal } of purchases) {
        if (deal?.onSale) await recordPlusEarned(userId, 'sale', { used: true, saved: (item.priceFlies ?? 0) - price });
        else if (deal?.plusOnly) await recordPlusEarned(userId, 'specials', { used: true });
      }
    }
    if (total > 0) {
      await recordAnalyticsEvent({
        userId,
        name: 'fly_spent',
        properties: { source: 'skin_shop', fly_amount: total, is_premium: isPlus },
      }).catch(() => {});
    }
    return json({ ok: true });
  } catch {
    return json({ error: 'Unauthorized' }, 401);
  }
}
