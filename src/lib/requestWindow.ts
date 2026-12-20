import mongoose, { Schema } from 'mongoose';

const schema = new Schema({
  _id: { type: String, required: true },
  hits: [Date],
  expiresAt: { type: Date, expires: 0 },
});
const RequestWindow = mongoose.models.RequestWindow || mongoose.model('RequestWindow', schema);

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

// Newest first. For a batch of n entries to fit, the (limit - n + 1)th
// newest hit must be absent or expired in every applicable window.
export async function takeSlots(
  account: string,
  feature: string,
  minute: number,
  daily?: number,
  count = 1,
) {
  if (!Number.isSafeInteger(count) || count < 1 || count > minute || (daily && count > daily))
    return false;
  const now = Date.now();
  const room = (limit: number, duration: number) => {
    const field = 'hits.' + (limit - count);
    return { $or: [
      { [field]: { $exists: false } },
      { [field]: { $lte: new Date(now - duration) } },
    ] };
  };
  const checks = [room(minute, MINUTE)];
  if (daily) checks.push(room(daily, DAY));
  try {
    // MongoDB checks the predicate and records the attempt in one document
    // write, including concurrent requests from different server processes.
    await RequestWindow.updateOne(
      { _id: feature + ':' + account, $and: checks },
      {
        $push: { hits: {
          $each: Array<Date>(count).fill(new Date(now)),
          $sort: -1,
          $slice: Math.max(minute, daily ?? 0),
        } },
        $max: { expiresAt: new Date(now + (daily ? DAY : MINUTE)) },
      },
      { upsert: true, setDefaultsOnInsert: false },
    );
    return true;
  } catch (error) {
    // A full window no longer matches. Upserting its unique _id is rejected.
    if ((error as { code?: number }).code === 11000) return false;
    throw error;
  }
}

export function takeProviderSlot(userId: string, feature: string, daily: number) {
  const minute = feature === 'voice' ? 6 : 12;
  return takeSlots(userId, 'ai:' + feature, Math.min(minute, daily), daily);
}
