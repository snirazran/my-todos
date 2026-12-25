import type { FriendSummary } from '@/lib/friends/indices';

export const SIGN_SRC = '/pond/pond-sign.webp';

export type Pad = { x: number; y: number; w: number; cy: number; far?: boolean; leaf: { x: number; y: number; w: number; h: number }; lotus?: { x: number; y: number } };
export const MY_PAD: Pad = { x: 49.6, y: 71.2, w: 0.52, cy: 64, leaf: { x: 19.83, y: 58.26, w: 59.66, h: 12.25 }, lotus: { x: -21, y: 22 } };
export const FRIEND_PADS: Pad[] = [
  { x: 22.8, y: 54.4, w: 0.29, cy: 51.6, leaf: { x: 5.38, y: 47.10, w: 34.96, h: 7.08 } },
  { x: 78, y: 54.4, w: 0.29, cy: 51.6, leaf: { x: 60.77, y: 47.10, w: 34.96, h: 7.08 } },
  { x: 25, y: 43.4, w: 0.225, cy: 40.6, far: true, leaf: { x: 14.79, y: 39.01, w: 20.17, h: 3.97 } },
  { x: 76, y: 43.4, w: 0.225, cy: 40.6, far: true, leaf: { x: 66.15, y: 39.01, w: 20.09, h: 3.97 } },
];
export const FRONT_PADS = FRIEND_PADS.slice(0, 2);

const SEEN_KEY = 'pond-seat-seen';
const ACTIVE_SEATS = 2;

function activeRank(friend: FriendSummary) {
  if (friend.focusing) return 2;
  return (friend.tasksToday ?? 0) > 0 ? 1 : 0;
}

export function readSeen(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeSeen(seen: Record<string, number>, keep: Set<string>) {
  const next: Record<string, number> = {};
  for (const [id, at] of Object.entries(seen)) if (keep.has(id)) next[id] = at;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {}
}

export function pickSeats(friends: FriendSummary[], seen: Record<string, number>, slots: number) {
  if (friends.length <= slots) {
    return [...friends].sort((a, b) => activeRank(b) - activeRank(a) || (b.tasksToday ?? 0) - (a.tasksToday ?? 0));
  }
  const active = friends
    .filter((friend) => activeRank(friend) > 0)
    .sort((a, b) => activeRank(b) - activeRank(a) || (seen[a.userId] ?? 0) - (seen[b.userId] ?? 0) || (b.tasksToday ?? 0) - (a.tasksToday ?? 0))
    .slice(0, ACTIVE_SEATS);
  const taken = new Set(active.map((friend) => friend.userId));
  const rest = friends
    .filter((friend) => !taken.has(friend.userId))
    .sort((a, b) => (seen[a.userId] ?? 0) - (seen[b.userId] ?? 0) || (a.name || a.frogName).localeCompare(b.name || b.frogName))
    .slice(0, slots - active.length);
  return [...active, ...rest];
}
