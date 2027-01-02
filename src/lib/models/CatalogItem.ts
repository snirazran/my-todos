import mongoose, { Schema, type Model } from 'mongoose';

export type CatalogItemDoc = {
  _id: string;
  id: string;
  name: string;
  slot: 'skin' | 'hat' | 'body' | 'hand_item' | 'container';
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  riveIndex: number;
  icon: string;
  priceFlies: number;
  availableFrom?: Date | null;
  availableUntil?: Date | null;
  hidden: boolean;
  variantGroup?: string | null;
  color?: string | null;
  seasonMonth?: string | null;
  puzzleUntil?: Date | null;
};

const CatalogItemSchema = new Schema<CatalogItemDoc>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    slot: { type: String, required: true, enum: ['skin', 'hat', 'body', 'hand_item', 'container'] },
    rarity: { type: String, required: true, enum: ['common', 'uncommon', 'rare', 'epic', 'legendary'], default: 'common' },
    riveIndex: { type: Number, required: true },
    icon: { type: String, default: '' },
    priceFlies: { type: Number, default: 15 },
    availableFrom: { type: Date, default: null },
    availableUntil: { type: Date, default: null },
    hidden: { type: Boolean, default: false },
    variantGroup: { type: String, default: null },
    color: { type: String, default: null },
    seasonMonth: { type: String, default: null },
    puzzleUntil: { type: Date, default: null },
  },
  { collection: 'catalogItems' },
);

if (mongoose.models.CatalogItem) {
  delete mongoose.models.CatalogItem;
}

const CatalogItemModel: Model<CatalogItemDoc> = mongoose.model<CatalogItemDoc>('CatalogItem', CatalogItemSchema);

export default CatalogItemModel;
