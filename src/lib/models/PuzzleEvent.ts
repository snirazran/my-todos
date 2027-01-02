import mongoose, { Schema, type Model } from 'mongoose';
import type { PuzzleEvent } from '@/lib/quests/puzzleEvent';

const PuzzleEventSchema = new Schema<PuzzleEvent>(
  {
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    enabled: { type: Boolean, default: false },
    startsOn: { type: String, required: true },
    endsOn: { type: String, default: null },
    days: { type: Number, required: true },
    prizes: { type: Schema.Types.Mixed, default: [] } as any,
    exclusive: { type: Boolean, default: false },
    picture: { type: Schema.Types.Mixed, default: null } as any,
  },
  { collection: 'puzzleEvents', timestamps: true },
);

if (process.env.NODE_ENV === 'development') {
  delete mongoose.models.PuzzleEvent;
}

const PuzzleEventModel: Model<PuzzleEvent> =
  (mongoose.models.PuzzleEvent as Model<PuzzleEvent>) ||
  mongoose.model<PuzzleEvent>('PuzzleEvent', PuzzleEventSchema);

export default PuzzleEventModel;
