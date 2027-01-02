// lib/models/User.ts
import mongoose, { Schema, type Model } from 'mongoose';
import type { UserDoc } from '@/lib/types/UserDoc';
import { MAX_HUNGER_MS } from '@/lib/hungerLogic';

export type { UserDoc };

const UserSchema = new Schema<UserDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    frogName: { type: String, default: 'Cookie' },
    companionName: { type: String },
    birthday: { type: String },
    ageRange: { type: String },
    aboutGender: { type: String },
    usedBefore: { type: String },
    onboardingResponses: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    frogTraits: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    room: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    adventure: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    adventureCharge: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    adventureBook: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    email: { type: String, required: false, lowercase: true, index: true, sparse: true },
    passwordHash: { type: String, required: false },
    phoneNumber: { type: String, required: false, index: true, sparse: true },
    isGuest: { type: Boolean, default: false },
    excludeFromStats: { type: Boolean, default: undefined },
    friendCode: { type: String, required: false, unique: true, index: true, sparse: true },
    suggestionsDismissed: { type: [String], default: [] },
    social: { type: Schema.Types.Mixed, default: undefined },
    // Unclaimed invitation links are bearer secrets. Never include these in ordinary user reads.
    pondParcels: { type: [Schema.Types.Mixed], default: undefined, select: false },
    pondOrders: { type: [String], default: undefined, select: false },
    pondReceipts: { type: [String], default: undefined, select: false },
    pondReplies: { type: [Schema.Types.Mixed], default: undefined, select: false },
    pondStickers: { type: [Schema.Types.Mixed], default: undefined, select: false },
    pondPin: { type: Schema.Types.Mixed, default: undefined },
    stickerBook: { type: Schema.Types.Mixed, default: undefined, select: false },
    suggestionSnoozes: {
      type: [
        {
          _id: false,
          userId: { type: String, required: true },
          until: { type: Date, required: true },
        },
      ],
      default: [],
    },
    createdAt: { type: Date, default: Date.now },
    adIdentity: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    acquisition: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    wardrobe: {
      type: Schema.Types.Mixed,
      default: () => ({
        equipped: {},
        inventory: {},
        unseenItems: [],
        flies: 0,
        hunger: MAX_HUNGER_MS,
        lastHungerUpdate: new Date(),
        stolenFlies: 0,
      }),
    },
    skins: { type: Schema.Types.Mixed },

    statistics: {
      daily: {
        date: { type: String, default: '' },
        dailyTasksCount: { type: Number, default: 0 },
        dailyMilestoneGifts: { type: Number, default: 0 },
        completedTaskIds: { type: [String], default: [] },
        // This is the new field that was missing
        taskCountAtLastGift: { type: Number, default: 0 },
      },
    },
    tags: {
      type: [
        {
          id: { type: String, required: true },
          name: { type: String, required: true },
          color: { type: String, required: true },
          auto: { type: Boolean, default: undefined },
        },
      ],
      default: [],
    },
    smartTags: { type: Schema.Types.Mixed, default: undefined },
    premiumUntil: { type: Date },
    plusSubscription: { type: Schema.Types.Mixed, default: undefined },
    plusEarned: { type: Schema.Types.Mixed, default: undefined },
    plusPreview: { type: Schema.Types.Mixed, default: undefined },
    adDoubleClaim: { type: Schema.Types.Mixed, default: undefined },
    adBudget: { type: Schema.Types.Mixed, default: undefined },
    timezoneGuard: { type: Schema.Types.Mixed, default: undefined },
    journalRewards: { type: Schema.Types.Mixed, default: undefined, select: false },
    countdownGala: { type: Schema.Types.Mixed, default: undefined, select: false },
    taskStreakQueue: { type: [Schema.Types.Mixed], default: undefined },
    bonusInbox: { type: [Schema.Types.Mixed], default: undefined },
    duoWeekGift: { type: Schema.Types.Mixed, default: undefined },
    dailyQuestReroll: { type: Schema.Types.Mixed, default: undefined },
    giftDoubleClaim: { type: Schema.Types.Mixed, default: undefined },
    giftLuck: { type: Schema.Types.Mixed, default: undefined },
    tradeRerollClaim: { type: Schema.Types.Mixed, default: undefined },
    focusProfile: {
      type: Schema.Types.Mixed,
      default: () => ({
        selectedCategoryIds: [],
        categoryTagMap: [],
      }),
    },
    platformsSeen: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    crossGiftBonus: {
      type: Schema.Types.Mixed,
      default: null,
    },
    funnelGift: {
      type: Schema.Types.Mixed,
      default: null,
    },
    flyGameReward: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    flyGamePrize: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    quests: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    milestones: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    dailyRewards: {
      lastClaimDate: { type: Date },
      claimedDays: { type: [Number], default: [] },
      month: { type: String }, // Format YYYY-MM
    },
    notificationPrefs: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    styleShuffle: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    calendarSyncEnabled: { type: Boolean, default: false },
    weekStartsOn: { type: Number, default: 0 },
    calendarAccessToken: { type: String },
    cosmeticOverrides: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    activeFrogodoroTimer: {
      type: Schema.Types.Mixed,
      default: null,
    },
    frogodoroSeq: { type: Number, default: 0 },
    liveActivity: {
      type: Schema.Types.Mixed,
      default: null,
    },
    liveActivityStartToken: { type: String, default: null },
    onboardingCompleted: { type: Boolean, default: false },
    seenIntros: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
  },
  { collection: 'users' },
);

UserSchema.index({ 'pondParcels.to': 1 }, { sparse: true });
UserSchema.index({ 'pondParcels.id': 1 }, { sparse: true });

// FIX: Delete the model if it exists to force a recompile with new fields
if (mongoose.models.User) {
  delete mongoose.models.User;
}

const UserModel: Model<UserDoc> = mongoose.model<UserDoc>('User', UserSchema);

export default UserModel;
