import type { FriendSummary } from '@/lib/friends/indices';

export const SIGN_SRC = '/pond/pond-sign.webp';

export type Pad = {
  x: number; y: number; w: number; cy: number; far?: boolean;
  leaf: { x: number; y: number; w: number };
  spread: { x: number; y: number };
  delay: number;
};
export const MY_PAD: Pad = { x: 49.79, y: 71.2, w: 0.52, cy: 64, leaf: { x: 49.79, y: 64.46, w: 59.57 }, spread: { x: 50, y: 89.3 }, delay: -2.6 };
export const FRIEND_PADS: Pad[] = [
  { x: 22.86, y: 54.4, w: 0.29, cy: 51.6, leaf: { x: 22.86, y: 50.67, w: 34.79 }, spread: { x: 15, y: 82 }, delay: -1.4 },
  { x: 78.21, y: 54.4, w: 0.29, cy: 51.6, leaf: { x: 78.21, y: 50.67, w: 34.53 }, spread: { x: 85, y: 82 }, delay: -0.6 },
  { x: 24.91, y: 43.4, w: 0.225, cy: 40.6, far: true, leaf: { x: 24.91, y: 40.98, w: 19.91 }, spread: { x: 29, y: 63 }, delay: 0 },
  { x: 76.07, y: 43.4, w: 0.225, cy: 40.6, far: true, leaf: { x: 76.07, y: 40.98, w: 19.66 }, spread: { x: 71, y: 63 }, delay: -2.1 },
];
export const FRONT_PADS = FRIEND_PADS.slice(0, 2);
export const POND_PADS = [...FRIEND_PADS, MY_PAD];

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
