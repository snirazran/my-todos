import FlyPurchaseModel from '@/lib/models/FlyPurchase';
import OfferCheckoutModel, { type OfferCheckoutDoc } from '@/lib/models/OfferCheckout';

const CLOCK_SKEW_MS = 5 * 60_000;

const PASSES: { status: OfferCheckoutDoc['status']; skew: number }[] = [
  { status: 'open', skew: 0 },
  { status: 'open', skew: CLOCK_SKEW_MS },
  { status: 'cancelled', skew: CLOCK_SKEW_MS },
];

export async function claimCheckout(
  userId: string,
  refs: string[],
  eventId: string,
  purchasedAt: Date,
): Promise<OfferCheckoutDoc | null> {
  const claimed = () => OfferCheckoutModel.findOne({ userId, eventId }).lean<OfferCheckoutDoc | null>();
  const existing = await claimed();
  if (existing) return existing;
  if (!refs.length || (await FlyPurchaseModel.exists({ eventId }))) return null;

  try {
    for (const { status, skew } of PASSES) {
      const checkout = await OfferCheckoutModel.findOneAndUpdate(
        {
          userId,
          ref: { $in: refs },
          status,
          eventId: { $exists: false },
          startedAt: { $lte: new Date(purchasedAt.getTime() + skew) },
        },
        { $set: { eventId } },
        { sort: { startedAt: -1 }, new: true },
      ).lean<OfferCheckoutDoc | null>();
      if (checkout) return checkout;
    }
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) return claimed();
    throw error;
  }
  return null;
}
