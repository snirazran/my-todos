import { randomBytes } from 'node:crypto';
import UserModel, { type UserDoc } from '@/lib/models/User';
import { ensureShopSalesConfig } from '@/lib/models/ShopSalesConfig';
import { isPremiumActive } from '@/lib/skins/dailyDeal';
import { buildById, getCachedCatalog, getFullCatalog } from '@/lib/skins/getCatalog';
import { loadShopRotation } from '@/lib/skins/shopRotationServer';
import { isTradeOnlyRarity } from '@/lib/skins/catalog';
import { isObtainableAt } from '@/lib/skins/availability';
import { buildRoomState, furnitureGrant, getFurnitureCatalog } from '@/lib/room/furnitureServer';
import { furnitureCounts, furnitureImageUrl, isFurnitureBuyable } from '@/lib/room/furniture';
import { roomConceptFor } from '@/lib/room/conceptServer';
import { notifyFriendUpdate } from '@/lib/taskSync';
import { sendBuddyPush } from '@/lib/buddy/push';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { recordPlusEarned } from '@/lib/plus/earned';
import { areFriends, ensureFriendCode } from './code';
import { recordFriendMail } from './storyServer';
import { equippedToIndices } from './indices';
import {
  GIFT_NOTES, THANK_YOU_NOTES, STICKER_LIFETIME, dailyStickers, type GiftContents, type GiftInbox, type GiftItem,
  activeStickerPin, type GiftShop, type IncomingGift, type Parcel, type StickerPlace,
} from './gifts';

export class GiftError extends Error {
  readonly status: number;
  constructor(message: string, status = 409) { super(message); this.status = status; }
}

async function sender(userId: string) {
  const user = await UserModel.findById(userId).select('name frogName wardrobe room premiumUntil email').lean();
  if (!user) throw new GiftError('Sign in to send a gift.', 401);
  return user;
}

export async function giftShop(user: UserDoc, timezone: string): Promise<GiftShop> {
  const plus = isPremiumActive(user.premiumUntil);
  const [catalog, furniture, config] = await Promise.all([
    getFullCatalog(), roomConceptFor(user.email) ? getFurnitureCatalog() : [], ensureShopSalesConfig(),
  ]);
  const rotation = await loadShopRotation({ catalog, wardrobe: user.wardrobe, timezone, isPlus: plus, config });
  const room = buildRoomState({ catalog: furniture, room: user.room, userId: user._id, timezone, isPlus: plus, config });
  const items: GiftItem[] = [];
  const everyday = new Set(rotation.everydayIds);
  for (const item of catalog) {
    if (item.slot === 'container' || !isObtainableAt(item)) continue;
    const deal = rotation.deals.find(d => d.itemId === item.id);
    if (!deal && (!everyday.has(item.id) || isTradeOnlyRarity(item.rarity))) continue;
    if (deal?.plusOnly && !plus) continue;
    const price = deal?.onSale ? deal.dealPrice : item.priceFlies ?? 0;
    const { id, name, rarity, slot, riveIndex } = item;
    items.push({ id, name, rarity, slot, riveIndex, price, kind: 'item' });
  }
  for (const item of furniture) {
    if (!isFurnitureBuyable(item, room.shelf, plus)) continue;
    const sale = room.saleById[item.id];
    const price = plus && sale ? sale.price : item.priceFlies;
    const { id, name, rarity } = item;
    items.push({ id, name, rarity, price, kind: 'furniture', image: furnitureImageUrl(item) ?? '' });
  }
  return {
    items: items.filter(i => Number.isSafeInteger(i.price) && i.price > 0 && !/[.$]/.test(i.id)),
    balance: user.wardrobe?.flies ?? 0, plus,
  };
}

export async function loadGiftShop(userId: string, timezone: string) {
  return giftShop(await sender(userId), timezone);
}

