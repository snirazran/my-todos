import { useEffect, useLayoutEffect, useState } from 'react';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { ROOM_CONCEPT_FOR_EVERYONE } from '@/lib/room/concept';
import { BACKGROUNDS_RETIRED } from '@/lib/backgrounds/constants';

const CACHE_KEY = 'frogress.roomConcept';

const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

function readCache() {
  try {
    return window.localStorage.getItem(CACHE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeCache(on: boolean) {
  try {
    if (on) window.localStorage.setItem(CACHE_KEY, '1');
    else window.localStorage.removeItem(CACHE_KEY);
  } catch {}
}

export function useRoomConcept() {
  const { isAdmin, isLoading } = useIsAdmin();
  const [cached, setCached] = useState(false);

  useIsomorphicLayoutEffect(() => {
    if (!ROOM_CONCEPT_FOR_EVERYONE) setCached(readCache());
  }, []);

  useEffect(() => {
    if (ROOM_CONCEPT_FOR_EVERYONE || isLoading) return;
    writeCache(isAdmin);
    setCached(isAdmin);
  }, [isAdmin, isLoading]);

  if (ROOM_CONCEPT_FOR_EVERYONE) return true;
  return isLoading ? cached : isAdmin;
}

export function useBackgroundsHidden() {
  const roomConcept = useRoomConcept();
  return BACKGROUNDS_RETIRED || roomConcept;
}
