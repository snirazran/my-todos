import mongoose from 'mongoose';
import connectMongo from '@/lib/mongoose';
import { logFlyGrant } from '@/lib/economy/ledger';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import {
  ECONOMY_SCALE_STATE_COLLECTION,
  ECONOMY_SCALE_STATE_ID,
} from '@/lib/economy/rescaleCore';
import { BACKGROUNDS_RETIRED } from './constants';
import {
  BACKGROUND_RETIRE_STATE_ID,
  runBackgroundRetire,
  type BackgroundRetireReport,
} from './retireCore';

async function run(dryRun: boolean): Promise<BackgroundRetireReport | null> {
  if (!BACKGROUNDS_RETIRED) return null;
  await connectMongo();
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database is not connected');
  const scale = await db
    .collection(ECONOMY_SCALE_STATE_COLLECTION)
    .findOne({ configId: ECONOMY_SCALE_STATE_ID });
  if (!scale?.completedAt) throw new Error('Waiting for the economy rescale to finish');
  const report = await runBackgroundRetire(db, { dryRun });
  if (dryRun || report.alreadyDone) return report;

  const dayKey = new Date().toISOString().slice(0, 10);
  for (let i = 0; i < report.refunds.length; i += 1) {
    const refund = report.refunds[i];
    await logFlyGrant({
      userId: refund.userId,
      source: 'background_refund',
      occurrenceKey: BACKGROUND_RETIRE_STATE_ID,
      dayKey,
      amount: refund.flies,
      balanceAfter: refund.balanceAfter,
      meta: { backgrounds: refund.ids },
    });
    await recordAnalyticsEvent({
      userId: refund.userId,
      name: 'fly_earned',
      properties: { source: 'background_refund', fly_amount: refund.flies },
    }).catch(() => undefined);
  }
  console.log(
    '[backgrounds-retired] applied',
    JSON.stringify({ reset: report.reset, refunded: report.refunded, flies: report.flies }),
  );
  return report;
}

let pending: Promise<BackgroundRetireReport | null> | null = null;

export function ensureBackgroundsRetired(): Promise<BackgroundRetireReport | null> {
  if (!pending) {
    pending = run(false).catch((error) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

export function previewBackgroundsRetired(): Promise<BackgroundRetireReport | null> {
  return run(true);
}
