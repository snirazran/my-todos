import UserModel from '@/lib/models/User';
import {
  syncPremiumFromRevenueCat,
  type PlusSubscriptionSnapshot,
} from '@/lib/revenuecat';
import { sendPlusPush } from '@/lib/plus/push';
import { TRIAL_ENDING_LEAD_MS, trialEndingAt } from '@/lib/plus/trialEnding';
import { dayKeyIn, isQuietHour, trialReminderDue } from '@/lib/plus/trialReminderDue';
import { trialReminderPush } from '@/lib/plusPaywall';
import {
  PLUS_PREVIEW_ENDING_LEAD_MS,
  plusPreviewState,
  previewEndPush,
} from '@/lib/plus/preview';

type Candidate = {
  _id: string;
  plusSubscription?: PlusSubscriptionSnapshot;
  notificationPrefs?: { timezone?: string };
};

function dateIn(iso: string, tz: string) {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      month: 'long',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toDateString();
  }
}

export async function runPlusTrialReminders() {
  const now = Date.now();
  const candidates = await UserModel.find({
    'plusSubscription.periodType': 'trial',
    'plusSubscription.willRenew': true,
  })
    .select('_id plusSubscription notificationPrefs.timezone')
    .lean<Candidate[]>();

  let sent = 0;
  for (const user of candidates) {
    const tz = user.notificationPrefs?.timezone || 'UTC';
    if (!trialReminderDue(user.plusSubscription, now, tz)) continue;

    try {
      await syncPremiumFromRevenueCat(user._id);
    } catch (err) {
      console.error('Plus trial reminder refresh failed:', err);
    }
    const fresh = await UserModel.findById(user._id)
      .select('plusSubscription')
      .lean<{ plusSubscription?: PlusSubscriptionSnapshot } | null>();
    const sub = fresh?.plusSubscription;
    if (!trialReminderDue(sub, now, tz) || !sub?.expiresAt) continue;

    const accepted = await sendPlusPush(user._id, {
      type: 'plus_trial_reminder',
      path: '/?plus=membership',
      ttl: new Date(sub.expiresAt).getTime() - now,
      ...trialReminderPush(dateIn(sub.expiresAt, tz)),
    });
    if (!accepted) continue;
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { 'plusSubscription.trialReminderFor': sub.expiresAt } },
    );
    sent += 1;
  }
  return { scanned: candidates.length, sent };
}

export async function runPlusTrialEndingReminders() {
  const now = Date.now();
  const candidates = await UserModel.find({
    'plusSubscription.periodType': 'trial',
    'plusSubscription.willRenew': false,
    'plusSubscription.expiresAt': {
      $gt: new Date(now).toISOString(),
      $lte: new Date(now + TRIAL_ENDING_LEAD_MS).toISOString(),
    },
  })
    .select('_id plusSubscription notificationPrefs.timezone')
    .lean<Candidate[]>();

  let sent = 0;
  for (const user of candidates) {
    const due = trialEndingAt(user.plusSubscription, now);
    if (!due || user.plusSubscription?.trialEndingFor === due) continue;
    const tz = user.notificationPrefs?.timezone || 'UTC';
    if (isQuietHour(new Date(now), tz)) continue;

    try {
      await syncPremiumFromRevenueCat(user._id);
    } catch (err) {
      console.error('Plus trial ending refresh failed:', err);
    }
    const fresh = await UserModel.findById(user._id)
      .select('plusSubscription')
      .lean<{ plusSubscription?: PlusSubscriptionSnapshot } | null>();
    const endsAt = trialEndingAt(fresh?.plusSubscription, now);
    if (!endsAt || fresh?.plusSubscription?.trialEndingFor === endsAt) continue;

    const when =
      dayKeyIn(new Date(endsAt), tz) === dayKeyIn(new Date(now), tz)
        ? 'today'
        : 'tomorrow';
    const accepted = await sendPlusPush(user._id, {
      type: 'plus_trial_ending',
      path: '/?plus=ending',
      title: `Your Plus ends ${when}`,
      body: 'Your trial won’t renew. Your account will switch back to the free plan.',
    });
    if (!accepted) continue;
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { 'plusSubscription.trialEndingFor': endsAt } },
    );
    sent += 1;
  }
  return { scanned: candidates.length, sent };
}

type PreviewCandidate = {
  _id: string;
  plusPreview?: unknown;
  plusSubscription?: unknown;
  notificationPrefs?: { timezone?: string };
};

export async function runPlusPreviewEndingReminders() {
  const now = Date.now();
  const candidates = await UserModel.find({
    'plusPreview.endsAt': {
      $gt: new Date(now),
      $lte: new Date(now + PLUS_PREVIEW_ENDING_LEAD_MS),
    },
    'plusPreview.endingPushAt': null,
  })
    .select('_id plusPreview plusSubscription notificationPrefs.timezone')
    .lean<PreviewCandidate[]>();

  let sent = 0;
  for (const user of candidates) {
    const state = plusPreviewState(user, now);
    if (state.phase !== 'active' || !state.endsAt) continue;
    const tz = user.notificationPrefs?.timezone || 'UTC';
    if (isQuietHour(new Date(now), tz)) continue;
    const when =
      dayKeyIn(new Date(state.endsAt), tz) === dayKeyIn(new Date(now), tz)
        ? 'today'
        : 'tomorrow';
    const accepted = await sendPlusPush(user._id, {
      type: 'plus_preview_ending',
      path: '/?plus=preview',
      ...previewEndPush(when),
    });
    if (!accepted) continue;
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { 'plusPreview.endingPushAt': new Date(now) } },
    );
    sent += 1;
  }
  return { scanned: candidates.length, sent };
}