export async function giftInbox(userId: string): Promise<GiftInbox> {
  const [rows, me] = await Promise.all([
    UserModel.aggregate<{ name: string; frogName?: string; wardrobe?: { equipped?: Partial<Record<string, string | null>> }; parcels: Parcel[] }>([
      { $match: { 'pondParcels.to': userId } },
      { $project: { name: 1, frogName: 1, 'wardrobe.equipped': 1, parcels: {
        $filter: { input: '$pondParcels', as: 'p', cond: { $eq: ['$$p.to', { $literal: userId }] } },
      } } },
    ]),
    UserModel.findById(userId).select('friendCode pondPin +pondParcels +pondStickers').lean(),
  ]);
  const byId = rows.length ? buildById(await getCachedCatalog()) : {};
  const incoming: IncomingGift[] = rows.flatMap(row => row.parcels.map(p => ({
    id: p.id, from: row.name || row.frogName || 'A friend', createdAt: p.createdAt,
    fromIndices: equippedToIndices(row.wardrobe?.equipped, byId),
    ...(p.contents.kind === 'sticker' && { sticker: p.contents, note: p.note, thankYouNote: p.thankYouNote }),
  })));
  const links = (me?.pondParcels ?? []).filter(p => p.to === null);
  return { incoming: incoming.sort((a, b) => b.createdAt - a.createdAt), links,
    stickers: (me?.pondStickers ?? []).filter(s => s.expiresAt > Date.now()).reverse(),
    pin: activeStickerPin(me?.pondPin, 'home'),
    friendsPin: activeStickerPin(me?.pondPin, 'friends'),
    friendCode: links.length ? me?.friendCode : undefined };
}

type Order = {
  requestId: string;
  to: string | null;
  kind: unknown;
  itemId: unknown;
  price: unknown;
  note?: unknown;
  stickerId?: unknown;
  timezone: string;
};

function todaysSticker(id: unknown, plus: boolean) {
  const sticker = dailyStickers().stickers.find(s => s.id === id);
  if (!sticker) throw new GiftError('Choose a sticker from today’s selection.', 400);
  if (sticker.plus && !plus) throw new GiftError('This sticker is for Plus members.', 403);
  return sticker;
}

export async function sendGift(userId: string, order: Order) {
  const { to, itemId, kind, requestId, timezone } = order;
  if (to === userId || (to !== null && (!to || !await areFriends(userId, to)))) {
    throw new GiftError('Choose someone from your friends.', 403);
  }
  const user = await sender(userId);
  const plus = isPremiumActive(user.premiumUntil);
  let contents: GiftContents;
  if (kind === 'sticker') {
    if (!to) throw new GiftError('Choose a friend to send a sticker.', 400);
    const sticker = todaysSticker(itemId, plus);
    contents = { ...sticker, kind, price: 0 };
  } else {
    const shop = await giftShop(user, timezone);
    const item = shop.items.find(i => i.kind === kind && i.id === itemId);
    if (!item) throw new GiftError('This gift is no longer in your shop.');
    contents = item;
  }
  if (contents.price !== order.price) throw new GiftError('The price changed. Check the shop again.');
  if (to) {
    const target = await UserModel.findById(to).select('room wardrobe.inventory').lean();
    if (!target) throw new GiftError('This friend is unavailable.', 404);
    if ((contents.kind === 'item' && (target.wardrobe?.inventory?.[contents.id] ?? 0) > 0) ||
        (contents.kind === 'furniture' && furnitureCounts(target.room)[contents.id] > 0)) {
      throw new GiftError('They already have this one. Pick another surprise!');
    }
  }
  const attachedSticker = kind !== 'sticker' && order.stickerId != null ? todaysSticker(order.stickerId, plus) : undefined;
  const friendCode = to ? undefined : await ensureFriendCode(userId);
  const parcel: Parcel = {
    id: randomBytes(16).toString('hex'), to, contents, createdAt: Date.now(),
    note: GIFT_NOTES.find(n => n === order.note),
    attachedSticker,
  };
  // One document owns both payment and delivery until opened. Works on standalone MongoDB.
  const result = await UserModel.updateOne({
    _id: userId, pondOrders: { $ne: requestId },
    ...(contents.price > 0 && { 'wardrobe.flies': { $gte: contents.price } }),
    ...((contents.kind === 'sticker' ? contents.plus : plus) && { premiumUntil: { $gt: new Date() } }),
    ...(to && { pondParcels: { $not: { $elemMatch: { to, 'contents.id': contents.id, 'contents.kind': kind } } } }),
  }, {
    ...(contents.price > 0 && { $inc: { 'wardrobe.flies': -contents.price } }),
    $push: { pondParcels: parcel, pondOrders: requestId },
  });
  if (!result.modifiedCount) {
    if (await UserModel.exists({ _id: userId, pondOrders: requestId })) return { repeated: true };
    throw new GiftError(contents.kind === 'sticker' ? 'This sticker is already waiting in their pond.' :
      'Check your flies or choose a different gift. This one may already be waiting for them.');
  }
  if (contents.kind === 'sticker' && contents.plus) await recordPlusEarned(userId, 'stickers', { used: true });
  if (to) {
    void notifyFriendUpdate(to);
    void sendBuddyPush(to, { path: '/', type: contents.kind === 'sticker' ? 'friend_sticker' : 'friend_gift',
      mail: 'gift:' + parcel.id, from: user.name || user.frogName });
  }
  if (contents.price > 0) await recordAnalyticsEvent({ userId, name: 'fly_spent',
    properties: { source: 'friend_gift', fly_amount: contents.price, is_premium: plus },
  }).catch(() => {});
  return { id: parcel.id, friendCode };
}

