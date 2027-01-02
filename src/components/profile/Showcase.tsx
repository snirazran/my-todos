'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { AchievementBadge, badgeGrade } from '@/components/quests/AchievementBadge';
import { badgeFlightId } from '@/components/ui/badges/BadgePicker';
import { MemoryArt } from '@/components/ui/memories/MemoryArt';
import { HOME_CARD_SURFACE } from '@/components/ui/taskSurfaces';
import { playPop } from '@/lib/catchSounds';
import type { ShownBadge } from '@/lib/friends/badge';
import { keepsakeName, type KeepsakeId } from '@/lib/friends/social';
import { flySticker, holdSticker, useStickerFlight } from '@/lib/friends/stickerFlight';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import styles from './Profile.module.css';

const SHIELD = 'M50 6Q57 6 85 18Q90 20 89 27L85 54Q82 76 54 89Q50 91 46 89Q18 76 15 54L11 27Q10 20 15 18Q43 6 50 6Z';

export type ShownMemory = { id: KeepsakeId; partnerName?: string };

function BadgeArt({ badge }: { badge: ShownBadge }) {
  const art = useRef<HTMLSpanElement>(null);
  const from = useStickerFlight((state) => (state.id === badgeFlightId(badge.trackId) ? state.from : undefined));

  useEffect(() => {
    if (!from || !art.current) return;
    return flySticker(art.current, from, {
      tilt: 0,
      onImpact: () => {
        playPop(4);
        hapticImpact();
      },
      onDone: () => holdSticker(),
    });
  }, [from]);

  return (
    <span ref={art} className="block size-full">
      <AchievementBadge metric={badge.metric} level={badge.level} fit className="size-full" />
    </span>
  );
}

function EmptySpot({ round }: { round?: boolean }) {
  return (
    <span className={cn(styles.emptySpot, 'relative grid size-full place-items-center')}>
      <svg aria-hidden viewBox="4 0 92 97" className="absolute inset-[6%] size-[88%]">
        {round ? <circle cx="50" cy="48" r="42" /> : <path d={SHIELD} />}
      </svg>
      <Plus aria-hidden className="relative size-[30%]" strokeWidth={3.5} />
    </span>
  );
}

function Spot({ art, title, detail, label, onOpen }: {
  art: ReactNode; title: string; detail?: ReactNode; label: string; onOpen?: () => void;
}) {
  const body = <>
    <span aria-hidden className="block size-[84px]">{art}</span>
    <span className="mt-1.5 text-balance text-[15px] font-black leading-tight text-foreground">{title}</span>
    {detail && <span className="mt-0.5 max-w-full truncate text-[13px] font-bold text-muted-foreground">{detail}</span>}
  </>;
  const layout = 'flex min-w-0 flex-1 flex-col items-center px-2 pb-3.5 pt-4 text-center';
  return onOpen ? (
    <button type="button" aria-haspopup="dialog" aria-label={label} onClick={() => { hapticTick(); onOpen(); }}
      className={cn(layout, 'touch-manipulation rounded-[18px] focus-visible:outline-primary motion-safe:transition-transform motion-safe:active:scale-95')}>
      {body}
    </button>
  ) : <div className={layout}>{body}</div>;
}

export function Showcase({ badge, memory, onBadge, onMemory }: {
  badge?: ShownBadge | null;
  memory?: ShownMemory | null;
  onBadge?: () => void;
  onMemory?: () => void;
}) {
  const showBadge = !!badge || !!onBadge;
  const showMemory = !!memory || !!onMemory;
  if (!showBadge && !showMemory) return null;
  const grade = badge && `${badgeGrade(badge.level).name} · Level ${badge.level}`;
  const partner = memory?.partnerName;
  return (
    <section aria-label="On show" className={cn(HOME_CARD_SURFACE, 'flex')}>
      {showBadge && (
        <Spot onOpen={onBadge} title={badge?.name ?? 'Pick a badge'} detail={grade ?? 'Friends will see it'}
          label={badge ? `${badge.name}, ${grade}. Choose the badge friends see` : 'Choose the badge friends see'}
          art={badge ? <BadgeArt badge={badge} /> : <EmptySpot />} />
      )}
      {showBadge && showMemory && <span aria-hidden className="my-4 w-px shrink-0 bg-border/60" />}
      {showMemory && (
        <Spot onOpen={onMemory} title={memory ? keepsakeName(memory.id) : 'Pick a memory'}
          detail={memory ? partner ? <>With <bdi>{partner}</bdi></> : 'Made with friends' : 'Friends will see it'}
          label={memory ? `${keepsakeName(memory.id)}${partner ? ' with ' + partner : ''}. Open your memories` : 'Open your memories'}
          art={memory ? <MemoryArt id={memory.id} className="size-full" /> : <EmptySpot round />} />
      )}
    </section>
  );
}
