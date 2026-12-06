import { useEffect, useLayoutEffect, useState } from 'react';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { ROOM_CONCEPT_COOKIE, ROOM_CONCEPT_FOR_EVERYONE } from '@/lib/room/concept';
import { BACKGROUNDS_RETIRED } from '@/lib/backgrounds/constants';

const CACHE_KEY = 'frogress.roomConcept';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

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
  document.cookie = on
    ? `${ROOM_CONCEPT_COOKIE}=1; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`
    : `${ROOM_CONCEPT_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

export function useRoomConcept(serverHint = false) {
  const { isAdmin, isLoading } = useIsAdmin();
  const [cached, setCached] = useState(serverHint);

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
