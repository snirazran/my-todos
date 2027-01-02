import mongoose, { Schema, type Model } from 'mongoose';

export interface PromptVoteDoc {
  _id?: mongoose.Types.ObjectId;
  shareCode: string;
  ownerId: string;
  voterId: string;
  promptId: string;
  optionId: string;
  createdAt: Date;
}

const PromptVoteSchema = new Schema<PromptVoteDoc>(
  {
    shareCode: { type: String, required: true },
    ownerId: { type: String, required: true },
    voterId: { type: String, required: true },
    promptId: { type: String, required: true },
    optionId: { type: String, required: true },
  },
  {
    collection: 'prompt_votes',
    timestamps: { createdAt: 'createdAt', updatedAt: false },
  },
);

PromptVoteSchema.index({ shareCode: 1, voterId: 1 }, { unique: true });
PromptVoteSchema.index({ voterId: 1 });
PromptVoteSchema.index({ ownerId: 1 });

if (process.env.NODE_ENV === 'development') {
  delete mongoose.models.PromptVote;
}

const PromptVoteModel: Model<PromptVoteDoc> =
  (mongoose.models.PromptVote as Model<PromptVoteDoc>) ||
  mongoose.model<PromptVoteDoc>('PromptVote', PromptVoteSchema);

export default PromptVoteModel;
