import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { settleFlyGrant } from '@/lib/economy/ledger';
import { roomConceptFor } from '@/lib/room/conceptServer';
import { getZonedToday } from '@/lib/utils';
import {
  ADVENTURE_ENERGY_MAX,
  ADVENTURE_REWARD_FLIES,
  ADVENTURE_TRIP_MS,
  buildAdventureStatus,
  countedTaskIds,
  energyFromCounted,
  isAdventureActive,
  type AdventureCharge,
  type AdventureRecord,
  type AdventureResponse,
} from './adventure';

type AdventureUser = {
  _id: unknown;
  email?: string | null;
  adventure?: AdventureRecord | null;
  adventureCharge?: AdventureCharge | null;
  wardrobe?: { flyDaily?: { date?: string; taskIds?: string[] } };
};

const FIELDS = 'email adventure adventureCharge wardrobe.flyDaily';

async function loadUser(userId: string) {
  await connectMongo();
  return UserModel.findById(userId).select(FIELDS).lean<AdventureUser>();
}

function respond(user: AdventureUser, today: string): AdventureResponse {
  return buildAdventureStatus({
    record: user.adventure,
    charge: user.adventureCharge,
    flyDaily: user.wardrobe?.flyDaily,
    today,
    now: Date.now(),
  });
}

async function startAdventure(
  userId: string,
  today: string,
  opts: { requireNewDay: boolean; occurrenceKey: string; source: 'adventure' | 'admin' },
) {
  const record: AdventureRecord = {
    day: today,
    startedAt: new Date(),
    boostTaskIds: [],
    reward: ADVENTURE_REWARD_FLIES,
    journey: 'train',
    startSeen: false,
    returnSeen: false,
  };
  const filter: Record<string, unknown> = { _id: userId };
  if (opts.requireNewDay) filter['adventure.day'] = { $ne: today };
  const started = await UserModel.updateOne(filter, { $set: { adventure: record } });
  if (!started.modifiedCount) return false;

  const settlement = await settleFlyGrant({
    userId,
    source: opts.source,
    occurrenceKey: opts.occurrenceKey,
    dayKey: today,
    targetAmount: ADVENTURE_REWARD_FLIES,
    skipBreaker: true,
    meta: { adventure: record.journey },
  });
  if (settlement.delta > 0) {
    await UserModel.updateOne(
      { _id: userId },
      { $inc: { 'wardrobe.flies': settlement.delta } },
    );
  }
  return true;
}

export async function adventureStatusFor(
  userId: string,
  timezone: string,
): Promise<AdventureResponse> {
  const user = await loadUser(userId);
  if (!user || !roomConceptFor(user.email)) return { enabled: false };
  return respond(user, getZonedToday(timezone));
}

export async function settleAdventureForTask(args: {
  userId: string;
  timezone: string;
  taskId: string;
  completed: boolean;
}): Promise<AdventureResponse | undefined> {
  const { userId, timezone, taskId, completed } = args;
  const user = await loadUser(userId);
  if (!user || !roomConceptFor(user.email)) return undefined;
  const today = getZonedToday(timezone);
  const now = Date.now();
  const record = user.adventure ?? null;
  const active = isAdventureActive(record, now);
  const flyDaily = user.wardrobe?.flyDaily;
  const fedToday =
    flyDaily?.date === today && (flyDaily.taskIds ?? []).includes(taskId);
  const stored = user.adventureCharge;
  const storedIds = stored?.day === today ? stored.taskIds ?? [] : [];
  const fresh =
    completed && !storedIds.includes(taskId) && (fedToday || active);
  const counted = countedTaskIds(stored, flyDaily, today);
  const nextCounted =
    fresh && !counted.includes(taskId) ? [...counted, taskId] : counted;
  if (nextCounted.some((id) => !storedIds.includes(id))) {
    await UserModel.updateOne(
      { _id: userId },
      { $set: { adventureCharge: { day: today, taskIds: nextCounted } } },
    );
  }

  if (fresh && active) {
    await UserModel.updateOne(
      { _id: userId },
      { $addToSet: { 'adventure.boostTaskIds': taskId } },
    );
  } else if (
    fresh &&
    record?.day !== today &&
    energyFromCounted(nextCounted) >= ADVENTURE_ENERGY_MAX
  ) {
    await startAdventure(userId, today, {
      requireNewDay: true,
      occurrenceKey: `adventure:${today}`,
      source: 'adventure',
    });
  }

  const after = await loadUser(userId);
  return after ? respond(after, today) : undefined;
}

export type AdventureAction =
  | 'start-seen'
  | 'return-seen'
  | 'debug-start'
  | 'debug-end'
  | 'debug-reset';

export async function applyAdventureAction(args: {
  userId: string;
  timezone: string;
  action: AdventureAction;
  isAdmin: boolean;
}): Promise<AdventureResponse> {
  const { userId, timezone, action, isAdmin } = args;
  const user = await loadUser(userId);
  if (!user || !roomConceptFor(user.email)) return { enabled: false };
  const today = getZonedToday(timezone);

  if (action === 'start-seen' && user.adventure) {
    await UserModel.updateOne({ _id: userId }, { $set: { 'adventure.startSeen': true } });
  } else if (action === 'return-seen' && user.adventure) {
    const record = user.adventure;
    if (!isAdventureActive(record, Date.now())) {
      await UserModel.updateOne(
        { _id: userId },
        { $set: { 'adventure.returnSeen': true, 'adventure.startSeen': true } },
      );
    }
  } else if (isAdmin && action === 'debug-start') {
    await startAdventure(userId, today, {
      requireNewDay: false,
      occurrenceKey: `adventure-test:${Date.now()}`,
      source: 'admin',
    });
  } else if (isAdmin && action === 'debug-end' && user.adventure) {
    await UserModel.updateOne(
      { _id: userId },
      {
        $set: {
          'adventure.startedAt': new Date(Date.now() - ADVENTURE_TRIP_MS),
          'adventure.boostTaskIds': [],
          'adventure.startSeen': true,
          'adventure.returnSeen': false,
        },
      },
    );
  } else if (isAdmin && action === 'debug-reset') {
    await UserModel.updateOne(
      { _id: userId },
      { $unset: { adventure: 1, adventureCharge: 1 } },
    );
  }

  const fresh = await loadUser(userId);
  return fresh ? respond(fresh, today) : { enabled: false };
}
