import mongoose, { Schema, type Model } from 'mongoose';
import type { CampaignRewardGrant } from '@/lib/campaigns/types';

export interface FlyPurchaseDoc {
  eventId: string;
  transactionId?: string;
  userId: string;
  packId: string;
  productId: string;
  flies: number;
  kind?: 'pack' | 'bundle';
  grants?: CampaignRewardGrant[];
  campaignId?: string;
  campaignName?: string;
  optionId?: string;
  optionLabel?: string;
  checkoutToken?: string;
  undelivered?: boolean;
  revenueUsd?: number;
  store?: string;
  environment?: string;
  purchasedAt: Date;
  grantedAt: Date;
  refundEventId?: string;
  refundedAt?: Date;
}

const FlyPurchaseSchema = new Schema<FlyPurchaseDoc>(
  {
    eventId: { type: String, required: true, unique: true },
    transactionId: { type: String, default: undefined },
    userId: { type: String, required: true, index: true },
    packId: { type: String, required: true },
    productId: { type: String, required: true },
    flies: { type: Number, required: true },
    kind: { type: String, enum: ['pack', 'bundle'], default: 'pack' },
    grants: { type: [Schema.Types.Mixed], default: undefined },
    campaignId: { type: String, index: true },
    campaignName: String,
    optionId: String,
    optionLabel: String,
    checkoutToken: String,
    undelivered: Boolean,
    revenueUsd: { type: Number, default: undefined },
    store: { type: String, default: undefined },
    environment: { type: String, default: undefined },
    purchasedAt: { type: Date, required: true },
    grantedAt: { type: Date, required: true },
    refundEventId: String,
    refundedAt: Date,
  },
  { collection: 'flyPurchases' },
);

const FlyPurchaseModel: Model<FlyPurchaseDoc> =
  (mongoose.models.FlyPurchase as Model<FlyPurchaseDoc>) ||
  mongoose.model<FlyPurchaseDoc>('FlyPurchase', FlyPurchaseSchema);

export default FlyPurchaseModel;
