import type { MilestoneMetric, MilestoneTrack } from '@/lib/quests/milestones';

export type ShownBadge = { trackId: string; name: string; metric: MilestoneMetric; level: number };

export function shownBadge(
  tracks: Pick<MilestoneTrack, 'id' | 'name' | 'metric'>[],
  claims: Record<string, number>,
  pinnedId?: string | null,
): ShownBadge | null {
  if (pinnedId === null) return null;
  const earned = tracks
    .map(({ id, name, metric }) => ({ trackId: id, name, metric, level: claims[id] ?? 0 }))
    .filter((badge) => badge.level > 0)
    .sort((a, b) => b.level - a.level);
  return earned.find((badge) => badge.trackId === pinnedId)
    ?? earned.find((badge) => badge.metric === 'focus_minutes')
    ?? earned[0]
    ?? null;
}
