import mongoose, { Schema, type Model } from 'mongoose';
import type { CampaignRewardGrant } from '@/lib/campaigns/types';

export type OfferCheckoutDoc = {
  token: string;
  userId: string;
  campaignId: string;
  campaignName: string;
  optionId: string;
  optionLabel: string;
  ref: string;
  grants: CampaignRewardGrant[];
  status: 'open' | 'cancelled';
  startedAt: Date;
  eventId?: string;
};

const OfferCheckoutSchema = new Schema<OfferCheckoutDoc>(
  {
    token: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    campaignId: { type: String, required: true },
    campaignName: { type: String, default: '' },
    optionId: { type: String, required: true },
    optionLabel: { type: String, default: '' },
    ref: { type: String, required: true },
    grants: { type: Schema.Types.Mixed, default: [] },
    status: { type: String, enum: ['open', 'cancelled'], default: 'open' },
    startedAt: { type: Date, required: true },
    eventId: { type: String, default: undefined },
  },
  { collection: 'offerCheckouts' },
);

OfferCheckoutSchema.index({ userId: 1, ref: 1, startedAt: -1 });
OfferCheckoutSchema.index({ eventId: 1 }, { unique: true, sparse: true });

const OfferCheckoutModel: Model<OfferCheckoutDoc> =
  (mongoose.models.OfferCheckout as Model<OfferCheckoutDoc>) ||
  mongoose.model<OfferCheckoutDoc>('OfferCheckout', OfferCheckoutSchema);

export default OfferCheckoutModel;
