import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import TaskModel from '@/lib/models/Task';
import { settleFlyGrant } from '@/lib/economy/ledger';
import { roomConceptFor } from '@/lib/room/conceptServer';
import { getZonedToday } from '@/lib/utils';
import { recordNotificationAction } from '@/lib/notifications/actions';
import {
  ADVENTURE_ENERGY_MAX,
  ADVENTURE_REWARD_FLIES,
  ADVENTURE_TRIP_MS,
  adventureBoostMinutes,
  adventureEndsAt,
  adventureTickets,
  buildAdventureStatus,
  countedTaskIds,
  energyFromCounted,
  isAdventureActive,
  tripCoversDay,
  type AdventureBook,
  type AdventureCharge,
  type AdventureRecord,
  type AdventureResponse,
  type AdventureTalk,
} from './adventure';
import {
  STORY_TRAIT_GAIN,
  findStoryChoice,
  shortTaskText,
  storyEpisodeAt,
  type StoryChoiceId,
} from './story';

type AdventureUser = {
  _id: unknown;
  email?: string | null;
  adventure?: AdventureRecord | null;
  adventureCharge?: AdventureCharge | null;
  adventureBook?: AdventureBook | null;
  wardrobe?: { flyDaily?: { date?: string; taskIds?: string[] } };
};

const FIELDS = 'email adventure adventureCharge adventureBook wardrobe.flyDaily';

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

async function namedTask(
  userId: string,
  record: AdventureRecord,
): Promise<Pick<AdventureTalk, 'task' | 'taskKind'>> {
  const boostIds = record.boostTaskIds ?? [];
  const fuelIds = record.fuelTaskIds ?? [];
  const ids = [...boostIds, ...fuelIds];
  if (!ids.length) return { task: null, taskKind: null };
  const tasks = await TaskModel.find({ userId, id: { $in: ids } })
    .select('id text')
    .lean<{ id: string; text?: string }[]>();
  const textOf = (id: string) => shortTaskText(tasks.find((task) => task.id === id)?.text);
  for (const id of boostIds) {
    const text = textOf(id);
    if (text) return { task: text, taskKind: 'boost' };
  }
  for (const id of fuelIds) {
    const text = textOf(id);
    if (text) return { task: text, taskKind: 'fuel' };
  }
  return { task: null, taskKind: null };
}

async function waitingTalk(user: AdventureUser, now: number): Promise<AdventureTalk | null> {
  const record = user.adventure;
  if (!record || record.talk || !tripIsOver(record, now)) return null;
  const named = await namedTask(String(user._id), record).catch(() => ({
    task: null,
    taskKind: null,
  }));
  return {
    episode: storyEpisodeAt(storyIndex(user.adventureBook)).id,
    carry: user.adventureBook?.story?.last ?? null,
    boosts: record.boostTaskIds?.length ?? 0,
    boostMinutes: adventureBoostMinutes(record),
    ...named,
  };
}

async function respond(user: AdventureUser, timezone: string): Promise<AdventureResponse> {
  const now = Date.now();
  return buildAdventureStatus({
    record: user.adventure,
    charge: user.adventureCharge,
    flyDaily: user.wardrobe?.flyDaily,
    today: getZonedToday(timezone),
    timezone,
    now,
    talk: await waitingTalk(user, now),
    episode: storyEpisodeAt(storyIndex(user.adventureBook)).id,
    tickets: adventureTickets(user.adventureBook),
  });
}

async function startAdventure(
  userId: string,
  today: string,
  opts: {
    requireNewDay: boolean;
    occurrenceKey: string;
    source: 'adventure' | 'admin';
    fuelTaskIds?: string[];
    previous?: AdventureRecord | null;
  },
) {
  const record: AdventureRecord = {
    day: today,
    startedAt: new Date(),
    boostTaskIds: [],
    reward: ADVENTURE_REWARD_FLIES,
    journey: 'train',
    startSeen: false,
    returnSeen: false,
    fuelTaskIds: opts.fuelTaskIds ?? [],
  };
  const filter: Record<string, unknown> = { _id: userId };
  if (opts.requireNewDay) {
    // Only replace the exact trip checked for eligibility, never a new one
    // started by another task request while this one was in flight.
    if (opts.previous?.day === today) return false;
    filter['adventure.startedAt'] = opts.previous?.startedAt ?? { $exists: false };
  }
  const ticketOwed =
    !!opts.previous && !opts.previous.talk && tripIsOver(opts.previous, Date.now());
  const started = await UserModel.updateOne(filter, {
    $set: { adventure: record },
    ...(ticketOwed ? { $inc: { 'adventureBook.tickets.train': 1 } } : {}),
  });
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
      await startAdventure(userId, today, {
        requireNewDay: true,
        occurrenceKey: `adventure:${today}`,
        source: 'adventure',
        fuelTaskIds: counted.slice(0, ADVENTURE_ENERGY_MAX),
        previous: record,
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
    if (picked && !record.talk && tripIsOver(record, Date.now())) {
      const answer = await UserModel.updateOne(
        { _id: userId, 'adventure.day': record.day, 'adventure.talk': { $exists: false } },
        {
          $set: {
            'adventure.talk': { episode: episode.id, choice: picked.id, at: new Date() },
            'adventure.returnSeen': true,
            'adventure.startSeen': true,
            'adventureBook.story': {
              next: index + 1,
              last: { episode: episode.id, choice: picked.id },
            },
          },
          $inc: {
            'adventureBook.tickets.train': 1,
            [`frogTraits.${picked.trait}`]: STORY_TRAIT_GAIN,
          },
        },
      );
      if (answer.modifiedCount) await recordNotificationAction(userId, {
        kind: 'story', trip: +new Date(record.startedAt), episode: episode.id,
      });
    }
  } else if (isAdmin && action === 'debug-start') {
    await startAdventure(userId, today, {
      requireNewDay: false,
      occurrenceKey: `adventure-test:${Date.now()}`,
      source: 'admin',
      previous: user.adventure,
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
        $unset: { 'adventure.talk': 1, 'adventure.backPushed': 1, 'adventure.lastBoostDay': 1 },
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
