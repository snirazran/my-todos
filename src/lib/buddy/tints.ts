import type { BuddyTaskState } from '@/hooks/useBuddyState';

export const POND_TINTS = ['lilac', 'peach', 'sky', 'rose', 'honey', 'aqua'] as const;
export type PondTint = (typeof POND_TINTS)[number];

function favourite(bondId: string) {
  let hash = 2166136261;
  for (let i = 0; i < bondId.length; i++) {
    hash = Math.imul(hash ^ bondId.charCodeAt(i), 16777619);
  }
  return ((hash ^ (hash >>> 15)) >>> 0) % POND_TINTS.length;
}

export function assignPondTints(
  byTaskId: Record<string, Pick<BuddyTaskState, 'bondId'>>,
): Record<string, PondTint> {
  const tints: Record<string, PondTint> = {};
  let free = new Set<PondTint>(POND_TINTS);
  for (const [taskId, { bondId }] of Object.entries(byTaskId)) {
    if (free.size === 0) free = new Set(POND_TINTS);
    let index = favourite(bondId);
    while (!free.has(POND_TINTS[index])) index = (index + 1) % POND_TINTS.length;
    tints[taskId] = POND_TINTS[index];
    free.delete(POND_TINTS[index]);
  }
  return tints;
}
