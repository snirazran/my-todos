import type { FrogIndices } from './indices';

export const ROOM_DURATIONS = [15, 25, 45] as const;
export const ROOM_CAPACITY = 8;
export const SHARED_FOCUS_MIN_SECONDS = 300;

/** A new gift selection replaces the whole look, including empty slots. */
export function giftPreviewIndices(item?: { slot: string; riveIndex: number } | null): FrogIndices {
  const indices: FrogIndices = { skin: 0, hat: 0, body: 0, hand_item: 0 };
  if (item && (item.slot === 'skin' || item.slot === 'hat' || item.slot === 'body' || item.slot === 'hand_item')) indices[item.slot] = item.riveIndex;
  return indices;
}

export const KEEPSAKES = [
  { id: 'first-duo', name: 'First little win', description: 'Finish a shared goal with a friend.', required: 1, kind: 'goals' },
  { id: 'seven-together', name: 'Better together', description: 'Finish 7 shared goals with the same friend.', required: 7, kind: 'goals' },
  { id: 'thirty-together', name: 'Pond legends', description: 'Finish 30 shared goals with the same friend.', required: 30, kind: 'goals' },
  { id: 'hundred-together', name: 'A hundred hops', description: 'Finish 100 shared goals with the same friend.', required: 100, kind: 'goals' },
  { id: 'in-step', name: 'In step', description: 'Keep a shared goal going 7 times in a row.', required: 7, kind: 'streak' },
  { id: 'quiet-company', name: 'Quiet company', description: 'Focus with a friend for at least 5 minutes.', required: 1, kind: 'focus' },
  { id: 'study-buddies', name: 'Study buddies', description: 'Focus together with friends 5 times.', required: 5, kind: 'focus' },
  { id: 'full-pond', name: 'Full pond', description: 'Have 4 friends in your pond.', required: 4, kind: 'friends' },
  { id: 'one-moon', name: 'One moon', description: 'Be friends for 30 days.', required: 30, kind: 'days' },
  { id: 'around-the-sun', name: 'Around the sun', description: 'Be friends for a whole year.', required: 365, kind: 'days' },
  { id: 'wrapped-with-love', name: 'Wrapped with love', description: 'Send a friend a gift.', required: 1, kind: 'gifts' },
  { id: 'pen-pals', name: 'Pen pals', description: 'Swap 10 stickers with the same friend.', required: 10, kind: 'stickers' },
] as const;

export type KeepsakeKind = (typeof KEEPSAKES)[number]['kind'] | 'party';
export type KeepsakeId = (typeof KEEPSAKES)[number]['id'] | `pond-party-${string}`;
export type Keepsake = {
  id: KeepsakeId;
  name: string;
  kind: KeepsakeKind;
  description: string;
  earnedAt: string | null;
  partnerId?: string;
  partnerName?: string;
  progress: number;
  required: number;
};
export type EarnedKeepsake = Pick<Keepsake, 'id' | 'partnerId' | 'partnerName'> & { earnedAt: string };

const PARTY_ID = /^pond-party-\d{4}-(0[1-9]|1[0-2])$/;

export function partyKeepsake(monthKey: string): Omit<Keepsake, 'earnedAt'> {
  const [year, month] = monthKey.split('-').map(Number);
  const valid = Number.isInteger(year) && month >= 1 && month <= 12;
  const name = valid
    ? new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)))
    : 'Monthly';
  return {
    id: `pond-party-${monthKey}`,
    name: `${name} party`,
    kind: 'party',
    description: `Finish shared goals on 3 different days in ${valid ? name : 'one month'}.`,
    progress: 0,
    required: 3,
  };
}

export function isKeepsakeId(id: unknown): id is KeepsakeId {
  return typeof id === 'string' && (KEEPSAKES.some((item) => item.id === id) || PARTY_ID.test(id));
}

export function keepsakeName(id: string) {
  return KEEPSAKES.find((item) => item.id === id)?.name ?? partyKeepsake(id.slice(11)).name;
}

export type KeepsakeCounts = Record<KeepsakeKind, { count: number; partnerId?: string }>;

export function keepsakeProgress(item: Pick<Keepsake, 'kind' | 'required'>, counts: KeepsakeCounts) {
  return Math.min(item.required, Math.max(0, Math.floor(counts[item.kind].count)));
}

export function nextKeepsake(keepsakes: Keepsake[]): Keepsake | undefined {
  return keepsakes
    .filter((item) => !item.earnedAt)
    .sort((a, b) => b.progress / b.required - a.progress / a.required || a.required - b.required)[0];
}

export type PondHabit = {
  bondId: string;
  taskId: string | null;
  text: string;
  partnerId: string;
  partnerName: string;
  partnerIndices: FrogIndices;
  schedule: string;
  dueToday: boolean;
  mineDone: boolean;
  partnerDone: boolean;
  togetherCount: number;
  streak: number;
  weekProgress: number;
};

export type PondRoomMember = {
  userId: string;
  name: string;
  indices: FrogIndices;
  focusing: boolean;
  isYou: boolean;
};

export type PondRoom = {
  id: string;
  hostId: string;
  hostName: string;
  duration: number;
  endsAt: string;
  joined: boolean;
  members: PondRoomMember[];
};

export type PondData = {
  today: string;
  serverNow: number;
  habits: PondHabit[];
  completedToday?: number;
  rooms: PondRoom[];
  keepsakes: Keepsake[];
  pinnedKeepsakeId: KeepsakeId | null;
  weekReward: { required: number; giftId?: string; giftName: string; giftRiveIndex?: number; progress?: number; enabled: boolean; earned: boolean };
};

/** A bond can contain duplicate completion dates; rewards count shared occurrences once. */
export function sharedOccurrences(from: readonly string[], to: readonly string[]): string[] {
  const other = new Set(to);
  return Array.from(new Set(from)).filter((date) => other.has(date)).sort();
}

export function sharedFocusOverlapSeconds(
  member: { joinedAt: Date | string; leftAt?: Date | string | null },
  other: { joinedAt: Date | string; leftAt?: Date | string | null },
  endsAt: Date | string,
): number {
  const end = new Date(endsAt).getTime();
  const start = Math.max(new Date(member.joinedAt).getTime(), new Date(other.joinedAt).getTime());
  const finish = Math.min(end, member.leftAt ? new Date(member.leftAt).getTime() : end, other.leftAt ? new Date(other.leftAt).getTime() : end);
  return Number.isFinite(start) && Number.isFinite(finish) ? Math.max(0, Math.floor((finish - start) / 1000)) : 0;
}
