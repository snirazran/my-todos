import UserModel from '@/lib/models/User';
import FriendRequestModel from '@/lib/models/FriendRequest';
import TaskBondModel from '@/lib/models/TaskBond';
import { cursorUpdate, sendNote } from '@/lib/notifications/send';
import { pondMailNote, socialNote, type SocialKind } from '@/lib/notifications/frogVoice';
import { clockFor, elapsed, HOUR, inQuietHours, isFocusing, MINUTE } from '@/lib/notifications/policy';
import type { NotificationPrefs, UserDoc } from '@/lib/types/UserDoc';

type SocialPush = { path: string; type: SocialKind; mail?: string; from?: string };
type Recipient = Pick<UserDoc, 'activeFrogodoroTimer'> & { notificationPrefs?: NotificationPrefs };

const giftKinds = new Set<SocialKind>(['friend_gift', 'friend_sticker', 'friend_thanks']);
const STICKER_GAP = 30 * MINUTE;

function wants(prefs: NotificationPrefs, type: SocialKind) {
  return (giftKinds.has(type) ? prefs.friendGifts : prefs.socialInvites) !== false;
}

function mustWait(prefs: NotificationPrefs, timer: Recipient['activeFrogodoroTimer'], now: Date) {
  return inQuietHours(prefs, clockFor(prefs, now)) || isFocusing(+now, timer);
}

async function deliver(userId: string, prefs: NotificationPrefs, { type, path, mail, from }: SocialPush) {
  const note = socialNote(type, from, prefs.copyCursor);
  const sent = await sendNote(userId, prefs.fcmTokens ?? [], note, { type, path, mail }, 'social', 12 * HOUR);
  if (sent) await UserModel.updateOne({ _id: userId }, {
    $set: { 'notificationPrefs.lastSocialAt': new Date(), ...cursorUpdate(note) },
  });
  return sent;
}

export async function sendBuddyPush(userId: string, push: SocialPush) {
  try {
    const user = await UserModel.findById(userId).select('notificationPrefs activeFrogodoroTimer').lean<Recipient>();
    const prefs = user?.notificationPrefs;
    if (!prefs?.enabled || !prefs.fcmTokens?.length || !wants(prefs, push.type)) return;
    const now = new Date();
    if (mustWait(prefs, user?.activeFrogodoroTimer, now)) {
      await UserModel.updateOne({ _id: userId }, {
        $push: { 'notificationPrefs.socialQueue': { $each: [{ ...push, at: now }], $slice: -20 } },
      });
      return;
    }
    if (push.type === 'friend_sticker') {
      const claimed = await UserModel.updateOne({
        _id: userId, 'notificationPrefs.lastStickerAt': { $not: { $gt: new Date(+now - STICKER_GAP) } },
      }, { $set: { 'notificationPrefs.lastStickerAt': now } });
      if (!claimed.modifiedCount) return;
    }
    await deliver(userId, prefs, push);
  } catch {
    console.error('Social notification failed', push.type);
  }
}

async function stillWaiting(mail?: string) {
  if (!mail) return true;
  const [kind, id] = mail.split(':');
  if (kind === 'gift') return !!await UserModel.exists({ 'pondParcels.id': id });
  if (kind === 'friend') return !!await FriendRequestModel.exists({ _id: id, status: 'pending' });
  return !!await TaskBondModel.exists({
    bondId: id, status: 'pending', $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  });
}

export async function flushSocialQueue(userId: string, user: Recipient) {
  const prefs = user.notificationPrefs;
  const now = new Date();
  if (!prefs?.socialQueue?.length || mustWait(prefs, user.activeFrogodoroTimer, now)) return false;
  const before = await UserModel.findOneAndUpdate(
    { _id: userId, 'notificationPrefs.socialQueue.0': { $exists: true } },
    { $unset: { 'notificationPrefs.socialQueue': 1 } },
    { projection: { 'notificationPrefs.socialQueue': 1, 'notificationPrefs.lastActiveAt': 1 } },
  ).lean<Recipient>();
  const { socialQueue = [], lastActiveAt } = before?.notificationPrefs ?? {};
  const candidates = socialQueue.filter(item => wants(prefs, item.type) && elapsed(+now, item.at) < 24 * HOUR &&
    (!lastActiveAt || +new Date(lastActiveAt) < +new Date(item.at)));
  const checks = await Promise.all(candidates.map(item => stillWaiting(item.mail)));
  const ready = candidates.filter((_, i) => checks[i]);
  if (!ready.length) return false;
  if (ready.length === 1) return deliver(userId, prefs, ready[0]);
  const sent = await sendNote(userId, prefs.fcmTokens ?? [], pondMailNote(ready.length),
    { type: 'pond_mail', path: '/' }, 'social', 12 * HOUR);
  if (sent) await UserModel.updateOne({ _id: userId }, { $set: { 'notificationPrefs.lastSocialAt': now } });
  return sent;
}
