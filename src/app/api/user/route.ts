export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { ChatWrite } from '@/lib/models/ChatWrite';
import { requireUserId, requireAuth } from '@/lib/auth';
import UserModel, { type UserDoc } from '@/lib/models/User';
import TaskModel from '@/lib/models/Task';
import QuestModel from '@/lib/models/Quest';
import JournalNoteModel from '@/lib/models/JournalNote';
import PromptAnswerModel from '@/lib/models/PromptAnswer';
import PromptVoteModel from '@/lib/models/PromptVote';
import ReferralModel from '@/lib/models/Referral';
import { getAdminAuth } from '@/lib/firebaseAdmin';
import connectMongo from '@/lib/mongoose';
import { MAX_HUNGER_MS, TASK_HUNGER_REWARD_MS } from '@/lib/hungerLogic';
import { normalizeWeekStart } from '@/lib/weekStart';
import { trialEndingAt } from '@/lib/plus/trialEnding';
import type { PlusSubscriptionSnapshot } from '@/lib/revenuecat';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import AnalyticsEventModel from '@/lib/models/AnalyticsEvent';
import { excludeUserFromStats, isStatsExcludedFrogName } from '@/lib/analytics/statsExclusion';
import FlyPurchaseModel from '@/lib/models/FlyPurchase';
import OfferCheckoutModel from '@/lib/models/OfferCheckout';
import { loadFlyEconomyConfig } from '@/lib/economy/config';
import { adOffersFrom } from '@/lib/adOffers';
import { plusPreviewState } from '@/lib/plus/preview';
import { activeStickerPin } from '@/lib/friends/gifts';
import { COMPANION_NAME_MAX } from '@/lib/companion/name';

