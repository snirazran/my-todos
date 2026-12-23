import type { BuddyTaskState } from '@/hooks/useBuddyState';

export const POND_SCENES = [
  'day',
  'sunset',
  'night',
  'rain',
  'blossom',
  'snow',
  'autumn',
  'lavender',
] as const;
export type PondScene = (typeof POND_SCENES)[number];

function favourite(bondId: string) {
  let hash = 2166136261;
  for (let i = 0; i < bondId.length; i++) {
    hash = Math.imul(hash ^ bondId.charCodeAt(i), 16777619);
  }
  return ((hash ^ (hash >>> 15)) >>> 0) % POND_SCENES.length;
}

export function assignPondScenes(
  byTaskId: Record<string, Pick<BuddyTaskState, 'bondId'>>,
): Record<string, PondScene> {
  const scenes: Record<string, PondScene> = {};
  let free = new Set<PondScene>(POND_SCENES);
  for (const [taskId, { bondId }] of Object.entries(byTaskId)) {
    if (free.size === 0) free = new Set(POND_SCENES);
    let index = favourite(bondId);
    while (!free.has(POND_SCENES[index])) index = (index + 1) % POND_SCENES.length;
    scenes[taskId] = POND_SCENES[index];
    free.delete(POND_SCENES[index]);
  }
  return scenes;
}
