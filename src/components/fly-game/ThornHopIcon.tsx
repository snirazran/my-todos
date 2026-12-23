'use client';

import type { CSSProperties } from 'react';
import { NutBoat } from '@/components/home/ActivityScenes';
import { useAuth } from '@/components/auth/AuthContext';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';

export function ThornHopIcon() {
  const { user } = useAuth();
  const { indices } = useWardrobeIndices(!!user);
  return (
    <span className="relative size-10 shrink-0" style={{ '--u': '.44px' } as CSSProperties}>
      <span className="absolute left-1/2 top-[66%]"><NutBoat indices={indices} /></span>
    </span>
  );
}
