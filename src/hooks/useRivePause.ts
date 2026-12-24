import { useEffect } from 'react';
import { useRiveInteractionPause } from '@/lib/riveInteractionPause';

const LINGER_MS = 320;

export function useRivePause(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const { acquire, release } = useRiveInteractionPause.getState();
    acquire();
    return () => {
      window.setTimeout(release, LINGER_MS);
    };
  }, [active]);
}
