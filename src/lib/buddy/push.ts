import UserModel from '@/lib/models/User';
import { sendNote } from '@/lib/notifications/send';
import { HOUR } from '@/lib/notifications/policy';
import type { NotificationPrefs } from '@/lib/types/UserDoc';

const social = {
  friend_request: ['New friend request', 'Someone would like to share daily wins with you.'],
  friend_accepted: ['Friend request accepted', 'You’re friends now. A very good day at the pond.'],
  buddy_invite: ['Goal Buddy invite', 'A friend wants to share a task. Take a look together.'],
  buddy_accepted: ['You’re Goal Buddies', 'Your shared task is ready. I’ll cheer for both of you.'],
  buddy_repeat_request: ['New schedule proposed', 'Your buddy suggested a change. The two of you get to decide.'],
  buddy_repeat_approved: ['Schedule updated', 'Your buddy agreed. You’re on the new schedule together.'],
};

export async function sendBuddyPush(userId: string, opts: { path: string; type: keyof typeof social }) {
  try {
    const user = await UserModel.findById(userId).select('notificationPrefs')
      .lean<{ notificationPrefs?: NotificationPrefs }>();
    const prefs = user?.notificationPrefs;
    if (!prefs?.enabled || prefs.socialInvites === false) return;
    const [title, body] = social[opts.type];
    await sendNote(userId, prefs.fcmTokens ?? [], { title, body, template: opts.type }, opts, 'social', 12 * HOUR);
  } catch {
    console.error('Social notification failed', opts.type);
  }
}
