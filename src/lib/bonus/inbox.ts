import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import type { Bonus } from './types';

const KEEP = 12;
const FRESH_MS = 7 * 24 * 60 * 60 * 1000;

export async function rememberBonus(userId: string, bonus: Bonus): Promise<Bonus> {
  const entry: Bonus = { ...bonus, at: new Date().toISOString() };
  try {
    await connectMongo();
    await UserModel.updateOne(
      { _id: userId, 'bonusInbox.id': { $ne: entry.id } },
      { $push: { bonusInbox: { $each: [entry], $slice: -KEEP } } },
    );
  } catch (error) {
    console.error('Bonus inbox write failed:', error);
  }
  return entry;
}

export async function forgetBonuses(userId: string, ids: string[]) {
  if (!ids.length) return;
  await connectMongo();
  await UserModel.updateOne(
    { _id: userId },
    { $pull: { bonusInbox: { id: { $in: ids } } } },
  );
}

export function freshBonuses(inbox: Bonus[] | null | undefined, now = Date.now()): Bonus[] {
  return (inbox ?? []).filter(({ at }) => at && now - Date.parse(at) < FRESH_MS);
}
