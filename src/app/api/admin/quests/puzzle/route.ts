import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUserId } from '@/lib/adminAuth';
import PuzzleEventModel from '@/lib/models/PuzzleEvent';
import UserModel from '@/lib/models/User';
import connectMongo from '@/lib/mongoose';
import {
  eventsOverlap,
  eventStatus,
  GALA_EVENT,
  PICTURE_ID,
  PUZZLE_LIMITS,
  type PuzzleEvent,
  type PuzzlePicture,
  type PuzzlePrize,
} from '@/lib/quests/puzzleEvent';
import {
  invalidatePuzzleEvents,
  loadPuzzleEvents,
  resolvePrizes,
  syncPuzzleLocks,
} from '@/lib/quests/puzzleEventServer';
import { isObtainableAt } from '@/lib/skins/availability';
import { buildById, getCachedCatalog } from '@/lib/skins/getCatalog';
import { shiftYMD } from '@/lib/weekStart';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

class EventError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && shiftYMD(value, 0) === value;

const between = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;

async function playerCounts(): Promise<Record<string, { playing: number; finished: number }>> {
  const rows = await UserModel.aggregate<{ _id: string; playing: number; finished: number }>([
    { $match: { 'countdownGala.start': { $gt: '' } } },
    {
      $group: {
        _id: { $ifNull: ['$countdownGala.eventId', GALA_EVENT.id] },
        finished: { $sum: { $cond: [{ $ifNull: ['$countdownGala.completedAt', false] }, 1, 0] } },
        playing: {
          $sum: {
            $cond: [{ $or: [{ $ifNull: ['$countdownGala.completedAt', false] }, { $eq: ['$countdownGala.settled', true] }] }, 0, 1],
          },
        },
      },
    },
  ]);
  return Object.fromEntries(rows.map(({ _id, ...counts }) => [_id, counts]));
}

async function adminEvents() {
  const [events, catalog] = await Promise.all([loadPuzzleEvents(true), getCachedCatalog()]);
  const byId = buildById(catalog);
  return Promise.all(events.map(async (event) => {
    if (event !== GALA_EVENT) return event;
    const { prizes } = await resolvePrizes(event.prizes);
    return {
      ...event,
      prizes: prizes.flatMap((prize) => (prize.kind === 'item' ? [{ kind: prize.kind, id: prize.id, amount: prize.amount }] : [])),
      exclusive: prizes.every((prize) => prize.kind !== 'item' || !isObtainableAt(byId[prize.id])),
    };
  }));
}

async function payload() {
  const [events, players] = await Promise.all([adminEvents(), playerCounts()]);
  return { events, players, today: new Date().toISOString().slice(0, 10) };
}

function readPrizes(input: unknown): PuzzlePrize[] {
  if (!Array.isArray(input) || !input.length) throw new EventError('Pick at least one prize');
  const { maxPrizes, maxAmount, maxFlies } = PUZZLE_LIMITS;
  if (input.length > maxPrizes) throw new EventError(`Pick up to ${maxPrizes} prizes`);
  const seen = new Set<string>();
  return input.map((prize) => {
    const { kind, id, amount } = prize ?? {};
    const flies = kind === 'flies';
    if (!flies && kind !== 'item' && kind !== 'furniture') throw new EventError('Unknown prize');
    if (!between(amount, 1, flies ? maxFlies : maxAmount)) throw new EventError('One of the amounts is not valid');
    if (!flies && (typeof id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(id))) throw new EventError('Unknown prize');
    const key = flies ? kind : `${kind}:${id}`;
    if (seen.has(key)) throw new EventError('The same prize is listed twice');
    seen.add(key);
    return flies ? { kind, amount } : { kind, id, amount };
  });
}

function readPicture(input: any): PuzzlePicture | null {
  if (!input) return null;
  if (!PICTURE_ID.test(String(input.id)) || typeof input.look !== 'string') throw new EventError('The picture is not valid');
  return { id: input.id, look: input.look.slice(0, 40), ...(input.custom === true && { custom: true }) };
}

function readEvent(input: any): PuzzleEvent {
  const title = typeof input?.title === 'string' ? input.title.trim().replace(/\s+/g, ' ') : '';
  if (!title) throw new EventError('The event needs a name');
  if (title.length > PUZZLE_LIMITS.title) throw new EventError(`The name can be up to ${PUZZLE_LIMITS.title} letters`);
  const { startsOn, days } = input;
  const endsOn = input.endsOn || null;
  if (!isDay(startsOn)) throw new EventError('Pick a start date');
  if (endsOn && (!isDay(endsOn) || endsOn < shiftYMD(startsOn, PUZZLE_LIMITS.minDays - 1))) {
    throw new EventError(`The event has to run for at least ${PUZZLE_LIMITS.minDays} days`);
  }
  if (!between(days, PUZZLE_LIMITS.minDays, PUZZLE_LIMITS.maxDays)) {
    throw new EventError(`Give each player ${PUZZLE_LIMITS.minDays} to ${PUZZLE_LIMITS.maxDays} days`);
  }
  return {
    id: typeof input.id === 'string' && input.id ? input.id : `puzzle-${crypto.randomUUID().slice(0, 8)}`,
    title, startsOn, endsOn, days,
    enabled: input.enabled === true,
    exclusive: input.exclusive === true,
    prizes: readPrizes(input.prizes),
    picture: readPicture(input.picture),
  };
}

function respond(error: unknown) {
  if (error instanceof EventError) return json({ error: error.message }, error.status);
  console.error('Puzzle events failed:', error);
  return json({ error: 'That did not work. Try again' }, 500);
}

async function guard() {
  try {
    await requireAdminUserId();
  } catch {
    throw new EventError('Unauthorized', 401);
  }
  await connectMongo();
}

export async function GET() {
  try {
    await guard();
    return json(await payload());
  } catch (error) {
    return respond(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    await guard();
    const body = await req.json().catch(() => null);
    const event = readEvent(body?.event);
    const events = await loadPuzzleEvents(true);
    const known = events.some((other) => other.id === event.id);
    if (body.event.id && !known) throw new EventError('This event was deleted', 404);

    const { ready } = await resolvePrizes(event.prizes);
    if (!ready) throw new EventError('One of the prizes is not in the catalog anymore');

    const yesterday = shiftYMD(new Date().toISOString().slice(0, 10), -1);
    const clash = event.enabled && eventStatus(event, yesterday) !== 'ended' && events.find((other) =>
      other.id !== event.id && other.enabled && eventsOverlap(event, other));
    if (clash) {
      throw new EventError(
        clash.endsOn
          ? `“${clash.title}” runs until ${clash.endsOn}. Only one puzzle can run at a time`
          : `“${clash.title}” has no end date. Give it one first, then this puzzle can start after it`,
        409,
      );
    }
    const { id, ...fields } = event;
    await PuzzleEventModel.updateOne({ id }, { $set: fields }, { upsert: true });
    invalidatePuzzleEvents();
    await syncPuzzleLocks();
    return json({ ...(await payload()), savedId: id });
  } catch (error) {
    return respond(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await guard();
    const { id } = await req.json().catch(() => ({ id: null }));
    if (typeof id !== 'string' || id === GALA_EVENT.id) throw new EventError('This event cannot be deleted');
    if ((await playerCounts())[id]) throw new EventError('Players have already played this event. Turn it off instead', 409);
    await PuzzleEventModel.deleteOne({ id });
    invalidatePuzzleEvents();
    await syncPuzzleLocks();
    return json(await payload());
  } catch (error) {
    return respond(error);
  }
}
