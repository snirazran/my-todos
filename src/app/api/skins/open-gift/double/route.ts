import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { roomConceptFor, roomPrizeOptions } from '@/lib/room/conceptServer';
import connectMongo from '@/lib/mongoose';
import UserModel, { type UserDoc } from '@/lib/models/User';
import { getGiftConfig, getRewardPool, rollGiftPrize } from '@/lib/skins/gifts';
import { ensureGiftRulesConfig } from '@/lib/models/GiftRulesConfig';
import { giftLuckUpdate, readUserGiftLuck } from '@/lib/skins/giftLuck';
import { readWishlistPins, wishlistPinKey } from '@/lib/skins/wishlist';
import { dropFromWishlist } from '@/lib/skins/wishlistServer';
import { DOUBLE_CLAIM_WINDOW_MS, type AdDoubleClaim } from '@/lib/rewards/adDouble';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { consumeAdView, refundAdView } from '@/lib/rewards/adBudget';
import { furnitureCounts } from '@/lib/room/furniture';
import { furnitureGrant } from '@/lib/room/furnitureServer';
import { isPremiumActive } from '@/lib/skins/dailyDeal';

const json = (body: unknown, init = 200) =>
  NextResponse.json(body, { status: init });

type GiftDoubleClaim = {
  id: string;
  giftBoxId: string;
  doubled: boolean;
  createdAt: Date | string;
};

type LeanUser = UserDoc & {
  _id: string;
  giftDoubleClaim?: GiftDoubleClaim;
  adDoubleClaim?: AdDoubleClaim;
};

async function grantBundledFlies(user: LeanUser, flyClaimId: string, premium: boolean) {
  const claim = user.adDoubleClaim;
  if (!claim || claim.id !== flyClaimId || claim.doubled || !(claim.fliesGranted > 0)) {
    return null;
  }
  if (Date.now() - new Date(claim.createdAt).getTime() > DOUBLE_CLAIM_WINDOW_MS) {
    return null;
  }
  const updated = await UserModel.findOneAndUpdate(
    { _id: user._id, 'adDoubleClaim.id': flyClaimId, 'adDoubleClaim.doubled': false },
    {
      $set: { 'adDoubleClaim.doubled': true },
      $inc: { 'wardrobe.flies': claim.fliesGranted },
    },
    { returnDocument: 'after', projection: { 'wardrobe.flies': 1 } },
  ).lean<{ wardrobe?: { flies?: number } }>();
  if (!updated) return null;
  await recordAnalyticsEvent({
    userId: String(user._id),
    name: 'fly_earned',
    properties: {
      source: 'rewarded_ad_double',
      fly_amount: claim.fliesGranted,
      is_premium: premium,
    },
  });
  return {
    fliesGranted: claim.fliesGranted,
    flyBalanceAfter: updated.wardrobe?.flies ?? 0,
  };
}

