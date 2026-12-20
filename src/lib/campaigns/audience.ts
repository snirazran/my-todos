import connectMongo from '@/lib/mongoose';
import User from '@/lib/models/User';
import CalendarConnection from '@/lib/models/CalendarConnection';
import ApiToken from '@/lib/models/ApiToken';
import OAuthClient from '@/lib/models/OAuthClient';

async function hasClaude(userId: string) {
  const ids = await ApiToken.distinct('clientId', {
    userId, kind: 'refresh', revokedAt: { $exists: false }, expiresAt: { $gt: new Date() },
  });
  if (ids.some((id) => /claude|anthropic/i.test(String(id)))) return true;
  return ids.length > 0 && !!(await OAuthClient.exists({
    clientId: { $in: ids }, clientName: /claude|anthropic/i,
  }));
}
import FlyPurchaseModel from '@/lib/models/FlyPurchase';
import { isAdminEmail } from '@/lib/adminAuth';
import type { CampaignAudience } from '@/lib/campaigns/eligibility';

type PlatformHint = string | null | undefined;

const normalizePlatform = (hint: PlatformHint): CampaignAudience['platform'] => {
  if (hint === 'ios' || hint === 'android' || hint === 'web') return hint;
  return 'unknown';
};

/** The segment facts every campaign targets against, in one round trip. */
export async function buildAudience(
  userId: string,
  platformHint: PlatformHint,
): Promise<CampaignAudience> {
  await connectMongo();
  const [user, paidCount, calendars, claude] = await Promise.all([
    User.findById(userId)
      .select('email createdAt premiumUntil frogName plusSubscription wardrobe.flies')
      .lean<{
        email?: string;
        createdAt?: Date;
        premiumUntil?: Date;
        frogName?: string;
        plusSubscription?: { store?: string; periodType?: string } | null;
        wardrobe?: { flies?: number };
      } | null>(),
    FlyPurchaseModel.exists({ userId }),
    CalendarConnection.distinct('provider', { userId, status: 'active' }),
    hasClaude(userId),
  ]);
  const plus = user?.plusSubscription;
  const paysForPlus =
    !!plus?.store && plus.store !== 'promotional' && plus.periodType !== 'trial';

  const createdAt = user?.createdAt ? new Date(user.createdAt) : new Date();
  const daysSinceSignup = Math.max(
    0,
    Math.floor((Date.now() - createdAt.getTime()) / 86_400_000),
  );

  return {
    userId,
    platform: normalizePlatform(platformHint),
    balance: Number(user?.wardrobe?.flies ?? 0),
    hasPaid: !!paidCount || paysForPlus,
    connections: { google: calendars.includes('google'), apple: calendars.includes('apple'), calendar: calendars.length > 0, claude },
    isPlus: !!user?.premiumUntil && new Date(user.premiumUntil) > new Date(),
    daysSinceSignup,
    isAdmin: isAdminEmail(user?.email ?? null),
    frogName: user?.frogName || '',
  };
}
