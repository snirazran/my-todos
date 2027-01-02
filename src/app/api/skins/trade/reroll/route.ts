import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { roomConceptFor, roomPrizeOptions } from '@/lib/room/conceptServer';
import dbConnect from '@/lib/mongoose';
import User from '@/lib/models/User';
import { getRewardPool, type PrizeKind } from '@/lib/skins/gifts';
import { ensureTradeModifiersConfig } from '@/lib/models/TradeModifiersConfig';
import { pickTradeReward } from '@/lib/skins/tradeRewards';
import { readWishlistPins, wishlistPinKey } from '@/lib/skins/wishlist';
import { dropFromWishlist } from '@/lib/skins/wishlistServer';
import { clearGiftLuckForPrizes } from '@/lib/skins/giftLuck';
import type { Rarity } from '@/lib/skins/catalog';
import { DOUBLE_CLAIM_WINDOW_MS } from '@/lib/rewards/adDouble';
import { consumeAdView, refundAdView } from '@/lib/rewards/adBudget';
import { isPremiumActive } from '@/lib/skins/dailyDeal';
import { furnitureCounts } from '@/lib/room/furniture';
import { applyFurnitureDelta } from '@/lib/room/furnitureServer';
import { recordPlusEarned } from '@/lib/plus/earned';

