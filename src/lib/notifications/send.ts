import { randomUUID } from 'node:crypto';
import UserModel from '@/lib/models/User';
import NotificationVisit, { type Destination } from '@/lib/models/NotificationVisit';
import { getAdminMessaging } from '@/lib/firebaseAdmin';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { PUSH_VOICE_VARIANT, type Note } from './frogVoice';
import { HOUR } from './policy';

export function cursorUpdate(note: Note) {
  return note.bucket ? { [`notificationPrefs.copyCursor.${note.bucket}`]: note.cursor } : {};
}

export async function sendNote(userId: string, tokens: string[], note: Note, destination: Destination, slot: string, ttl = HOUR) {
  if (!tokens.length || ttl <= 0) return false;
  const id = randomUUID();
  const { title, body } = note;
  const { type, path } = destination;
  const recap = type === 'weekly_recap';
  const properties = { notification_type: type, variant: PUSH_VOICE_VARIANT, template_id: note.template, slot };
  try {
    const messaging = getAdminMessaging();
    await NotificationVisit.create({
      _id: id, userId, properties, destination, reply: note.reply, expiresAt: new Date(Date.now() + 48 * HOUR),
    });
    const invalid: string[] = [];
    const results = await Promise.all(Array.from(new Set(tokens)).map(async token => {
      try {
        await messaging.send({
          token, notification: { title, body },
          data: { type, path, visit: id, slot, variant: PUSH_VOICE_VARIANT },
          android: { priority: 'high', ttl, notification: {
            ...(recap ? { channelId: 'weekly_recap', sound: 'alarm_frog' } : { channelId: 'task_reminders' }),
            icon: 'ic_notification', color: '#4CAF50',
          } },
          webpush: { headers: { TTL: String(Math.floor(ttl / 1000)) },
            notification: { icon: '/192x192.png', badge: '/192x192.png' } },
          apns: {
            headers: { 'apns-expiration': String(Math.floor((Date.now() + ttl) / 1000)) },
            payload: { aps: { alert: { title, body }, sound: recap ? 'frog.caf' : 'default' } },
          },
        });
        return true;
      } catch (err) {
        const code = (err as { code?: string }).code;
        if (code === 'messaging/registration-token-not-registered' ||
            code === 'messaging/invalid-registration-token') invalid.push(token);
        return false;
      }
    }));
    if (invalid.length) {
      await UserModel.updateOne({ _id: userId }, {
        $pull: Object.fromEntries(['fcmTokens', 'androidFcmTokens', 'iosFcmTokens', 'webFcmTokens']
          .map(key => [`notificationPrefs.${key}`, { $in: invalid }])),
      }).catch(() => {});
    }
    if (results.some(Boolean)) {
      await recordAnalyticsEvent({ userId, name: 'notification_sent', properties }).catch(() => {});
      return true;
    }
    await NotificationVisit.deleteOne({ _id: id });
  } catch {
    console.error('Notification send failed', type);
  }
  return false;
}
