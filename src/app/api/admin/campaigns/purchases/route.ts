import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUserId } from '@/lib/adminAuth';
import connectMongo from '@/lib/mongoose';
import FlyPurchaseModel, { type FlyPurchaseDoc } from '@/lib/models/FlyPurchase';
import UserModel from '@/lib/models/User';
import type {
  OfferOptionTotal,
  OfferPurchaseRow,
  OfferPurchasesResponse,
} from '@/lib/campaigns/offerPurchases';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

const isSandbox = (purchase: FlyPurchaseDoc) => purchase.environment === 'SANDBOX';

export async function GET(req: NextRequest) {
  try {
    await requireAdminUserId();
  } catch {
    return json({ error: 'Unauthorized' }, 401);
  }

  try {
    const campaignId = req.nextUrl.searchParams.get('campaignId')?.trim().slice(0, 64);
    if (!campaignId) return json({ error: 'Missing campaign' }, 400);

    await connectMongo();
    const [recent, undelivered, grouped] = await Promise.all([
      FlyPurchaseModel.find({ campaignId }).sort({ purchasedAt: -1 }).limit(25).lean<FlyPurchaseDoc[]>(),
      FlyPurchaseModel.find({ undelivered: true, refundedAt: { $exists: false } })
        .sort({ purchasedAt: -1 })
        .limit(25)
        .lean<FlyPurchaseDoc[]>(),
      FlyPurchaseModel.aggregate<Omit<OfferOptionTotal, 'optionId' | 'grants'> & {
        _id: Pick<OfferOptionTotal, 'optionId' | 'grants'>;
      }>([
        { $match: { campaignId, environment: { $ne: 'SANDBOX' } } },
        { $sort: { purchasedAt: 1 } },
        {
          $group: {
            _id: { optionId: '$optionId', grants: '$grants' },
            optionLabel: { $last: '$optionLabel' },
            count: { $sum: 1 },
            refunded: { $sum: { $cond: [{ $ifNull: ['$refundedAt', false] }, 1, 0] } },
            revenueUsd: {
              $sum: { $cond: [{ $ifNull: ['$refundedAt', false] }, 0, { $ifNull: ['$revenueUsd', 0] }] },
            },
          },
        },
        { $sort: { count: -1 } },
      ]),
    ]);

    const userIds = Array.from(new Set([...recent, ...undelivered].map((purchase) => purchase.userId)));
    const users = await UserModel.find({ _id: { $in: userIds } })
      .select('email')
      .lean<{ _id: unknown; email?: string }[]>();
    const emails = new Map(users.map((user) => [String(user._id), user.email ?? '']));

    const row = (purchase: FlyPurchaseDoc): OfferPurchaseRow => ({
      id: purchase.eventId,
      email: emails.get(purchase.userId) || purchase.userId,
      optionId: purchase.optionId ?? '',
      optionLabel: purchase.optionLabel ?? '',
      productId: purchase.productId,
      grants: purchase.grants ?? [],
      revenueUsd: purchase.revenueUsd ?? null,
      store: purchase.store ?? '',
      sandbox: isSandbox(purchase),
      transactionId: purchase.transactionId ?? '',
      purchasedAt: new Date(purchase.purchasedAt).toISOString(),
      refundedAt: purchase.refundedAt ? new Date(purchase.refundedAt).toISOString() : null,
    });

    const body: OfferPurchasesResponse = {
      purchases: recent.map(row),
      totals: grouped.map(({ _id, ...total }) => ({
        ...total,
        optionId: _id.optionId ?? '',
        grants: _id.grants ?? [],
      })),
      undelivered: undelivered.map(row),
    };
    return json(body);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Load failed' }, 500);
  }
}
