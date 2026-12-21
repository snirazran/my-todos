import { recordAnalyticsEvent } from '@/lib/analytics/server';
import UserModel, { type UserDoc } from '@/lib/models/User';
import type { JournalNoteDoc } from '@/lib/models/JournalNote';
import { loadFlyEconomyConfig } from './config';
import { breakerHeadroom, logFlyGrant } from './ledger';
import { journalReward, type JournalProgress } from './journal';

type JournalAccount = Pick<UserDoc, 'journalRewards' | 'wardrobe'>;

async function readProgress(userId: string, dayKey: string) {
  const [account, config, headroom] = await Promise.all([
    UserModel.findById(userId).select('wardrobe.flies +journalRewards').lean<JournalAccount | null>(),
    loadFlyEconomyConfig(),
    breakerHeadroom(userId, dayKey),
  ]);
  if (!account) throw new Error('Account unavailable');
  const previous = account.journalRewards;
  const today = previous?.dayKey === dayKey ? previous : undefined;
  const progress: JournalProgress = {
    rules: config.journal, words: today?.words ?? 0, paid: today?.paid ?? 0,
    checkedIn: today?.checkedIn ?? false,
    headroom: previous && previous.dayKey > dayKey ? 0 : headroom,
  };
  return { previous, progress, counted: today?.counted ?? [], balance: account.wardrobe?.flies ?? 0 };
}

export async function journalProgress(userId: string, dayKey: string) {
  return (await readProgress(userId, dayKey)).progress;
}

export async function rewardJournalNote(note: JournalNoteDoc) {
  const { userId, dayKey, requestId } = note;
  // Advance the daily counters and the wallet in one conditional write. Retrying
  // a save or deleting a note must never unlock the same reward a second time.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { previous, progress, counted, balance } = await readProgress(userId, dayKey);
    const next = journalReward(progress, !!note.mood, note.text ?? '');
    if (counted.includes(requestId) || (previous && previous.dayKey > dayKey) ||
        (next.words === progress.words && next.checkedIn === progress.checkedIn)) {
      return { fliesGranted: 0, balance };
    }
    const updated = await UserModel.findOneAndUpdate(
      { _id: userId, journalRewards: previous ?? { $exists: false } },
      {
        $set: { journalRewards: {
          dayKey, words: next.words, checkedIn: next.checkedIn,
          paid: progress.paid + next.delta, counted: [...counted, requestId],
        } },
        $inc: { 'wardrobe.flies': next.delta },
      },
      { new: true },
    ).select('wardrobe.flies').lean<JournalAccount | null>();
    if (!updated) continue;
    const balanceAfter = updated.wardrobe?.flies ?? 0;
    if (next.delta) {
      await logFlyGrant({
        userId, source: 'journal', occurrenceKey: dayKey, dayKey, amount: next.delta, balanceAfter,
      });
      await recordAnalyticsEvent({
        userId, name: 'fly_earned', properties: { source: 'journal', fly_amount: next.delta },
      }).catch(() => {});
    }
    return { fliesGranted: next.delta, balance: balanceAfter };
  }
  throw new Error('Journal balance changed. Retry this save.');
}
