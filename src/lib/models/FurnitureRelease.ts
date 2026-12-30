import mongoose, { Schema, type Model } from 'mongoose';

export type FurnitureReleaseDoc = {
  releaseId: string;
  deliveredAt: Date;
};

const FurnitureReleaseSchema = new Schema<FurnitureReleaseDoc>(
  {
    releaseId: { type: String, required: true, unique: true },
    deliveredAt: { type: Date, required: true },
  },
  { collection: 'furnitureReleases' },
);

const FurnitureReleaseModel: Model<FurnitureReleaseDoc> =
  (mongoose.models.FurnitureRelease as Model<FurnitureReleaseDoc>) ||
  mongoose.model<FurnitureReleaseDoc>('FurnitureRelease', FurnitureReleaseSchema);

export default FurnitureReleaseModel;