export async function POST(req: NextRequest) {
  let userId: string;
  let roomConcept = false;
  try {
    const auth = await requireAuth();
    userId = auth.uid;
    roomConcept = roomConceptFor(auth.email);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { claimId?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* handled below */
  }
  const claimId = String(body.claimId ?? '');
  if (!claimId) {
    return NextResponse.json({ error: 'Missing claimId' }, { status: 400 });
  }

  try {
    await dbConnect();
    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const claim = (user as any).tradeRerollClaim as
      | {
          id: string;
          rewardId: string;
          rewardKind: 'item' | 'background' | 'furniture';
          rarity: string;
          used: boolean;
          createdAt: Date | string;
        }
      | undefined;
    if (!claim || claim.id !== claimId || claim.used) {
      return NextResponse.json({ granted: false });
    }
    const age = Date.now() - new Date(claim.createdAt).getTime();
    if (age > DOUBLE_CLAIM_WINDOW_MS) {
      return NextResponse.json({ granted: false });
    }

    const itemInv = user.wardrobe?.inventory ?? {};
    const bgInv = user.wardrobe?.backgrounds?.inventory ?? {};
    const roomInv = furnitureCounts((user as any).room);
    const ownedCount =
      claim.rewardKind === 'furniture'
        ? roomInv[claim.rewardId] || 0
        : claim.rewardKind === 'background'
          ? bgInv[claim.rewardId] || 0
          : itemInv[claim.rewardId] || 0;
    if (ownedCount < 1) {
      return NextResponse.json({ granted: false });
    }

    const premium = isPremiumActive(user.premiumUntil);
    if (!premium) {
      const spend = await consumeAdView({
        userId,
        placement: 'trade_reroll',
        premium: false,
      });
      if (!spend.ok) {
        return NextResponse.json({ granted: false, reason: spend.reason });
      }
    }
    const refund = async () => {
      if (!premium) await refundAdView({ userId, placement: 'trade_reroll' });
    };

    const [pool, modifiers] = await Promise.all([
      getRewardPool(new Date(), roomPrizeOptions(roomConcept)),
      ensureTradeModifiersConfig(),
    ]);
    const owns = (prize: { kind: string; id: string }) =>
      ((prize.kind === 'furniture'
        ? roomInv[prize.id]
        : prize.kind === 'background'
          ? bgInv[prize.id]
          : itemInv[prize.id]) || 0) > 0;
    const furnitureClaim = claim.rewardKind === 'furniture';
    const kindPool = pool.filter((p) => (p.kind === 'furniture') === furnitureClaim);
    const wishlistKeys = new Set(
      readWishlistPins(user.wardrobe).map((pin) => wishlistPinKey(pin)),
    );
    const draw = (exclude: { kind: PrizeKind; id: string } | null) =>
      pickTradeReward({
        pool: kindPool,
        rarity: claim.rarity as Rarity,
        owns,
        wishlistKeys,
        modifiers,
        exclude: exclude as any,
      });
    const excluded = { kind: claim.rewardKind, id: claim.rewardId };
    const reward = draw(excluded) ?? draw(null);
    if (!reward) {
      await refund();
      return NextResponse.json(
        { error: `No prizes for rarity ${claim.rarity}` },
        { status: 500 },
      );
    }

    const locked = await User.updateOne(
      { _id: userId, 'tradeRerollClaim.id': claimId, 'tradeRerollClaim.used': false },
      { $set: { 'tradeRerollClaim.used': true } },
    );
    if (locked.modifiedCount === 0) {
      await refund();
      return NextResponse.json({ granted: false });
    }

    if (!user.wardrobe) {
      user.wardrobe = { equipped: {}, inventory: {}, unseenItems: [], flies: 0 };
    }
    user.wardrobe.inventory = user.wardrobe.inventory ?? {};
    if (!user.wardrobe.backgrounds) {
      user.wardrobe.backgrounds = { equipped: null, inventory: {} };
    }
    user.wardrobe.backgrounds.inventory =
      user.wardrobe.backgrounds.inventory ?? {};
    user.wardrobe.unseenItems = user.wardrobe.unseenItems ?? [];

    const roomDelta: Record<string, number> = {};
    if (claim.rewardKind === 'furniture') {
      roomDelta[claim.rewardId] = -1;
    } else if (claim.rewardKind === 'background') {
      const next = (user.wardrobe.backgrounds.inventory[claim.rewardId] || 0) - 1;
      if (next <= 0) delete user.wardrobe.backgrounds.inventory[claim.rewardId];
      else user.wardrobe.backgrounds.inventory[claim.rewardId] = next;
    } else {
      const next = (user.wardrobe.inventory[claim.rewardId] || 0) - 1;
      if (next <= 0) {
        delete user.wardrobe.inventory[claim.rewardId];
        user.wardrobe.unseenItems = user.wardrobe.unseenItems.filter(
          (id: string) => id !== claim.rewardId,
        );
      } else {
        user.wardrobe.inventory[claim.rewardId] = next;
      }
    }

    if (reward.kind === 'furniture') {
      roomDelta[reward.id] = (roomDelta[reward.id] ?? 0) + 1;
    } else if (reward.kind === 'background') {
      user.wardrobe.backgrounds.inventory[reward.id] =
        (user.wardrobe.backgrounds.inventory[reward.id] || 0) + 1;
    } else {
      user.wardrobe.inventory[reward.id] =
        (user.wardrobe.inventory[reward.id] || 0) + 1;
      if (!user.wardrobe.inventoryHistory) user.wardrobe.inventoryHistory = {};
      if (!user.wardrobe.inventoryHistory[reward.id]) {
        user.wardrobe.inventoryHistory[reward.id] = new Date().toISOString();
      }
      if (!user.wardrobe.unseenItems.includes(reward.id)) {
        user.wardrobe.unseenItems.push(reward.id);
      }
      user.markModified('wardrobe.inventoryHistory');
    }
    user.markModified('wardrobe.unseenItems');
    user.markModified('wardrobe.inventory');
    user.markModified('wardrobe.backgrounds');

    if (Object.keys(roomDelta).length > 0) {
      (user as any).room = applyFurnitureDelta((user as any).room, roomDelta);
      user.markModified('room');
    }
    (user as any).tradeRerollClaim = { ...claim, used: true };
    user.markModified('tradeRerollClaim');
    await user.save();
    if (reward.kind !== 'furniture') {
      await dropFromWishlist(userId, user.wardrobe, reward.id, reward.kind);
    }
    await clearGiftLuckForPrizes(userId, [reward.rarity]);
    if (premium) await recordPlusEarned(userId, 'reroll', { used: true });

    const owned =
      (reward.kind === 'furniture'
        ? furnitureCounts((user as any).room)[reward.id]
        : reward.kind === 'background'
          ? user.wardrobe.backgrounds.inventory[reward.id]
          : user.wardrobe.inventory[reward.id]) || 1;
    return NextResponse.json({ granted: true, reward: { ...reward, owned } });
  } catch (error) {
    console.error('Trade reroll error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