export async function GET(req: NextRequest) {
  let uid: string;
  try {
    uid = await requireUserId();
  } catch (error) {
    return NextResponse.json(
      process.env.NODE_ENV === 'production'
        ? { error: 'Unauthorized' }
        : {
            error: 'Unauthorized',
            details: error instanceof Error ? error.message : 'Unknown auth error',
          },
      { status: 401 },
    );
  }

  try {
    await connectMongo();
    
    const user = await UserModel.findById(uid)
      .select('createdAt premiumUntil plusSubscription plusPreview calendarSyncEnabled calendarAccessToken name frogName companionName birthday onboardingCompleted weekStartsOn pondPin smartTags.off')
      .lean();

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const now = new Date();
    const isPremium = user.premiumUntil
      ? new Date(user.premiumUntil) > now
      : false;
    const economy = await loadFlyEconomyConfig();

    return NextResponse.json({
      createdAt: user.createdAt.toISOString(),
      premiumUntil: user.premiumUntil,
      isPremium,
      plusTrialEndsAt: trialEndingAt(
        user.plusSubscription as PlusSubscriptionSnapshot | undefined,
      ),
      calendarSyncEnabled: user.calendarSyncEnabled || false,
      hasCalendarToken: !!user.calendarAccessToken,
      name: user.name ?? null,
      frogName: user.frogName ?? null,
      companionName: user.companionName ?? null,
      stickerPin: activeStickerPin(user.pondPin, 'home'),
      birthday: user.birthday ?? null,
      onboardingCompleted: user.onboardingCompleted ?? null,
      smartTags: !user.smartTags?.off,
      weekStartsOn: normalizeWeekStart((user as { weekStartsOn?: unknown }).weekStartsOn),
      adOffers: adOffersFrom(economy.rewardedAds),
      plusPreview: plusPreviewState(user, now.getTime()),
    });
  } catch (error) {
    console.error('Error fetching user data:', error);
    return NextResponse.json(
      process.env.NODE_ENV === 'production'
        ? { error: 'Failed to load user data' }
        : {
            error: 'Failed to load user data',
            details: error instanceof Error ? error.message : 'Unknown user error',
          },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  let decoded: Awaited<ReturnType<typeof requireAuth>>;
  try {
    decoded = await requireAuth();
  } catch (error) {
    return NextResponse.json(
      process.env.NODE_ENV === 'production'
        ? { error: 'Unauthorized' }
        : {
            error: 'Unauthorized',
            details: error instanceof Error ? error.message : 'Unknown auth error',
          },
      { status: 401 },
    );
  }

  try {
    const { uid, email, name, phone_number: phoneNumber, firebase } = decoded as any;
    const isAnonymous = firebase?.sign_in_provider === 'anonymous';
    await connectMongo();

    const existingUser = await UserModel.findById(uid).lean();
    if (existingUser) {
      const patch: Record<string, unknown> = {};
      if (email && !existingUser.email) patch.email = email;
      if (phoneNumber && !existingUser.phoneNumber) patch.phoneNumber = phoneNumber;
      if (!isAnonymous && existingUser.isGuest) patch.isGuest = false;
      if (Object.keys(patch).length) {
        await UserModel.updateOne({ _id: uid }, { $set: patch });
      }
      return NextResponse.json({
        ok: true,
        isNewUser: false,
        alreadyOnboarded: !!existingUser.onboardingCompleted,
        name: existingUser.name ?? null,
        frogName: existingUser.frogName ?? null,
        user: { ...existingUser, ...patch },
      });
    }

    const now = new Date();
    const newUser = await UserModel.create({
      _id: uid,
      ...(email ? { email } : {}),
      ...(phoneNumber ? { phoneNumber } : {}),
      isGuest: isAnonymous,
      name: name || 'Anonymous Frog',
      createdAt: now,
      wardrobe: {
        equipped: {},
        inventory: {},
        flies: 0,
        hunger: MAX_HUNGER_MS - 2 * TASK_HUNGER_REWARD_MS,
        lastHungerUpdate: now,
        stolenFlies: 0,
      },
      statistics: {
        daily: {
          date: '',
          dailyTasksCount: 0,
          dailyMilestoneGifts: 0,
          completedTaskIds: [],
          taskCountAtLastGift: 0,
        },
      },
      focusProfile: {
        selectedCategoryIds: [],
        categoryTagMap: [],
      },
    });

    await recordAnalyticsEvent({
      userId: uid,
      name: 'account_created',
      properties: { method: isAnonymous ? 'guest' : email ? 'email_or_social' : 'phone' },
    });

    return NextResponse.json({
      ok: true,
      isNewUser: true,
      alreadyOnboarded: false,
      user: newUser,
    });
  } catch (error) {
    console.error('Error syncing user:', error);
    return NextResponse.json(
      process.env.NODE_ENV === 'production'
        ? { error: 'Failed to sync user' }
        : {
            error: 'Failed to sync user',
            details: error instanceof Error ? error.message : 'Unknown user sync error',
          },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  let uid: string;
  try {
    uid = await requireUserId();
  } catch (error) {
    return NextResponse.json(
      process.env.NODE_ENV === 'production'
        ? { error: 'Unauthorized' }
        : {
            error: 'Unauthorized',
            details: error instanceof Error ? error.message : 'Unknown auth error',
          },
      { status: 401 },
    );
  }

  try {
    await connectMongo();

    const body = await req.json();
    const { calendarSyncEnabled, calendarAccessToken, name, frogName, companionName, birthday } = body;

    const updates: any = {};
    if (body.weekStartsOn !== undefined) {
      const { normalizeWeekStart, startOfWeekYMD } = await import('@/lib/weekStart');
      const next = normalizeWeekStart(body.weekStartsOn);
      const existing = await UserModel.findById(uid).select('weekStartsOn').lean();
      const previous = normalizeWeekStart((existing as any)?.weekStartsOn);
      updates.weekStartsOn = next;

      // Saved ("Later") tasks are bucketed by the week they were parked in, so
      // moving the boundary would strand the current bucket. Re-key it.
      if (next !== previous) {
        const { getZonedToday } = await import('@/lib/utils');
        const TaskModel = (await import('@/lib/models/Task')).default;
        const tz =
          typeof body.timezone === 'string' && body.timezone
            ? body.timezone
            : 'UTC';
        const todayKey = getZonedToday(tz);
        const from = startOfWeekYMD(todayKey, previous);
        const to = startOfWeekYMD(todayKey, next);
        if (from !== to) {
          await TaskModel.updateMany(
            { userId: uid, type: 'backlog', weekStart: from },
            { $set: { weekStart: to } },
          );
        }
      }
    }
    if (typeof body.smartTags === 'boolean') {
      updates['smartTags.off'] = !body.smartTags;
    }
    if (typeof calendarSyncEnabled === 'boolean') {
      updates.calendarSyncEnabled = calendarSyncEnabled;
    }
    if (calendarAccessToken !== undefined) {
      updates.calendarAccessToken = calendarAccessToken;
    }
    if (typeof name === 'string') {
      const trimmed = name.trim().slice(0, 40);
      if (trimmed) updates.name = trimmed;
    }
    if (typeof frogName === 'string') {
      const trimmed = frogName.trim().slice(0, 24);
      if (trimmed) updates.frogName = trimmed;
    }
    if (typeof companionName === 'string') {
      const trimmed = companionName.trim().slice(0, COMPANION_NAME_MAX);
      if (trimmed) updates.companionName = trimmed;
    }
    if (typeof birthday === 'string') {
      const trimmed = birthday.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || /^\d{2}-\d{2}$/.test(trimmed)) {
        updates.birthday = trimmed;
      }
    }

    const updatedUser = await UserModel.findByIdAndUpdate(
      uid,
      { $set: updates },
      { new: true },
    ).lean();

    if (!updatedUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (
      isStatsExcludedFrogName(updates.frogName) &&
      updatedUser.excludeFromStats === undefined
    ) {
      await excludeUserFromStats(uid);
    }

    return NextResponse.json({ ok: true, user: updatedUser });
  } catch (error) {
    console.error('Error updating user settings:', error);
    return NextResponse.json(
      process.env.NODE_ENV === 'production'
        ? { error: 'Failed to update user settings' }
        : {
            error: 'Failed to update user settings',
            details: error instanceof Error ? error.message : 'Unknown user update error',
          },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  let uid: string;
  try {
    uid = await requireUserId();
  } catch (error) {
    return NextResponse.json(
      process.env.NODE_ENV === 'production'
        ? { error: 'Unauthorized' }
        : {
            error: 'Unauthorized',
            details: error instanceof Error ? error.message : 'Unknown auth error',
          },
      { status: 401 },
    );
  }

  try {
    await connectMongo();

    const linkedAnonymousIds = await AnalyticsEventModel.distinct('anonymousId', {
      userId: uid,
      anonymousId: { $exists: true },
    });

    await Promise.all([
      TaskModel.deleteMany({ userId: uid }),
      ChatWrite.deleteMany({ userId: uid }),
      QuestModel.deleteMany({ userId: uid }),
      JournalNoteModel.deleteMany({ userId: uid }),
      PromptAnswerModel.deleteMany({ userId: uid }),
      PromptVoteModel.deleteMany({ $or: [{ voterId: uid }, { ownerId: uid }] }),
      ReferralModel.deleteMany({ inviterId: uid }),
      ReferralModel.updateMany({ claimedByUserId: uid }, { $set: { claimedByUserId: null } }),
      AnalyticsEventModel.deleteMany({
        $or: [
          { userId: uid },
          ...(linkedAnonymousIds.length ? [{ anonymousId: { $in: linkedAnonymousIds } }] : []),
        ],
      }),
      FlyPurchaseModel.deleteMany({ userId: uid }),
      OfferCheckoutModel.deleteMany({ userId: uid }),
    ]);

    await UserModel.deleteOne({ _id: uid });

    try {
      await getAdminAuth().deleteUser(uid);
    } catch (err) {
      console.warn('Failed to delete firebase auth user', err);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting user account:', error);
    return NextResponse.json(
      process.env.NODE_ENV === 'production'
        ? { error: 'Failed to delete account' }
        : {
            error: 'Failed to delete account',
            details: error instanceof Error ? error.message : 'Unknown delete error',
          },
      { status: 500 },
    );
  }
}
