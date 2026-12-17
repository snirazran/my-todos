import mongoose, { Schema } from 'mongoose';

const aiBudgetSchema = new Schema({
  _id: { type: String, required: true },
  spentMicros: { type: Number, default: 0 },
  reservedMicros: { type: Number, default: 0 },
  alerts: { type: [Number], default: [] },
});

const aiChargeSchema = new Schema({
  _id: { type: String, required: true },
  month: { type: String, required: true, index: true },
  userId: { type: String, required: true },
  feature: { type: String, required: true },
  model: { type: String, required: true },
  reservedMicros: { type: Number, required: true },
  actualMicros: { type: Number },
  status: {
    type: String,
    enum: ['reserved', 'settled', 'released', 'uncertain'],
    required: true,
  },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 120 },
});
aiChargeSchema.index({ userId: 1, feature: 1, createdAt: -1 });

export const AiBudget =
  mongoose.models.AiBudget || mongoose.model('AiBudget', aiBudgetSchema);
export const AiCharge =
  mongoose.models.AiCharge || mongoose.model('AiCharge', aiChargeSchema);
