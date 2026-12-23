'use client';

import { Plus } from 'lucide-react';
import { PondPlank } from '@/components/ui/friends/PondPlank';
import { hapticTick } from '@/lib/haptics';
import { isKeepsakeId } from '@/lib/friends/social';
import { cn } from '@/lib/utils';
import { MemoryArt } from './MemoryArt';
import styles from './Memories.module.css';

export function MemorySpot({ pinnedId, size, onOpen }: {
  pinnedId?: string | null;
  size: number;
  onOpen?: () => void;
}) {
  const worn = isKeepsakeId(pinnedId) ? pinnedId : null;
  return (
    <button type="button" aria-haspopup="dialog" aria-label="Open your memories"
      onClick={() => { hapticTick(); onOpen?.(); }}
      style={{ width: size, right: -size * 0.08, bottom: size * (worn ? 0.1 : -0.12) }}
      className="pointer-events-auto absolute z-10 flex touch-manipulation flex-col items-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-safe:transition-transform motion-safe:active:scale-95">
      {worn ? (
        <span key={worn} className={cn(styles.spot, 'block')} style={{ width: size, height: size }}><MemoryArt id={worn} className="size-full" /></span>
      ) : <>
        <span className={cn(styles.empty, 'grid place-items-center')} style={{ width: size * 0.72, height: size * 0.72 }}>
          <Plus aria-hidden className="size-[46%]" strokeWidth={4} />
        </span>
        <PondPlank small className="relative -mt-1 min-h-[22px] w-max rotate-2 text-[12px]">Memories</PondPlank>
      </>}
    </button>
  );
}