// Only the original recipient can reply, including when they claimed a link.
// Consume the reply and enqueue its sticker in the same write.
export async function thankForGift(userId: string, id: string, stickerId: unknown, note: unknown) {
  const me = await UserModel.findById(userId).select('name frogName premiumUntil +pondReplies').lean();
  const reply = me?.pondReplies?.find(entry => entry.id === id);
  if (!me || !reply) throw new GiftError('This gift is unavailable or you already sent thanks.');
  const sticker = todaysSticker(stickerId, isPremiumActive(me.premiumUntil));
  const thankYouNote = THANK_YOU_NOTES.find(n => n === note);
  if (!thankYouNote) throw new GiftError('Choose a thank-you note.', 400);
  if (!await UserModel.exists({ _id: reply.to })) throw new GiftError('This friend is unavailable.', 404);
  const parcel: Parcel = {
    id: randomBytes(16).toString('hex'), to: reply.to, createdAt: Date.now(), thankYouNote,
    contents: { ...sticker, kind: 'sticker', price: 0 },
  };
  const result = await UserModel.updateOne({
    _id: userId, 'pondReplies.id': id,
    ...(sticker.plus && { premiumUntil: { $gt: new Date() } }),
  }, { $pull: { pondReplies: { id } }, $push: { pondParcels: parcel } });
  if (!result.modifiedCount) throw new GiftError('Check your Plus status or whether you already sent thanks.');
  void notifyFriendUpdate(reply.to);
  void sendBuddyPush(reply.to, { path: '/', type: 'friend_thanks', mail: 'gift:' + parcel.id, from: me.name || me.frogName });
  return { sent: true };
}

async function findParcel(id: string) {
  const owner = await UserModel.findOne({ 'pondParcels.id': id }).select('name frogName +pondParcels').lean();
  const parcel = owner?.pondParcels?.find(p => p.id === id);
  if (!owner || !parcel) throw new GiftError('This gift was already opened or cancelled.', 404);
  return { owner, parcel };
}

export async function cancelGiftLink(userId: string, id: string) {
  const { owner, parcel } = await findParcel(id);
  if (owner._id !== userId || parcel.to !== null) throw new GiftError('This link is no longer available.');
  const result = await UserModel.updateOne(
    { _id: userId, pondParcels: { $elemMatch: { id, to: null } } },
    { $pull: { pondParcels: { id } }, $inc: { 'wardrobe.flies': parcel.contents.price } },
  );
  if (!result.modifiedCount) throw new GiftError('This link is no longer available.');
  return { refunded: parcel.contents.price };
}

export async function pinSticker(userId: string, id: string, remove: boolean, place?: StickerPlace) {
  if (remove) {
    // A stale unpin must never remove a newer selection on either page.
    for (const target of place ? [place] : ['home', 'friends']) {
      const key = 'pondPin.' + target;
      await UserModel.updateOne({
        _id: userId, $or: [{ [key + '.id']: id }, { [key]: { $exists: false }, 'pondPin.id': id }],
      }, { $set: { [key]: null } });
    }
    return { pinned: false };
  }
  const me = await UserModel.findById(userId).select('_id +pondStickers').lean();
  const found = me?.pondStickers?.find(s => s.id === id && s.expiresAt > Date.now());
  if (!found) throw new GiftError('This sticker has expired.');
  const { sticker, expiresAt } = found;
  const pin = { id, sticker, expiresAt };
  await UserModel.updateOne({ _id: userId }, { $set: place
    ? { ['pondPin.' + place]: pin }
    : { pondPin: { home: pin, friends: pin } } });
  return { pinned: true };
}

