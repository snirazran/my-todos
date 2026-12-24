import UserModel from '@/lib/models/User';
import connectMongo from '@/lib/mongoose';
import { getCachedCatalog, buildById } from '@/lib/skins/getCatalog';
import { isPremiumActive, shopDay } from '@/lib/skins/dailyDeal';
import { loadShopRotation } from '@/lib/skins/shopRotationServer';
import { ensureShopSalesConfig } from '@/lib/models/ShopSalesConfig';
import { sendOptional } from '@/lib/notifications/optional';
import { clockFor, DAILY_NOTES, inEvening, notesToday } from '@/lib/notifications/policy';
import type { NotificationPrefs } from '@/lib/types/UserDoc';
import { readWishlistPins } from '@/lib/skins/wishlist';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import {
  wishlistDealMessage,
  wishlistInShopMessage,
} from '@/lib/notifications/frogVoice';


/** Below this there isn't enough of the day left to act on it. */
const MIN_HOURS_LEFT = 2;

/**
 * Days before the same pin may be pushed about again. The reserved slot puts a
 * pinned item on the shelf every single day, and every slot is discounted, so
 * without this the alert would fire daily about one hat until the player either
 * bought it or turned notifications off.
 */
const MIN_DAYS_BETWEEN_ALERTS = 6;

/** Whole days between two `YYYY-MM-DD` keys. */
function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.POSITIVE_INFINITY;
  return Math.round((b - a) / 86_400_000);
}

type Candidate = {
  _id: string;
  premiumUntil?: Date | null;
  wardrobe?: {
    inventory?: Record<string, number> | null;
    inventoryHistory?: Record<string, string> | null;
    wishlist?: unknown;
    wishlistItems?: unknown;
    dealReroll?: { date: string; count: number } | null;
  };
  notificationPrefs: NotificationPrefs;
};

/**
 * Notify anyone whose pinned item landed on today's shelf.
 *
 * Deliberately one item per push and never batched: the player already chose
 * this thing, which is what makes the alert worth sending at all, and a
 * digest of several would dilute exactly that.
 */
export async function runWishlistDealAlerts(): Promise<{
  scanned: number;
  sent: number;
}> {
  await connectMongo();

  const users = (await UserModel.find(
    {
      $or: [
        { 'wardrobe.wishlist': { $ne: null, $exists: true } },
        { 'wardrobe.wishlistItems.0': { $exists: true } },
      ],
      'notificationPrefs.enabled': true,
      'notificationPrefs.savedDeals': true,
      'notificationPrefs.fcmTokens.0': { $exists: true },
    },
    {
      premiumUntil: 1,
      'wardrobe.inventory': 1,
      'wardrobe.inventoryHistory': 1,
      'wardrobe.wishlist': 1,
      'wardrobe.wishlistItems': 1,
      'wardrobe.dealReroll': 1,
      notificationPrefs: 1,
    },
  ).lean()) as unknown as Candidate[];

  if (users.length === 0) return { scanned: 0, sent: 0 };

  const catalog = await getCachedCatalog();
  const byId = buildById(catalog);
  const config = await ensureShopSalesConfig();
  let sent = 0;

  for (const user of users) {
    const clock = clockFor(user.notificationPrefs);
    if (!inEvening(user.notificationPrefs, clock) || notesToday(user.notificationPrefs, clock.day) >= DAILY_NOTES) continue;
    const tz = clock.timezone;

    const today = shopDay(new Date(), tz, config).dayKey;
    const isPlus = isPremiumActive(user.premiumUntil);
    const { deals } = await loadShopRotation({
      catalog,
      wardrobe: user.wardrobe,
      timezone: tz,
      isPlus,
      config,
    });
    if (deals.length === 0) continue;

    // Several pins can be on the shelf at once; the alert is still one item,
    // never a digest — the point is that the player chose this exact thing.
    const pins = readWishlistPins(user.wardrobe);
    const hit = pins
      .filter((pin) => pin.kind === 'item')
      .map((pin) => ({
        pin,
        deal: deals.find((entry) => entry.itemId === pin.itemId),
      }))
      .find(
        ({ pin, deal }) =>
          !!deal &&
          (deal.onSale || !deal.plusOnly || isPlus) &&
          daysBetween(pin.notifiedDealKey?.split(':')[0] ?? '', today) >=
            MIN_DAYS_BETWEEN_ALERTS &&
          (new Date(deal.endsAt).getTime() - Date.now()) / 3_600_000 >=
            MIN_HOURS_LEFT &&
          !!byId[pin.itemId],
      );
    if (!hit?.deal) continue;

    const { pin, deal } = hit;
    const dealKey = `${today}:${pin.itemId}`;
    const item = byId[pin.itemId];

    const list = Array.isArray(user.wardrobe?.wishlistItems);
    const ok = await sendOptional({
      userId: user._id, category: 'savedDeals', day: clock.day,
      filter: list
        ? { 'wardrobe.wishlistItems': { $elemMatch: { itemId: pin.itemId, notifiedDealKey: { $ne: dealKey } } } }
        : { 'wardrobe.wishlist.itemId': pin.itemId, 'wardrobe.wishlist.notifiedDealKey': { $ne: dealKey } },
      note: deal.onSale
        ? wishlistDealMessage({
            itemName: item.name,
            discountPercent: deal.discountPercent,
            dealPrice: deal.dealPrice.toLocaleString(),
            fullPrice: deal.priceFlies.toLocaleString(),
          })
        : wishlistInShopMessage({ itemName: item.name }),
      destination: { type: 'wishlist_deal', path: `/shop?item=${encodeURIComponent(pin.itemId)}&kind=item` },
    });

    if (ok) {
      sent += 1;
      if (list) await UserModel.updateOne(
        { _id: user._id },
        { $set: { 'wardrobe.wishlistItems.$[entry].notifiedDealKey': dealKey } },
        { arrayFilters: [{ 'entry.itemId': pin.itemId }] },
      );
      else await UserModel.updateOne(
        { _id: user._id, 'wardrobe.wishlist.itemId': pin.itemId },
        { $set: { 'wardrobe.wishlist.notifiedDealKey': dealKey } },
      );
      await recordAnalyticsEvent({
        userId: user._id,
        name: 'wishlist_deal_notified',
        properties: {
          item_id: pin.itemId,
          discount: deal.discountPercent,
          deal_price: deal.dealPrice,
        },
      });
    }
  }

  return { scanned: users.length, sent };
}
