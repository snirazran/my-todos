'use client';

import useSWR from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { milestoneStepAt, type MilestoneRowView } from '@/lib/quests/milestones';

export type FocusTrackRow = Pick<MilestoneRowView,
  'trackId' | 'metric' | 'claimedLevel' | 'progress' | 'targets' | 'repeatEvery' | 'readyLevels'
>;

export const focusTrackKey = () =>
  `/api/quests?view=home&timezone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')}`;

function targetAt(row: FocusTrackRow, index: number) {
  return milestoneStepAt({ steps: row.targets.map((target) => ({ target, rewards: [] })), repeatEvery: row.repeatEvery }, index)?.target ?? null;
}

function reachedLevel(row: FocusTrackRow, minutes: number) {
  let level = 0;
  for (let next = targetAt(row, level); next !== null && minutes >= next; next = targetAt(row, level)) level += 1;
  return level;
}

export function nextFocusBadge(row: FocusTrackRow) {
  const level = reachedLevel(row, row.progress);
  const target = targetAt(row, level);
  return target === null ? null : { level: level + 1, minutes: target - row.progress, target };
}

export function badgeEarnedIn(row: FocusTrackRow, sessionMinutes: number) {
  const level = reachedLevel(row, row.progress);
  const target = level ? targetAt(row, level - 1) : null;
  return target !== null && target > row.progress - sessionMinutes ? { level, target } : null;
}

export function pickFocusTrack(rows?: FocusTrackRow[] | null) {
  return rows?.find((row) => row.metric === 'focus_minutes' && Array.isArray(row.targets)) ?? null;
}

export function useFocusTrack(active: boolean) {
  const { data, mutate } = useSWR<{ achievements?: FocusTrackRow[] | null }>(active ? focusTrackKey() : null, bootstrapFetcher, { revalidateOnFocus: false });
  return { track: pickFocusTrack(data?.achievements), refresh: mutate };
}
