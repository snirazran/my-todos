'use client';

import type { CSSProperties } from 'react';
import { NutBoat } from '@/components/home/ActivityScenes';
import { useAuth } from '@/components/auth/AuthContext';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';

export function ThornHopIcon({ size = 40 }: { size?: number }) {
  const { user } = useAuth();
  const { indices } = useWardrobeIndices(!!user);
  return (
    <span className="relative shrink-0" style={{ width: size, height: size, '--u': size * .011 + 'px' } as CSSProperties}>
      <span className="absolute left-1/2 top-[66%]"><NutBoat indices={indices} /></span>
    </span>
  );
}
