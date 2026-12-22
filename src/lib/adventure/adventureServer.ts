import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { settleFlyGrant } from '@/lib/economy/ledger';
import { roomConceptFor } from '@/lib/room/conceptServer';
import { getZonedToday } from '@/lib/utils';
import { recordNotificationAction } from '@/lib/notifications/actions';
import {
  ADVENTURE_ENERGY_MAX,
  ADVENTURE_REWARD_FLIES,
  ADVENTURE_TRIP_MS,
  TICKET_GIFT_ID,
  addTicketToCard,
  adventureCard,
  adventureEndsAt,
  buildAdventureStatus,
  countedTaskIds,
  energyFromCounted,
  isAdventureActive,
  tripCoversDay,
  type AdventureBook,
  type AdventureCharge,
  type AdventurePayout,
  type AdventureRecord,
  type AdventureResponse,
  type AdventureTalk,
} from './adventure';
import {
  STORY_TRAIT_GAIN,
  findStoryChoice,
  storyEpisodeAt,
  type StoryChoiceId,
} from './story';

type AdventureUser = {
  _id: unknown;
  email?: string | null;
  adventure?: AdventureRecord | null;
  adventureCharge?: AdventureCharge | null;
  adventureBook?: AdventureBook | null;
  wardrobe?: { flies?: number; flyDaily?: { date?: string; taskIds?: string[] } };
};

const FIELDS = 'email adventure adventureCharge adventureBook wardrobe.flyDaily wardrobe.flies';

async function loadUser(userId: string) {
  await connectMongo();
  return UserModel.findById(userId).select(FIELDS).lean<AdventureUser>();
}

function storyIndex(book: AdventureBook | null | undefined) {
  const next = book?.story?.next;
  return typeof next === 'number' && Number.isFinite(next) && next > 0 ? Math.floor(next) : 0;
}

function tripIsOver(record: AdventureRecord | null | undefined, now: number) {
  return !!record && now >= adventureEndsAt(record);
}

function waitingTalk(user: AdventureUser, now: number): AdventureTalk | null {
  const record = user.adventure;
  if (!record || record.talk || record.skipped || !tripIsOver(record, now)) return null;
  return { episode: storyEpisodeAt(storyIndex(user.adventureBook)).id };
}

function respond(
  user: AdventureUser,
  timezone: string,
  payout?: AdventurePayout,
): AdventureResponse {
  const now = Date.now();
  return buildAdventureStatus({
    record: user.adventure,
    charge: user.adventureCharge,
    flyDaily: user.wardrobe?.flyDaily,
    today: getZonedToday(timezone),
    timezone,
    now,
    talk: waitingTalk(user, now),
    episode: storyEpisodeAt(storyIndex(user.adventureBook)).id,
    card: adventureCard(user.adventureBook),
    payout,
  });
}

async function payTripFlies(userId: string, record: AdventureRecord, today: string) {
  if (!record.payOnReturn) return;
  const settlement = await settleFlyGrant({
    userId,
    source: record.test ? 'admin' : 'adventure',
    occurrenceKey: record.test
      ? `adventure-test:${new Date(record.startedAt).getTime()}`
      : `adventure:${record.day}`,
    dayKey: today,
    targetAmount: record.reward,
    skipBreaker: true,
    meta: { adventure: record.journey },
  });
  if (settlement.delta > 0) {
    await UserModel.updateOne(
      { _id: userId },
      { $inc: { 'wardrobe.flies': settlement.delta } },
    );
  }
}

const unsettled = (userId: string, record: AdventureRecord) => ({
  _id: userId,
  'adventure.startedAt': record.startedAt,
  'adventure.talk': { $exists: false },
  'adventure.skipped': { $ne: true },
});

