import { mutate } from 'swr';
import type { ProfileStory } from './profile';

export function patchProfileStory(patch: Partial<Pick<ProfileStory, 'badge' | 'memoryId'>>) {
  return mutate<ProfileStory>(
    (key) => typeof key === 'string' && key.startsWith('/api/profile?'),
    (current) => (current ? { ...current, ...patch } : current),
    { revalidate: false },
  );
}