export async function openGift(userId: string, id: string, preview: boolean, display = false, place?: StickerPlace) {
  const { owner, parcel } = await findParcel(id);
  if (owner._id === userId) throw new GiftError('Share this link with a friend to open it.', 403);
  if (parcel.to !== null && parcel.to !== userId) throw new GiftError('This gift is for someone else.', 403);
  const from = owner.name || owner.frogName || 'A friend';
  if (preview) return { from };
  const target = await UserModel.findById(userId).select('wardrobe.inventoryHistory wardrobe.wishlist room').lean();
  if (!target) throw new GiftError('Please finish signing up first.', 409);

  // Bind a one-use link before granting. A retry by the winner can finish a partial delivery.
  if (parcel.to === null) {
    const bound = await UserModel.updateOne(
      { _id: owner._id, pondParcels: { $elemMatch: { id, to: null } } },
      { $set: { 'pondParcels.$.to': userId } },
    );
    if (!bound.modifiedCount) throw new GiftError('This link is no longer available.');
  }
  const item = parcel.contents;
  const sticker = item.kind === 'sticker' ? item : parcel.attachedSticker;
  const note = parcel.thankYouNote ?? parcel.note;
  const pin = sticker ? { id, sticker: sticker.id, expiresAt: Date.now() + STICKER_LIFETIME } : null;
  const add: Record<string, string> = { pondReceipts: id };
  const set: Record<string, unknown> = {};
  const inc: Record<string, number> = {};
  if (pin && display && item.kind === 'sticker') {
    if (place) set['pondPin.' + place] = pin;
    else set.pondPin = { home: pin, friends: pin };
  }
  if (sticker) {
    inc[`stickerBook.${sticker.id}.count`] = 1;
    set[`stickerBook.${sticker.id}.from`] = from;
    set[`stickerBook.${sticker.id}.at`] = Date.now();
  }
  if (item.kind === 'furniture') {
    const grant = furnitureGrant(target.room, [item.id]);
    Object.assign(inc, grant.inc);
    Object.assign(set, grant.set);
  } else if (item.kind === 'item') {
    inc[`wardrobe.inventory.${item.id}`] = 1;
    if (!target.wardrobe?.inventoryHistory?.[item.id]) set[`wardrobe.inventoryHistory.${item.id}`] = new Date().toISOString();
    add['wardrobe.unseenItems'] = item.id;
  }
  const legacy = target.wardrobe?.wishlist;
  const clear = item.kind === 'item' && legacy?.kind === 'item' && legacy.itemId === item.id;
  // Receipt and inventory change are inseparable. Cleanup can safely run again after a crash.
  const grant = await UserModel.updateOne(
    { _id: userId, pondReceipts: { $ne: id }, ...(clear && { 'wardrobe.wishlist': legacy }) },
    {
      $addToSet: add, $inc: inc, $set: set,
      $push: {
        ...(pin && { pondStickers: { ...pin, from, ...(note && { note }) } }),
        ...(item.kind !== 'sticker' && { pondReplies: { id, to: owner._id } }),
      },
      ...(item.kind === 'item' && { $pull: { 'wardrobe.wishlistItems': { kind: 'item', itemId: item.id } } }),
      ...(clear && { $unset: { 'wardrobe.wishlist': '' } }),
    },
  );
  if (!grant.modifiedCount && !await UserModel.exists({ _id: userId, pondReceipts: id })) {
    throw new GiftError('Your inventory changed. Try again.');
  }
  if (grant.modifiedCount) {
    await recordFriendMail(owner._id, userId, parcel).catch((error) => console.error('Could not note this gift:', error));
  }
  await UserModel.updateOne({ _id: owner._id }, { $pull: { pondParcels: { id } } });
  if (pin) await UserModel.updateOne({ _id: userId }, { $pull: { pondStickers: { expiresAt: { $lte: Date.now() } } } });
  void notifyFriendUpdate(owner._id);
  return { contents: item, from, note: parcel.note, attachedSticker: parcel.attachedSticker, thankYouNote: parcel.thankYouNote };
}
