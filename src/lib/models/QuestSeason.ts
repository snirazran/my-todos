import mongoose, { Schema, type Model } from 'mongoose';
import type { SeasonPalette } from '@/lib/seasonPaletteCore';
import type {
  QuestSeasonTierReward,
  SeasonPlusTiers,
  SeasonSet,
  SeasonSkinIds,
} from '@/lib/quests/seasonLadder';

export type { QuestSeasonTierReward };

export type QuestSeasonImages = {
  mobile: string;
  tablet: string;
  web: string;
  webLarge: string;
};

export type QuestSeasonFocus = { x: number; y: number };

export type QuestSeasonImageFile = {
  storagePath: string;
  contentType: string;
  size?: number;
  updatedAt?: Date;
};

export type QuestSeasonImageFiles = {
  mobile?: QuestSeasonImageFile | null;
  tablet?: QuestSeasonImageFile | null;
  web?: QuestSeasonImageFile | null;
  webLarge?: QuestSeasonImageFile | null;
};

export type QuestSeasonSizeKey = keyof QuestSeasonImages;

export interface QuestSeasonDoc {
  _id?: mongoose.Types.ObjectId;
  seasonId: string;
  monthKey?: string;
  name: string;
  skinIds?: SeasonSkinIds;
  seasonSet?: SeasonSet | null;
  plusTiers?: SeasonPlusTiers | null;
  ladderVersion?: number;
  images: QuestSeasonImages;
  imageFiles?: QuestSeasonImageFiles;
  focus?: QuestSeasonFocus | null;
  heroItemId?: string | null;
  palette?: SeasonPalette | null;
  paletteSeed?: string | null;
  paletteVersion?: number;
  startsAt: Date;
  endsAt: Date;
  tierCount: number;
  tasksPerStep: number;
  stepsPerTier: number;
  maxStepsPerDay: number;
  tierSkipCost: number;
  graceHours: number;
  tierRewards: QuestSeasonTierReward[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const QuestSeasonSchema = new Schema<QuestSeasonDoc>(
  {
    seasonId: { type: String, required: true, unique: true, index: true },
    monthKey: { type: String, index: { unique: true, sparse: true } },
    name: { type: String, required: true },
    skinIds: { type: Schema.Types.Mixed, default: undefined },
    plusTiers: { type: Schema.Types.Mixed, default: undefined },
    images: {
      mobile: { type: String, default: '' },
      tablet: { type: String, default: '' },
      web: { type: String, default: '' },
      webLarge: { type: String, default: '' },
    },
    imageFiles: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    focus: { type: Schema.Types.Mixed, default: undefined },
    heroItemId: { type: String, default: undefined },
    palette: { type: Schema.Types.Mixed, default: undefined },
    paletteSeed: { type: String, default: undefined },
    paletteVersion: { type: Number, default: undefined },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    tierCount: { type: Number, default: 30 },
    tasksPerStep: { type: Number, default: 3 },
    stepsPerTier: { type: Number, default: 1 },
    maxStepsPerDay: { type: Number, default: 1 },
    tierSkipCost: { type: Number, default: 0 },
    graceHours: { type: Number, default: 72 },
    tierRewards: { type: [Schema.Types.Mixed], default: [] } as any,
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    collection: 'quest_seasons',
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
    strict: false,
  },
);

if (process.env.NODE_ENV === 'development') {
  delete mongoose.models.QuestSeason;
}

const QuestSeasonModel: Model<QuestSeasonDoc> =
  (mongoose.models.QuestSeason as Model<QuestSeasonDoc>) ||
  mongoose.model<QuestSeasonDoc>('QuestSeason', QuestSeasonSchema);

export default QuestSeasonModel;
