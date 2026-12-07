import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { roomConceptFor } from '@/lib/room/conceptServer';
import { sendWardrobePush } from '@/lib/skins/push';
import {
  PUSH_VOICE_VARIANT,
  adventureBackMessage,
  firstName,
  type CopyCursors,
} from '@/lib/notifications/frogVoice';
import { adventureEndsAt, type AdventureRecord } from './adventure';

const EARLIEST_HOUR = 9;
const LATEST_HOUR = 21;
const MIN_GAP_MS = 3 * 60 * 60 * 1000;
const STALE_MS = 20 * 60 * 60 * 1000;

type Candidate = {
  _id: string;
  name?: string | null;
  email?: string | null;
  frogName?: string | null;
  adventure?: AdventureRecord | null;
  notificationPrefs?: {
    timezone?: string;
    lastNotifiedAt?: Date | string | null;
    copyCursor?: CopyCursors;
  };
};

function hourIn(tz: string): number {
  try {
    return (
      parseInt(
        new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          hour: 'numeric',
          hour12: false,
        }).format(new Date()),
        10,
      ) % 24
    );
  } catch {
    return new Date().getUTCHours();
  }
}

export async function runAdventureBackPushes(): Promise<{
  scanned: number;
  sent: number;
  notifiedUserIds: Set<string>;
}> {
  await connectMongo();
  const notifiedUserIds = new Set<string>();

  const users = (await UserModel.find(
    {
      'adventure.startedAt': { $exists: true },
      'adventure.backPushed': { $ne: true },
      'adventure.returnSeen': { $ne: true },
      'adventure.talk': { $exists: false },
      'notificationPrefs.enabled': true,
      'notificationPrefs.fcmTokens.0': { $exists: true },
    },
    {
      name: 1,
      email: 1,
      frogName: 1,
      adventure: 1,
      'notificationPrefs.timezone': 1,
      'notificationPrefs.lastNotifiedAt': 1,
      'notificationPrefs.copyCursor': 1,
    },
  ).lean()) as unknown as Candidate[];

  let sent = 0;
  const now = Date.now();

  for (const user of users) {
    const record = user.adventure;
    if (!record || !roomConceptFor(user.email)) continue;
    const endedAt = adventureEndsAt(record);
    if (now < endedAt || now - endedAt > STALE_MS) continue;

    const hour = hourIn(user.notificationPrefs?.timezone || 'UTC');
    if (hour < EARLIEST_HOUR || hour > LATEST_HOUR) continue;

    const last = user.notificationPrefs?.lastNotifiedAt;
    if (last && now - new Date(last).getTime() < MIN_GAP_MS) continue;

    const claimed = await UserModel.updateOne(
      {
        _id: user._id,
        'adventure.day': record.day,
        'adventure.backPushed': { $ne: true },
        'adventure.returnSeen': { $ne: true },
      },
      { $set: { 'adventure.backPushed': true } },
    );
    if (claimed.modifiedCount !== 1) continue;

    const line = adventureBackMessage({
      frog: user.frogName?.trim() || 'Your frog',
      name: firstName(user.name),
      cursors: user.notificationPrefs?.copyCursor,
    });
    const ok = await sendWardrobePush(user._id, {
      title: line.title,
      body: line.body,
      type: 'adventure_back',
      path: '/',
      data: { variant: PUSH_VOICE_VARIANT, ...(line.mood ? { mood: line.mood } : {}) },
    });
    if (!ok) continue;

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          'notificationPrefs.lastNotifiedAt': new Date(),
          [`notificationPrefs.copyCursor.${line.bucket}`]: line.cursor,
        },
      },
    );
    notifiedUserIds.add(String(user._id));
    sent += 1;
  }

  return { scanned: users.length, sent, notifiedUserIds };
}