async function settleSkippedTrip(user: AdventureUser, userId: string, today: string) {
  const record = user.adventure;
  if (!record || record.talk || !tripIsOver(record, Date.now())) return;
  if (!record.skipped) {
    await UserModel.updateOne(unsettled(userId, record), {
      $set: {
        'adventure.skipped': true,
        'adventureBook.card': addTicketToCard(adventureCard(user.adventureBook), false).card,
      },
      $inc: { 'adventureBook.tickets.train': 1 },
    });
  }
  await payTripFlies(userId, record, today);
}

async function startAdventure(
  user: AdventureUser,
  userId: string,
  today: string,
  opts: { requireNewDay: boolean; test?: boolean; fuelTaskIds?: string[] },
) {
  const previous = user.adventure ?? null;
  const record: AdventureRecord = {
    day: today,
    startedAt: new Date(),
    boostTaskIds: [],
    reward: ADVENTURE_REWARD_FLIES,
    journey: 'train',
    startSeen: false,
    returnSeen: false,
    fuelTaskIds: opts.fuelTaskIds ?? [],
    payOnReturn: true,
    ...(opts.test ? { test: true } : {}),
  };
  const filter: Record<string, unknown> = { _id: userId };
  if (opts.requireNewDay) {
    // Only replace the exact trip checked for eligibility, never a new one
    // started by another task request while this one was in flight.
    if (previous?.day === today) return;
    filter['adventure.startedAt'] = previous?.startedAt ?? { $exists: false };
  }
  await settleSkippedTrip(user, userId, today);
  await UserModel.updateOne(filter, { $set: { adventure: record } });
}

export async function adventureStatusFor(
  userId: string,
  timezone: string,
): Promise<AdventureResponse> {
  const user = await loadUser(userId);
  if (!user || !roomConceptFor(user.email)) return { enabled: false };
  return respond(user, timezone);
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
  const stored = user.adventureCharge;
  const storedIds = stored?.day === today ? stored.taskIds ?? [] : [];
  const fresh = completed && !storedIds.includes(taskId);

  if (record && isAdventureActive(record, now)) {
    // Tasks completed on the train only shorten this trip. Don't also
    // store them as fuel for a new departure after midnight.
    if (!fresh || record.boostTaskIds?.includes(taskId)) return respond(user, timezone);
    await UserModel.updateOne(
      { _id: userId, 'adventure.startedAt': record.startedAt },
      {
        $addToSet: { 'adventure.boostTaskIds': taskId },
        $max: { 'adventure.lastBoostDay': today },
      },
    );
  } else {
    if (tripCoversDay(record, today, timezone)) return respond(user, timezone);
    const flyDaily = user.wardrobe?.flyDaily;
    const counted = countedTaskIds(stored, flyDaily, today);
    if (counted.some((id) => !storedIds.includes(id))) {
      await UserModel.updateOne(
        { _id: userId },
        { $set: { adventureCharge: { day: today, taskIds: counted } } },
      );
    }

    if (fresh && counted.includes(taskId) && energyFromCounted(counted) >= ADVENTURE_ENERGY_MAX) {
      await startAdventure(user, userId, today, {
        requireNewDay: true,
        fuelTaskIds: counted.slice(0, ADVENTURE_ENERGY_MAX),
      });
    }
  }

  const after = await loadUser(userId);
  return after ? respond(after, timezone) : undefined;
}

export type AdventureAction =
  | 'start-seen'
  | 'return-seen'
  | 'talk-answer'
  | 'debug-start'
  | 'debug-end'
  | 'debug-reset';

