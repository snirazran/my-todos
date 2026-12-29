import type { StoryChoiceId, StoryPick } from './story';
import { getZonedYMD } from '@/lib/utils';

export const ADVENTURE_ENERGY_MAX = 3;
export const ADVENTURE_TRIP_MS = 4 * 60 * 60 * 1000;
export const ADVENTURE_TASK_BOOST_MS = 30 * 60 * 1000;
export const ADVENTURE_REWARD_FLIES = 3;
export const ADVENTURE_SENDOFF_FLIES = 3;
export const TICKETS_PER_GIFT = 5;
export const TICKET_GIFT_ID = 'gift_box_1';

export type AdventureJourney = 'train';

export type AdventureRecord = {
  day: string;
  startedAt: string | Date;
  boostTaskIds?: string[];
  lastBoostDay?: string;
  reward: number;
  journey: AdventureJourney;
  startSeen?: boolean;
  returnSeen?: boolean;
  fuelTaskIds?: string[];
  talk?: { episode: string; choice: StoryChoiceId; at: string | Date };
  payOnReturn?: boolean;
  sendoff?: number;
  sendoffPaid?: boolean;
  skipped?: boolean;
  test?: boolean;
  payout?: { flies: number; giftId: string | null };
  backPushed?: boolean;
};

export type AdventureBook = {
  tickets?: Partial<Record<AdventureJourney, number>>;
  card?: number;
  story?: { next?: number; last?: StoryPick | null };
};

export type AdventureTalk = { episode: string };

export type AdventurePayout = { flies: number; balance: number; giftId: string | null };

export type AdventureCharge = { day: string; taskIds: string[] };

export type AdventurePhase = 'charging' | 'away' | 'returning' | 'rested';

export type AdventureStatus = {
  enabled: true;
  phase: AdventurePhase;
  energy: number;
  max: number;
  counted: string[];
  day: string;
  tripDay: string | null;
  tripToday?: boolean;
  journey: AdventureJourney;
  startedAt: number | null;
  endsAt: number | null;
  boosts: number;
  reward: number;
  sendoff: number;
  startSeen: boolean;
  returnSeen: boolean;
  talk: AdventureTalk | null;
  episode?: string;
  card: number;
  payout?: AdventurePayout;
};

export type AdventureResponse = AdventureStatus | { enabled: false };

type FlyDailyLike = { date?: string; taskIds?: string[] } | null | undefined;

type ChargeLike = Partial<AdventureCharge> | null | undefined;

export function countedTaskIds(
  charge: ChargeLike,
  flyDaily: FlyDailyLike,
  today: string,
): string[] {
  const ids = new Set<string>();
  if (charge?.day === today && Array.isArray(charge.taskIds)) {
    charge.taskIds.forEach((id) => ids.add(id));
  }
  if (flyDaily?.date === today && Array.isArray(flyDaily.taskIds)) {
    flyDaily.taskIds.forEach((id) => ids.add(id));
  }
  return Array.from(ids);
}

export function energyFromCounted(counted: string[]) {
  return Math.min(ADVENTURE_ENERGY_MAX, counted.length);
}

// A task save can overlap another save or a focus refresh. Only the server
// can start the trip, but each distinct pending task fills the meter once.
export function withPendingEnergy(status: AdventureStatus, pending: string[] = []) {
  if (status.phase !== 'charging' || !pending.length) return status;
  const counted = Array.from(new Set([...status.counted, ...pending]));
  if (counted.length === status.counted.length) return status;
  return { ...status, counted, energy: energyFromCounted(counted) };
}

// Earned energy persists through unchecking a task. An older task receipt
// must not undo a departure or a boost that another receipt already confirmed.
export function reconcileTaskAdventure(current: AdventureResponse | undefined, next: AdventureResponse) {
  if (!current?.enabled || !next.enabled) return next;
  if (current.day !== next.day) return current.day > next.day ? current : next;
  if (current.startedAt !== next.startedAt) {
    return (current.startedAt ?? 0) > (next.startedAt ?? 0) ? current : next;
  }
  if (current.energy > next.energy || current.boosts > next.boosts) return current;
  if (next.startedAt === null) return next;
  return {
    ...next,
    startSeen: current.startSeen || next.startSeen,
    returnSeen: current.returnSeen || next.returnSeen,
  };
}

export function adventureStartedAt(record: AdventureRecord) {
  const time = new Date(record.startedAt).getTime();
  return Number.isFinite(time) ? time : 0;
}

