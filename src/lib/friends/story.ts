import { ONE_TIME_OCCURRENCE } from '@/lib/buddy/bond';
import { daysBetweenYMD, shiftYMD } from '@/lib/weekStart';
import { STICKERS, type Sticker } from './gifts';
import { sharedOccurrences, type KeepsakeId } from './social';

export const FRIEND_DAY_MILESTONES = [7, 30, 50, 100, 200, 365, 500, 730, 1000] as const;
const GOAL_MILESTONES = [10, 25, 50, 100, 200, 365] as const;
const RECENT_STICKERS = 6;

export type StoryMomentKind = 'friends' | 'days' | 'goal' | 'goals' | 'focus' | 'keepsake';
export type StoryMoment = {
  id: string;
  kind: StoryMomentKind;
  date: string;
  title: string;
  detail?: string;
  keepsakeId?: KeepsakeId;
};

export type StoryHabit = {
  bondId: string;
  text: string;
  schedule: string;
  together: number;
  streak: number;
  mineDone: boolean;
  theirsDone: boolean;
};

export type SwappedSticker = { sticker: Sticker['id']; mine: boolean; at: number };
export type FriendMail = {
  received?: Record<string, { gifts?: number; stickers?: number }>;
  recent?: { to: string; sticker: Sticker['id']; at: number }[];
};

export type FriendStory = {
  days: number;
  since: string;
  milestone: { from: number; target: number; left: number } | null;
  goals: number;
  focus: { minutes: number; sessions: number };
  flies: { received: number; sent: number };
  gifts: { received: number; sent: number };
  stickers: { received: number; sent: number; recent: SwappedSticker[] };
  habits: StoryHabit[];
  moments: StoryMoment[];
  pieces: number;
};

type BondLike = { initialText: string; completedFrom: string[]; completedTo: string[]; updatedAt: Date };
type FocusLike = { date: string; minutes: number };
type KeepsakeLike = { id: KeepsakeId; name: string; date: string };

export function friendMilestone(days: number): FriendStory['milestone'] {
  const target = FRIEND_DAY_MILESTONES.find((mark) => mark > days) ?? (Math.floor(days / 365) + 1) * 365;
  const from = [...FRIEND_DAY_MILESTONES].reverse().find((mark) => mark <= days) ?? 0;
  return { from: Math.max(from, target > 1000 ? target - 365 : 0), target, left: target - days };
}

export function togetherLog(bonds: BondLike[], dayOf: (date: Date) => string) {
  return bonds
    .flatMap((bond) =>
      sharedOccurrences(bond.completedFrom, bond.completedTo).map((date) => ({
        date: date === ONE_TIME_OCCURRENCE ? dayOf(bond.updatedAt) : date,
        text: bond.initialText,
      })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function minutesLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function storyMoments({
  since, days, log, focus, keepsakes,
}: {
  since: string;
  days: number;
  log: { date: string; text: string }[];
  focus: FocusLike[];
  keepsakes: KeepsakeLike[];
}): StoryMoment[] {
  const moments: StoryMoment[] = [{ id: 'friends', kind: 'friends', date: since, title: 'You became friends' }];
  for (const mark of FRIEND_DAY_MILESTONES) {
    if (mark > days) break;
    moments.push({ id: `days-${mark}`, kind: 'days', date: shiftYMD(since, mark), title: `${mark} days as friends` });
  }
  if (log.length) {
    moments.push({ id: 'goal-1', kind: 'goal', date: log[0].date, title: 'First goal done together', detail: log[0].text });
  }
  for (const mark of GOAL_MILESTONES) {
    const entry = log[mark - 1];
    if (!entry) break;
    moments.push({ id: `goal-${mark}`, kind: 'goals', date: entry.date, title: `${mark} goals done together`, detail: entry.text });
  }
  const sessions = [...focus].sort((a, b) => a.date.localeCompare(b.date));
  const first = sessions[0];
  const last = sessions[sessions.length - 1];
  if (first) {
    moments.push({ id: 'focus-first', kind: 'focus', date: first.date, title: 'First focus together', detail: minutesLabel(first.minutes) });
  }
  if (last && last !== first) {
    moments.push({ id: 'focus-last', kind: 'focus', date: last.date, title: 'Focused together', detail: minutesLabel(last.minutes) });
  }
  for (const item of keepsakes) {
    moments.push({ id: `keepsake-${item.id}`, kind: 'keepsake', date: item.date, title: item.name, detail: 'A memory you share', keepsakeId: item.id });
  }
  return moments
    .map((moment, index) => ({ moment, index }))
    .sort((a, b) => b.moment.date.localeCompare(a.moment.date) || b.index - a.index)
    .map(({ moment }) => moment);
}

export function friendDays(since: string, today: string) {
  return Math.max(0, daysBetweenYMD(since, today));
}

export function swappedMail(mail: FriendMail | undefined, me: string, friend: string) {
  const mine = mail?.received?.[me];
  const theirs = mail?.received?.[friend];
  const known = new Set<string>(STICKERS.map((sticker) => sticker.id));
  return {
    gifts: { received: mine?.gifts ?? 0, sent: theirs?.gifts ?? 0 },
    stickers: {
      received: mine?.stickers ?? 0,
      sent: theirs?.stickers ?? 0,
      recent: (mail?.recent ?? [])
        .filter((entry) => known.has(entry.sticker))
        .sort((a, b) => b.at - a.at)
        .slice(0, RECENT_STICKERS)
        .map((entry) => ({ sticker: entry.sticker, mine: entry.to === friend, at: entry.at })),
    },
  };
}
