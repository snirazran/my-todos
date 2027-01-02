import { useEffect, useRef, useState } from 'react';
import { ensureFrogArt, frogArtReady, type FrogIndices } from '@/lib/frogArt';

export function useFrogArt<T extends FrogIndices>(indices: T | undefined, enabled: boolean) {
  const [, refresh] = useState(0);
  const shown = useRef<T | undefined>(undefined);
  const pending = enabled && !!indices && !frogArtReady(indices);
  if (!pending) shown.current = indices;
  const wanted = pending ? JSON.stringify(indices) : null;

  useEffect(() => {
    if (!wanted) return;
    let live = true;
    void ensureFrogArt(JSON.parse(wanted) as FrogIndices).then(() => {
      if (live) refresh((count) => count + 1);
    });
    return () => {
      live = false;
    };
  }, [wanted]);

  return { indices: shown.current, pending };
}
