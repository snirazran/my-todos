import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import Campaign from '@/lib/models/Campaign';
import State from '@/lib/models/CampaignUserState';
import OfferCheckout from '@/lib/models/OfferCheckout';
import { buildAudience } from '@/lib/campaigns/audience';
import { resolveOffers } from '@/lib/campaigns/offerCatalog';
import { CTA_ELEMENT_ID, grantsKey } from '@/lib/campaigns/offerContents';
import { evaluateCampaign, personalDeadline } from '@/lib/campaigns/eligibility';

const conflict = (error: string) => NextResponse.json({ error }, { status: 409 });

/** A single conditional write arbitrates both choices across devices. The
 * store webhook is authoritative even when the app exits during checkout. */
export async function POST(req: NextRequest) {
  const user = await requireAuth().catch(() => null);
  if (!user) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body.campaignId !== 'string' || typeof body.ref !== 'string') {
    return conflict('Invalid offer.');
  }
  const { campaignId, ref } = body;
  const userId = user.uid;
  await connectMongo();
  if (body.cancel && typeof body.cancel === 'string') {
    await State.updateOne(
      { userId, campaignId, 'checkout.token': body.cancel, 'checkout.ref': ref,
        'checkout.paid': { $ne: true }, converted: { $ne: true } },
      { $unset: { checkout: 1 } },
    );
    await OfferCheckout.updateOne(
      { token: body.cancel, userId, eventId: { $exists: false } },
      { $set: { status: 'cancelled' } },
    );
    return NextResponse.json({ ok: true });
  }
  const [campaign, state, audience] = await Promise.all([
    Campaign.findOne({ id: campaignId }).lean(),
    State.findOne({ userId, campaignId }).lean(),
    buildAudience(userId, req.headers.get('x-frogress-platform')),
  ]);
  const optionId = typeof body.elementId === 'string' && body.elementId ? body.elementId : CTA_ELEMENT_ID;
  const offers = campaign ? (await resolveOffers([campaign]))[0] : [];
  const offer = offers.find((entry) => entry.elementId === optionId);
  if (!campaign || !state?.firstShownAt || !offer || !ref || offer.ref !== ref) {
    return conflict('This offer changed. Reopen the app to refresh it.');
  }
  if (offer.problem || body.contents !== grantsKey(offer.delivers)) {
    return conflict('Bundle contents changed. Reopen the app to refresh them.');
  }
  const now = new Date();
  const end = personalDeadline(campaign, state);
  // A final allowed impression is still purchasable. Check all other rules.
  if (!evaluateCampaign(campaign, audience, undefined, now).eligible ||
      (end && now.getTime() >= end) || (state.round ?? 0) !== (body.round ?? 0)) {
    return conflict('This offer is no longer available.');
  }
  const token = randomUUID();
  const result = await State.updateOne({
    _id: state._id, firstShownAt: state.firstShownAt,
    converted: { $ne: true }, checkout: { $exists: false },
  }, { $set: { checkout: { token, ref, startedAt: now } } });
  if (!result.modifiedCount) return conflict('This offer was purchased or checkout is already in progress.');
  if (offer.reservable) {
    try {
      await OfferCheckout.create({
        token, userId, campaignId, campaignName: campaign.name, optionId, optionLabel: offer.label,
        ref, grants: offer.delivers, startedAt: now,
      });
    } catch (error) {
      await State.updateOne({ _id: state._id, 'checkout.token': token }, { $unset: { checkout: 1 } });
      throw error;
    }
  }
  return NextResponse.json({ token });
}
