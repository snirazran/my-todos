import type { mongo } from 'mongoose';
import { DEFAULT_BACKGROUND_ID } from './constants';

type Db = mongo.Db;
type Document = mongo.Document;

export const BACKGROUND_RETIRE_STATE_ID = 'backgrounds-retired';
export const BACKGROUND_RETIRE_STATE_COLLECTION = 'backgroundRetireState';

export const BACKGROUND_REFUND_FALLBACK: Record<string, number> = {
  common: 10,
  uncommon: 20,
  rare: 35,
  epic: 60,
  legendary: 100,
};

export type BackgroundRefund = {
  userId: string;
  flies: number;
  balanceAfter: number;
  ids: string[];
};

export type BackgroundRetireReport = {
  dryRun: boolean;
  alreadyDone: boolean;
  scanned: number;
  refunded: number;
  reset: number;
  flies: number;
  refunds: BackgroundRefund[];
};

type StateDoc = {
  configId: string;
  startedAt?: Date;
  completedAt?: Date | null;
};

export function refundPriceFor(bg: { priceFlies?: unknown; rarity?: unknown } | undefined) {
  const price = typeof bg?.priceFlies === 'number' ? Math.floor(bg.priceFlies) : 0;
  if (price > 0) return price;
  return BACKGROUND_REFUND_FALLBACK[String(bg?.rarity ?? 'common')] ?? BACKGROUND_REFUND_FALLBACK.common;
}

export function ownedBackgroundCopies(inventory: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!inventory || typeof inventory !== 'object') return out;
  Object.entries(inventory as Record<string, unknown>).forEach(([id, count]) => {
    if (id === DEFAULT_BACKGROUND_ID) return;
    const n = typeof count === 'number' ? Math.floor(count) : 0;
    if (n > 0) out[id] = n;
  });
  return out;
}

export async function runBackgroundRetire(
  db: Db,
  options: { dryRun?: boolean; now?: Date } = {},
): Promise<BackgroundRetireReport> {
  const dryRun = !!options.dryRun;
  const now = options.now ?? new Date();
  const stateCol = db.collection(BACKGROUND_RETIRE_STATE_COLLECTION);
  const report: BackgroundRetireReport = {
    dryRun,
    alreadyDone: false,
    scanned: 0,
    refunded: 0,
    reset: 0,
    flies: 0,
    refunds: [],
  };

  const state = (await stateCol.findOne({ configId: BACKGROUND_RETIRE_STATE_ID })) as StateDoc | null;
  if (state?.completedAt) return { ...report, alreadyDone: true };
  if (!state && !dryRun) {
    await stateCol.createIndex({ configId: 1 }, { unique: true });
    try {
      await stateCol.insertOne({ configId: BACKGROUND_RETIRE_STATE_ID, startedAt: now, completedAt: null });
    } catch (error) {
      if ((error as { code?: number })?.code !== 11000) throw error;
    }
  }

  const backgrounds = await db
    .collection('backgrounds')
    .find({}, { projection: { id: 1, priceFlies: 1, rarity: 1 } })
    .toArray();
  const byId = new Map<string, Document>();
  backgrounds.forEach((bg) => byId.set(String(bg.id), bg));

  const users = db.collection('users');
  const cursor = users.find(
    {
      'wardrobe.backgroundsRetired': { $exists: false },
      $or: [
        { 'wardrobe.backgrounds.inventory': { $exists: true } },
        { 'wardrobe.backgrounds.equipped': { $exists: true } },
        { 'wardrobe.wishlistItems.kind': 'background' },
        { 'wardrobe.wishlist.kind': 'background' },
      ],
    },
    { projection: { 'wardrobe.backgrounds': 1, 'wardrobe.flies': 1, 'wardrobe.wishlistItems': 1, 'wardrobe.wishlist': 1 } },
  );

  while (await cursor.hasNext()) {
    const user = await cursor.next();
    if (!user) break;
    report.scanned += 1;
    const wardrobe = (user.wardrobe ?? {}) as Record<string, any>;
    const current = (wardrobe.backgrounds ?? {}) as { equipped?: string | null; inventory?: Record<string, number> };
    const copies = ownedBackgroundCopies(current.inventory);
    const ids = Object.keys(copies);
    const flies = ids.reduce((sum, id) => sum + refundPriceFor(byId.get(id)) * copies[id], 0);
    const equipped = current.equipped ?? null;
    const pinsBackground =
      (Array.isArray(wardrobe.wishlistItems) &&
        wardrobe.wishlistItems.some((pin: { kind?: string }) => pin?.kind === 'background')) ||
      wardrobe.wishlist?.kind === 'background';
    const needsReset = ids.length > 0 || (equipped !== null && equipped !== DEFAULT_BACKGROUND_ID) || pinsBackground;
    if (!needsReset) continue;

    const balanceBefore = typeof wardrobe.flies === 'number' ? wardrobe.flies : 0;
    const set: Record<string, unknown> = {
      'wardrobe.backgroundsRetired': {
        at: now,
        inventory: current.inventory ?? {},
        equipped,
        flies,
      },
      'wardrobe.backgrounds': {
        equipped: DEFAULT_BACKGROUND_ID,
        inventory: { [DEFAULT_BACKGROUND_ID]: 1 },
      },
    };
    if (wardrobe.wishlist?.kind === 'background') set['wardrobe.wishlist'] = null;
    if (flies > 0) set['seenIntros.backgroundsRefund'] = false;
    const update: Record<string, unknown> = { $set: set };
    if (flies > 0) update.$inc = { 'wardrobe.flies': flies };
    if (Array.isArray(wardrobe.wishlistItems)) {
      update.$pull = { 'wardrobe.wishlistItems': { kind: 'background' } };
    }

    report.reset += 1;
    if (flies > 0) {
      report.refunded += 1;
      report.flies += flies;
    }
    if (dryRun) {
      if (flies > 0) report.refunds.push({ userId: String(user._id), flies, balanceAfter: balanceBefore + flies, ids });
      continue;
    }
    const result = await users.updateOne(
      { _id: user._id, 'wardrobe.backgroundsRetired': { $exists: false } },
      update,
    );
    if (result.modifiedCount > 0 && flies > 0) {
      report.refunds.push({ userId: String(user._id), flies, balanceAfter: balanceBefore + flies, ids });
    }
  }

  if (!dryRun) {
    await stateCol.updateOne(
      { configId: BACKGROUND_RETIRE_STATE_ID },
      { $set: { completedAt: new Date(), refunded: report.refunded, flies: report.flies, reset: report.reset } },
    );
  }
  return report;
}
