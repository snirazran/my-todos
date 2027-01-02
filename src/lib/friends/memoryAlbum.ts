import { create } from 'zustand';
import { mutate } from 'swr';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { patchProfileStory } from '@/lib/profile/cache';
import type { KeepsakeId, KeepsakeKind, PondData } from './social';

export type MemoryAction = KeepsakeKind | 'together';

export const useMemoryAlbum = create<{ open: boolean; action: MemoryAction | null }>(() => ({ open: false, action: null }));

export async function wearMemory(id: KeepsakeId | null) {
  const response = await fetch('/api/friends/pond', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ keepsakeId: id }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not save this. Try again.');
  await mutate<PondData>(
    (key) => typeof key === 'string' && key.startsWith('/api/friends/pond'),
    (current) => (current ? { ...current, pinnedKeepsakeId: id } : current),
    { revalidate: false },
  );
  await patchProfileStory({ memoryId: id });
  mutateFriendsCaches();
}

export async function markMemoriesSeen(seen: string[]) {
  try {
    await fetch('/api/friends/pond', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seen }),
      keepalive: true,
    });
  } catch {}
}
