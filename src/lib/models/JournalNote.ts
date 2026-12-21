import mongoose, { Schema, type Model } from 'mongoose';
import { JOURNAL_TAG_MAX, JOURNAL_TEXT_MAX, MOODS, type JournalTag, type Mood } from '@/lib/journal';

// Keep personal writing out of the quest selection, tally and reward logic.
export interface JournalNoteDoc {
  userId: string;
  requestId: string;
  dayKey: string;
  mood?: Mood;
  tags: JournalTag[];
  text?: string;
  createdAt: Date;
}

const schema = new Schema<JournalNoteDoc>({
  userId: { type: String, required: true },
  requestId: { type: String, required: true },
  dayKey: { type: String, required: true },
  mood: { type: String, enum: MOODS },
  tags: [{ type: String, required: true, maxlength: JOURNAL_TAG_MAX }],
  text: { type: String, maxlength: JOURNAL_TEXT_MAX },
}, { collection: 'journal_notes', timestamps: true });

schema.index({ userId: 1, createdAt: -1, _id: -1 });
schema.index({ userId: 1, requestId: 1 }, { unique: true });

const JournalNoteModel: Model<JournalNoteDoc> =
  mongoose.models.JournalNote || mongoose.model<JournalNoteDoc>('JournalNote', schema);

export default JournalNoteModel;
