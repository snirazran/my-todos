export const ADVENTURE_ENERGY_MAX = 3;
export const ADVENTURE_TRIP_MS = 4 * 60 * 60 * 1000;
export const ADVENTURE_TASK_BOOST_MS = 30 * 60 * 1000;
export const ADVENTURE_REWARD_FLIES = 3;

export type AdventureJourney = 'train';

export type AdventureRecord = {
  day: string;
  startedAt: string | Date;
  boostTaskIds?: string[];
  reward: number;
  journey: AdventureJourney;
  startSeen?: boolean;
  returnSeen?: boolean;
};

export type AdventurePhase = 'charging' | 'away' | 'returning' | 'rested';

export type AdventureStatus = {
  enabled: true;
  phase: AdventurePhase;
  energy: number;
  max: number;
  day: string;
  tripDay: string | null;
  journey: AdventureJourney;
  startedAt: number | null;
  endsAt: number | null;
  boosts: number;
  reward: number;
  startSeen: boolean;
  returnSeen: boolean;
};

export type AdventureResponse = AdventureStatus | { enabled: false };

type FlyDailyLike = { date?: string; taskIds?: string[] } | null | undefined;

export function energyFromFlyDaily(flyDaily: FlyDailyLike, today: string) {
  if (!flyDaily || flyDaily.date !== today) return 0;
  const ids = Array.isArray(flyDaily.taskIds) ? flyDaily.taskIds : [];
  return Math.min(ADVENTURE_ENERGY_MAX, new Set(ids).size);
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

export function isAdventureActive(record: AdventureRecord | null | undefined, now: number) {
  return !!record && now < adventureEndsAt(record);
}

export function phaseAt(status: AdventureStatus, now: number): AdventurePhase {
  if (status.endsAt === null || status.startedAt === null) {
    return status.phase === 'away' || status.phase === 'returning' ? 'charging' : status.phase;
  }
  if (now < status.endsAt) return 'away';
  if (!status.returnSeen) return 'returning';
  return status.tripDay === status.day ? 'rested' : 'charging';
}

export function buildAdventureStatus(args: {
  record: AdventureRecord | null | undefined;
  flyDaily: FlyDailyLike;
  today: string;
  now: number;
}): AdventureStatus {
  const { record, flyDaily, today, now } = args;
  const counted = energyFromFlyDaily(flyDaily, today);
  const tookTripToday = !!record && record.day === today;
  const energy = tookTripToday ? ADVENTURE_ENERGY_MAX : counted;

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
    day: today,
    tripDay: record?.day ?? null,
    journey: record?.journey ?? 'train',
    startedAt: record ? adventureStartedAt(record) : null,
    endsAt: record ? adventureEndsAt(record) : null,
    boosts: record?.boostTaskIds?.length ?? 0,
    reward: record?.reward ?? ADVENTURE_REWARD_FLIES,
    startSeen: record ? !!record.startSeen : true,
    returnSeen: record ? !!record.returnSeen : true,
  };
}

export function formatTripLeft(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}