export function adventureEndsAt(record: AdventureRecord) {
  const start = adventureStartedAt(record);
  const boosts = record.boostTaskIds?.length ?? 0;
  return Math.max(start, start + ADVENTURE_TRIP_MS - boosts * ADVENTURE_TASK_BOOST_MS);
}

export function sendoffOwed(record: AdventureRecord | null | undefined) {
  return !record || record.sendoffPaid ? 0 : Math.max(0, record.sendoff ?? 0);
}

export function returnPayoutFlies(record: AdventureRecord) {
  return (record.payOnReturn ? record.reward : 0) + sendoffOwed(record);
}

export function adventureBoostMinutes(record: AdventureRecord) {
  const boosts = record.boostTaskIds?.length ?? 0;
  return Math.round(
    Math.min(ADVENTURE_TRIP_MS, boosts * ADVENTURE_TASK_BOOST_MS) / 60_000,
  );
}

export function adventureTickets(book: AdventureBook | null | undefined) {
  const count = book?.tickets?.train;
  return typeof count === 'number' && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
}

export function adventureCard(book: AdventureBook | null | undefined) {
  const card = book?.card;
  return typeof card === 'number' && Number.isFinite(card)
    ? Math.max(0, Math.floor(card))
    : adventureTickets(book) % TICKETS_PER_GIFT;
}

export function addTicketToCard(card: number, canTrade: boolean) {
  const filled = card + 1;
  const trades = canTrade && filled >= TICKETS_PER_GIFT;
  return { card: trades ? filled - TICKETS_PER_GIFT : filled, gift: trades };
}

export function ticketSlots(card: number) {
  return Math.min(card, TICKETS_PER_GIFT - 1);
}

export function isAdventureActive(record: AdventureRecord | null | undefined, now: number) {
  return !!record && now < adventureEndsAt(record);
}

// A trip uses every local day it was away, even after the return has been
// acknowledged. A late boost can move the calculated end back before midnight.
export function tripCoversDay(
  record: AdventureRecord | null | undefined,
  today: string,
  timezone: string,
) {
  if (!record) return false;
  if (record.day === today || record.lastBoostDay === today) return true;
  return getZonedYMD(new Date(adventureEndsAt(record) - 1), timezone) === today;
}

export function phaseAt(status: AdventureStatus, now: number): AdventurePhase {
  if (status.endsAt === null || status.startedAt === null) {
    return status.phase === 'away' || status.phase === 'returning' ? 'charging' : status.phase;
  }
  if (now < status.endsAt) return 'away';
  if (!status.returnSeen) return 'returning';
  return (status.tripToday ?? status.tripDay === status.day) ? 'rested' : 'charging';
}

export function buildAdventureStatus(args: {
  record: AdventureRecord | null | undefined;
  charge: ChargeLike;
  flyDaily: FlyDailyLike;
  today: string;
  timezone: string;
  now: number;
  talk?: AdventureTalk | null;
  episode?: string;
  card?: number;
  payout?: AdventurePayout;
}): AdventureStatus {
  const { record, charge, flyDaily, today, now } = args;
  const counted = countedTaskIds(charge, flyDaily, today);
  const tookTripToday = tripCoversDay(record, today, args.timezone);
  const energy = tookTripToday ? ADVENTURE_ENERGY_MAX : energyFromCounted(counted);

  let phase: AdventurePhase = 'charging';
  if (record) {
    const endsAt = adventureEndsAt(record);
    if (now < endsAt) phase = 'away';
    else if (!record.returnSeen) phase = 'returning';
    else if (tookTripToday) phase = 'rested';
  }

  return {
    enabled: true,
    phase,
    energy,
    max: ADVENTURE_ENERGY_MAX,
    counted,
    day: today,
    tripDay: record?.day ?? null,
    tripToday: tookTripToday,
    journey: record?.journey ?? 'train',
    startedAt: record ? adventureStartedAt(record) : null,
    endsAt: record ? adventureEndsAt(record) : null,
    boosts: record?.boostTaskIds?.length ?? 0,
    reward: !record || record.payOnReturn ? record?.reward ?? ADVENTURE_REWARD_FLIES : 0,
    sendoff: record?.startSeen ? 0 : sendoffOwed(record),
    startSeen: record ? !!record.startSeen : true,
    returnSeen: record ? !!record.returnSeen : true,
    talk: args.talk ?? null,
    episode: args.episode,
    card: args.card ?? 0,
    ...(args.payout ? { payout: args.payout } : {}),
  };
}

export function formatTripLeft(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}
