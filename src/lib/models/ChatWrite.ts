import mongoose, { Schema } from 'mongoose';

// A per-account retry key. Never store message bodies in the receipt ledger.
const chatWriteSchema = new Schema({
  _id: { type: String, required: true },
  userId: { type: String, required: true, index: true },
  batchId: { type: String, required: true, index: true },
  digest: { type: String, required: true },
  ids: { type: [String], default: undefined },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 7 },
});

export const ChatWrite =
  mongoose.models.ChatWrite || mongoose.model('ChatWrite', chatWriteSchema);