export async function POST(req: NextRequest) {
  let userId: string;
  let roomConcept = false;
  try {
    const auth = await requireAuth();
    userId = auth.uid;
    roomConcept = roomConceptFor(auth.email);
  } catch {
    return json({ error: 'Unauthorized' }, 401);
  }

  let body: { claimId?: string; flyClaimId?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* handled below */
  }
  const claimId = String(body.claimId ?? '');
  if (!claimId) return json({ error: 'Missing claimId' }, 400);
  const flyClaimId = typeof body.flyClaimId === 'string' ? body.flyClaimId : '';

  try {
    await connectMongo();
    const user = (await UserModel.findById(userId).lean()) as LeanUser | null;
    if (!user) return json({ error: 'User not found' }, 404);

    const claim = user.giftDoubleClaim;
    if (!claim || claim.id !== claimId || claim.doubled) {
      return json({ granted: false });
    }
    const age = Date.now() - new Date(claim.createdAt).getTime();
    if (age > DOUBLE_CLAIM_WINDOW_MS) {
      return json({ granted: false });
    }

    // Plus opens twice on the membership; a free player buys the same second
    // open with one view out of the shared daily ad budget.
    const premium = isPremiumActive(user.premiumUntil);
    if (!premium) {
      const spend = await consumeAdView({
        userId,
        placement: 'gift_double',
        premium: false,
      });
      if (!spend.ok) {
        return json({ granted: false, reason: spend.reason });
      }
    }

    const giftConfig = await getGiftConfig(claim.giftBoxId);
    if (!giftConfig) return json({ error: 'Gift is not configured' }, 400);
    const [prizePool, rules] = await Promise.all([
      getRewardPool(new Date(), roomPrizeOptions(roomConcept)),
      ensureGiftRulesConfig(),
    ]);

    // The ad-funded second open is a full reveal: it feeds Luck and obeys the
    // same duplicate rules as the first one.
    const itemInv = user.wardrobe?.inventory ?? {};
    const bgInv = user.wardrobe?.backgrounds?.inventory ?? {};
    const roomInv = furnitureCounts(user.room);
    const ownedOf = (p: { kind: string; id: string }) =>
      (p.kind === 'furniture'
        ? roomInv[p.id]
        : p.kind === 'background'
          ? bgInv[p.id]
          : itemInv[p.id]) ?? 0;
    const roll = rollGiftPrize({
      config: giftConfig,
      prizePool,
      rules,
      luck: readUserGiftLuck(user),
      owns: (p) => ownedOf(p) > 0,
      wishlistKeys: new Set(
        readWishlistPins(user.wardrobe).map((pin) => wishlistPinKey(pin)),
      ),
    });
    if (!roll) return json({ error: 'Gift has no available drops' }, 400);
    const prize = roll.prize;

    const currentUnseen = user.wardrobe?.unseenItems || [];
    const nextUnseen = [...currentUnseen];
    const inc: Record<string, number> = {};
    const set: Record<string, unknown> = {
      'giftDoubleClaim.doubled': true,
      giftLuck: giftLuckUpdate(roll.luck),
    };
    if (prize.kind === 'furniture') {
      const grant = furnitureGrant(user.room, [prize.id]);
      Object.assign(inc, grant.inc);
      Object.assign(set, grant.set);
    } else if (prize.kind === 'background') {
      inc[`wardrobe.backgrounds.inventory.${prize.id}`] = 1;
    } else {
      inc[`wardrobe.inventory.${prize.id}`] = 1;
      if (!nextUnseen.includes(prize.id)) nextUnseen.push(prize.id);
      set['wardrobe.unseenItems'] = nextUnseen;
      if (!user.wardrobe?.inventoryHistory?.[prize.id]) {
        set[`wardrobe.inventoryHistory.${prize.id}`] = new Date().toISOString();
      }
    }

    const res = await UserModel.updateOne(
      {
        _id: user._id,
        'giftDoubleClaim.id': claimId,
        'giftDoubleClaim.doubled': false,
      },
      { $inc: inc, $set: set },
    );
    if (res.modifiedCount === 0) {
      if (!premium) await refundAdView({ userId, placement: 'gift_double' });
      return json({ granted: false });
    }

    if (prize.kind !== 'furniture') {
      await dropFromWishlist(userId, user.wardrobe, prize.id, prize.kind);
    }

    const flies = flyClaimId
      ? await grantBundledFlies(user, flyClaimId, premium).catch((err) => {
          console.error('Bundled fly double failed:', err);
          return null;
        })
      : null;

    return json({
      granted: true,
      ok: true,
      prize,
      flies,
      prizeMeta: {
        duplicate: roll.duplicate,
        owned: ownedOf(prize) + 1,
        fromWishlist: roll.viaWishlist,
        tierBumped: roll.tierBumped,
      },
    });
  } catch (err) {
    console.error('Gift double failed:', err);
    return json({ error: 'Double failed' }, 500);
  }
}
