'use client';

import { useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { AchievementBadge } from '@/components/quests/AchievementBadge';
import { PondPlank } from '@/components/ui/friends/PondPlank';
import { playPop } from '@/lib/catchSounds';
import type { ShownBadge } from '@/lib/friends/badge';
import { flySticker, holdSticker, useStickerFlight } from '@/lib/friends/stickerFlight';
import { frogReact } from '@/lib/frogEmotes';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import styles from './Badges.module.css';

const SHIELD = 'M50 6Q57 6 85 18Q90 20 89 27L85 54Q82 76 54 89Q50 91 46 89Q18 76 15 54L11 27Q10 20 15 18Q43 6 50 6Z';

export const badgeFlightId = (trackId: string) => 'badge:' + trackId;

export function BadgeSpot({ badge, size, onOpen }: { badge?: ShownBadge | null; size: number; onOpen?: () => void }) {
  const art = useRef<HTMLSpanElement>(null);
  const from = useStickerFlight((state) => (badge && state.id === badgeFlightId(badge.trackId) ? state.from : undefined));

  useEffect(() => {
    if (!from || !art.current) return;
    return flySticker(art.current, from, {
      tilt: 0,
      onImpact: () => {
        playPop(4);
        hapticImpact();
        frogReact('celebrate');
      },
      onDone: () => holdSticker(),
    });
  }, [from]);

  return (
    <button type="button" aria-haspopup="dialog" disabled={!onOpen}
      aria-label={badge ? `${badge.name} level ${badge.level}. Choose the badge friends see` : 'Choose the badge friends see'}
      onClick={() => { hapticTick(); onOpen?.(); }}
      style={{ width: size, marginBottom: badge ? 0 : size * -0.24 }}
      className="pointer-events-auto absolute bottom-[-6%] left-[13%] z-10 flex touch-manipulation flex-col items-center rounded-2xl before:absolute before:-inset-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-safe:transition-transform motion-safe:active:scale-95">
      {badge ? (
        <span ref={art} className="relative block w-full">
          <AchievementBadge metric={badge.metric} level={badge.level} className="aspect-square w-full" />
        </span>
      ) : <>
        <span className={cn(styles.empty, 'relative grid place-items-center')} style={{ width: size * 0.84, height: size * 0.84 }}>
          <svg aria-hidden viewBox="4 0 92 97" className="absolute inset-0 size-full"><path d={SHIELD} /></svg>
          <Plus aria-hidden className="relative size-[42%] -translate-y-[6%]" strokeWidth={4} />
        </span>
        <PondPlank small className="relative -mt-1.5 min-h-[22px] w-max -rotate-2 text-[12px]">Badges</PondPlank>
      </>}
    </button>
  );
}