export async function applyAdventureAction(args: {
  userId: string;
  timezone: string;
  action: AdventureAction;
  isAdmin: boolean;
  startedAt?: number;
  choice?: StoryChoiceId | null;
}): Promise<AdventureResponse> {
  const { userId, timezone, action, isAdmin, choice } = args;
  const user = await loadUser(userId);
  if (!user || !roomConceptFor(user.email)) return { enabled: false };
  const today = getZonedToday(timezone);

  // A delayed acknowledgement must not dismiss the next day's journey.
  if (args.startedAt !== undefined &&
      (!user.adventure || new Date(user.adventure.startedAt).getTime() !== args.startedAt)) {
    return respond(user, timezone);
  }
  if (action === 'start-seen' && user.adventure) {
    await UserModel.updateOne(
      { _id: userId, 'adventure.startedAt': user.adventure.startedAt },
      { $set: { 'adventure.startSeen': true } },
    );
  } else if (action === 'return-seen' && user.adventure) {
    const record = user.adventure;
    if (!isAdventureActive(record, Date.now())) {
      await UserModel.updateOne(
        { _id: userId, 'adventure.startedAt': record.startedAt },
        { $set: { 'adventure.returnSeen': true, 'adventure.startSeen': true } },
      );
    }
  } else if (action === 'talk-answer' && user.adventure) {
    const record = user.adventure;
    const index = storyIndex(user.adventureBook);
    const episode = storyEpisodeAt(index);
    const picked = findStoryChoice(episode, choice);
    if (picked && !record.talk && !record.skipped && tripIsOver(record, Date.now())) {
      const { card, gift } = addTicketToCard(adventureCard(user.adventureBook), true);
      const giftId = gift ? TICKET_GIFT_ID : null;
      const answer = await UserModel.updateOne(unsettled(userId, record), {
        $set: {
          'adventure.talk': { episode: episode.id, choice: picked.id, at: new Date() },
          'adventure.payout': { flies: record.payOnReturn ? record.reward : 0, giftId },
          'adventure.returnSeen': true,
          'adventure.startSeen': true,
          'adventureBook.card': card,
          'adventureBook.story': {
            next: index + 1,
            last: { episode: episode.id, choice: picked.id },
          },
        },
        $inc: {
          'adventureBook.tickets.train': 1,
          [`frogTraits.${picked.trait}`]: STORY_TRAIT_GAIN,
          ...(giftId ? { [`wardrobe.inventory.${giftId}`]: 1 } : {}),
        },
        ...(giftId ? { $addToSet: { 'wardrobe.unseenItems': giftId } } : {}),
      });
      if (answer.modifiedCount) await recordNotificationAction(userId, {
        kind: 'story', trip: +new Date(record.startedAt), episode: episode.id,
      });
    }
    const settled = await loadUser(userId);
    if (!settled) return { enabled: false };
    const done = settled.adventure;
    if (!done?.talk || !done.payout ||
        new Date(done.startedAt).getTime() !== new Date(record.startedAt).getTime()) {
      return respond(settled, timezone);
    }
    await payTripFlies(userId, done, today);
    const paid = await loadUser(userId);
    return respond(paid ?? settled, timezone, {
      ...done.payout,
      balance: paid?.wardrobe?.flies ?? 0,
    });
  } else if (isAdmin && action === 'debug-start') {
    await startAdventure(user, userId, today, { requireNewDay: false, test: true });
  } else if (isAdmin && action === 'debug-end' && user.adventure) {
    await UserModel.updateOne(
      { _id: userId },
      {
        $set: {
          'adventure.startedAt': new Date(Date.now() - ADVENTURE_TRIP_MS),
          'adventure.boostTaskIds': [],
          'adventure.startSeen': true,
          'adventure.returnSeen': false,
          'adventure.payOnReturn': true,
          'adventure.test': true,
        },
        $unset: { 'adventure.talk': 1, 'adventure.payout': 1, 'adventure.skipped': 1, 'adventure.backPushed': 1, 'adventure.lastBoostDay': 1 },
      },
    );
  } else if (isAdmin && action === 'debug-reset') {
    await UserModel.updateOne(
      { _id: userId },
      { $unset: { adventure: 1, adventureCharge: 1, adventureBook: 1 } },
    );
  }

  const fresh = await loadUser(userId);
  return fresh ? respond(fresh, timezone) : { enabled: false };
}
