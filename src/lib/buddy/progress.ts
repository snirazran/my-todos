import type { BuddyTaskState } from '@/hooks/useBuddyState';

export type BuddyProgress = 'pending' | 'open' | 'mine' | 'friend' | 'both';

export function buddyProgress(
  state: BuddyTaskState,
  date: string | undefined,
  isDone: boolean,
): BuddyProgress {
  if (state.status === 'pending') return 'pending';
  const friendDone = state.oneTime
    ? state.partnerCompletedDates.length > 0
    : !!date && state.partnerCompletedDates.includes(date);
  if (friendDone) return isDone ? 'both' : 'friend';
  return isDone ? 'mine' : 'open';
}
