import mongoose, { Schema, type Model } from 'mongoose';
import type { FurnitureItem } from '@/lib/room/furniture';

export type FurnitureItemDoc = FurnitureItem & { _id: string };

const FurnitureItemSchema = new Schema<FurnitureItemDoc>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    spot: {
      type: String,
      required: true,
      enum: ['bed', 'wallpaper', 'window', 'wall-decor', 'door', 'dresser', 'lamp', 'floor-item', 'floor', 'doormat'],
    },
    theme: { type: String, required: true },
    colour: { type: String, default: null },
    rarity: { type: String, required: true, enum: ['common', 'uncommon', 'rare', 'epic', 'legendary'] },
    priceFlies: { type: Number, default: 0 },
    collection: { type: String, required: true, enum: ['everyday', 'special'] },
    hidden: { type: Boolean, default: false },
    image: { type: String, default: null },
  },
  { collection: 'furnitureItems' },
);

if (mongoose.models.FurnitureItem) {
  delete mongoose.models.FurnitureItem;
}

const FurnitureItemModel: Model<FurnitureItemDoc> = mongoose.model<FurnitureItemDoc>(
  'FurnitureItem',
  FurnitureItemSchema,
);

export default FurnitureItemModel;
