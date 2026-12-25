import mongoose, { Schema, type Model } from 'mongoose';
import type { BuddyCreateParams } from '@/lib/models/TaskBond';

export type InviterReward = { tier: number | null; itemIds: string[]; flies: number };

export type ReferralDoc = {
  _id: string;
  code: string;
  inviterId: string;
  giftItemId: string;
  giftOptionId?: string;
  buddyTask?: BuddyCreateParams | null;
  /** Section the inviter filed their own copy under (personal, not shared). */
  buddyTaskSectionId?: string | null;
  /** Inviter's existing task (repeatGroupId or task id) to bond on claim. */
  buddyTaskFromId?: string | null;
  createdAt: Date;
  claimedByUserId?: string | null;
  claimedAt?: Date | null;
  inviterReward?: InviterReward | null;
};

const ReferralSchema = new Schema<ReferralDoc>(
  {
    code: { type: String, required: true, unique: true, index: true },
    inviterId: { type: String, required: true, index: true },
    giftItemId: { type: String, required: true },
    giftOptionId: { type: String, default: '' },
    buddyTask: { type: Schema.Types.Mixed, default: null },
    buddyTaskSectionId: { type: String, default: null },
    buddyTaskFromId: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
    claimedByUserId: { type: String, default: null, index: true },
    claimedAt: { type: Date, default: null },
    inviterReward: { type: Schema.Types.Mixed, default: null },
  },
  { collection: 'referrals' },
);

if (mongoose.models.Referral) {
  delete mongoose.models.Referral;
}

const ReferralModel: Model<ReferralDoc> = mongoose.model<ReferralDoc>(
  'Referral',
  ReferralSchema,
);

export default ReferralModel;
