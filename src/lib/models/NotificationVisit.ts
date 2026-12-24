import mongoose, { Schema, type Model } from 'mongoose';
import type { Reply } from '@/lib/notifications/frogVoice';

export type Destination = {
  type: string;
  path: string;
  day?: string;
  targets?: { id: string; date: string; key?: string }[];
  episode?: string;
  trip?: number;
  nextCount?: number;
  mail?: string;
  gift?: string;
};

type Visit = {
  _id: string;
  userId: string;
  destination: Destination;
  reply?: Reply;
  properties: Record<string, string>;
  openedAt?: Date;
  actionAt?: Date;
  createdAt: Date;
  expiresAt: Date;
};

const schema = new Schema<Visit>({
  _id: String,
  userId: { type: String, required: true },
  destination: Schema.Types.Mixed,
  reply: Schema.Types.Mixed,
  properties: Schema.Types.Mixed,
  openedAt: Date,
  actionAt: Date,
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, expires: 0 },
});

schema.index({ userId: 1, createdAt: -1 });

export default (mongoose.models.NotificationVisit as Model<Visit>) ||
  mongoose.model<Visit>('NotificationVisit', schema);
