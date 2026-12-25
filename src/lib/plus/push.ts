import UserModel from '@/lib/models/User';
import { sendNote } from '@/lib/notifications/send';
import type { NotificationPrefs } from '@/lib/types/UserDoc';

export async function sendPlusPush(
  userId: string,
  opts: {
    title: string;
    body: string;
    type: 'plus_trial_reminder' | 'plus_trial_ending' | 'plus_preview_ending';
    path?: string;
    ttl?: number;
  },
) {
  try {
    const user = await UserModel.findById(userId).select('notificationPrefs').lean<{ notificationPrefs?: NotificationPrefs }>();
    const prefs = user?.notificationPrefs;
    if (!prefs?.enabled) return false;
    return await sendNote(userId, prefs.fcmTokens ?? [],
      { title: opts.title, body: opts.body, template: opts.type },
      { type: opts.type, path: opts.path ?? '/' }, 'account', opts.ttl);
  } catch {
    return false;
  }
}
