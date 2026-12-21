export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { isPremiumUser } from '@/lib/quests/engine';
import { getZonedToday } from '@/lib/utils';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import {
  applyMonthlyGrant,
  buildShieldView,
  grantShields,
  loadShieldConfig,
  markOfferDismissed,
  markOfferPurchased,
  markOfferShown,
  readShieldState,
  shieldCapFor,
} from '@/lib/shields/engine';

function timezoneFrom(value: unknown) {
  return typeof value === 'string' && value ? value : 'UTC';
}

export async function GET(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectMongo();
  const config = await loadShieldConfig();
  const user = await UserModel.findById(userId)
    .select('quests premiumUntil wardrobe.flies')
    .lean();
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const todayKey = getZonedToday(
    timezoneFrom(req.nextUrl.searchParams.get('timezone')),
  );
  const isPremium = isPremiumUser(user);
  const state = applyMonthlyGrant(
    readShieldState(user),
    config,
    isPremium,
    todayKey,
  );
  return NextResponse.json({
    shields: buildShieldView({ state, config, isPremium, todayKey }),
    flyBalance: Math.max(0, Number(user.wardrobe?.flies) || 0),
  });
}

/**
 * Buys one shield, or the two-pack. There is no ad path and no equip step: the
 * only thing a user ever does with a shield is pay for it, and the only thing
 * it ever does is spend itself on a miss.
 */
export async function POST(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const todayKey = getZonedToday(timezoneFrom(body?.timezone));
    const action = body?.action;
    const quantity = body?.quantity;
    if (action !== 'dismiss' && (action !== 'buy' || (quantity !== 1 && quantity !== 2))) {
      return NextResponse.json({ error: 'Choose one or two Lily Pads.' }, { status: 400 });
    }

    await connectMongo();
    const config = await loadShieldConfig();
    // Lean keeps empty rescue maps intact for the exact-match update below.
    const user = await UserModel.findById(userId)
      .select('quests premiumUntil wardrobe.flies')
      .lean();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const isPremium = isPremiumUser(user);
    let state = applyMonthlyGrant(
      readShieldState(user),
      config,
      isPremium,
      todayKey,
    );

    const raw = user.quests as {
      shields?: unknown;
      loginStreak?: { freezes?: number };
      pactStreak?: { shields?: number };
    } | undefined;
    // Match the exact pool we read, including any unmigrated stock. Never
    // replace a concurrent check-in or overwrite the rest of the wardrobe.
    const match = {
      _id: userId,
      'quests.shields': raw?.shields ?? null,
      'quests.loginStreak.freezes': raw?.loginStreak?.freezes ?? null,
      'quests.pactStreak.shields': raw?.pactStreak?.shields ?? null,
      premiumUntil: user.premiumUntil ?? null,
    };
    const legacy = { 'quests.loginStreak.freezes': '', 'quests.pactStreak.shields': '' };
    if (action === 'dismiss') {
      state = markOfferDismissed(markOfferShown(state, todayKey));
      await UserModel.updateOne(match, { $set: { 'quests.shields': state }, $unset: legacy });
      return NextResponse.json({
        shields: buildShieldView({ state, config, isPremium, todayKey }),
      });
    }

    if (!config.isActive) {
      return NextResponse.json(
        { error: 'Lily Pads are unavailable right now.' },
        { status: 400 },
      );
    }

    const cap = shieldCapFor(config, isPremium);
    if (state.count + quantity > cap) {
      return NextResponse.json(
        { error: `You can only hold ${cap} Lily Pad${cap === 1 ? '' : 's'}` },
        { status: 409 },
      );
    }

    const price =
      quantity === 2 ? config.twoPackPriceFlies : config.priceFlies;
    if ((body.expectedPrice != null && body.expectedPrice !== price) ||
        (body.expectedCount != null && body.expectedCount !== state.count)) {
      return NextResponse.json(
        { error: 'The price or your Lily Pad count changed. Check before buying.' },
        { status: 409 },
      );
    }
    const balance = Math.max(0, Number(user.wardrobe?.flies) || 0);
    if (balance < price) {
      return NextResponse.json({ error: 'Not enough flies' }, { status: 400 });
    }

    state = markOfferPurchased(
      grantShields(state, config, isPremium, quantity),
      todayKey,
    );
    const purchase = await UserModel.updateOne(
      { ...match, 'wardrobe.flies': balance },
      {
        $inc: { 'wardrobe.flies': -price },
        $set: { 'quests.shields': state },
        $unset: legacy,
      },
    );
    if (!purchase.modifiedCount) {
      return NextResponse.json(
        { error: 'Your balance changed. Check it and try again.' },
        { status: 409 },
      );
    }

    await recordAnalyticsEvent({
      userId,
      name: 'fly_spent',
      properties: {
        source: 'shield',
        fly_amount: price,
        quantity,
        is_premium: isPremium,
      },
    }).catch((error) => console.error('Lily Pad analytics failed', error));

    return NextResponse.json({
      shields: buildShieldView({ state, config, isPremium, todayKey }),
      flyBalance: balance - price,
    });
  } catch (error) {
    console.error('Lily Pad request failed', error);
    return NextResponse.json(
      { error: 'Couldn’t confirm your Lily Pads. Check your balance.' },
      { status: 500 },
    );
  }
}
