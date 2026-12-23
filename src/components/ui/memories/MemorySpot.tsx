'use client';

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
      style={{ width: size, right: -size * 0.08, bottom: -size * 0.12 }}
      className="pointer-events-auto absolute z-10 flex touch-manipulation flex-col items-center rounded-2xl before:absolute before:inset-x-[-12px] before:bottom-[-10px] before:h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-safe:transition-transform motion-safe:active:scale-95">
      {worn && <span key={worn} className={cn(styles.spot, 'block')} style={{ width: size, height: size }}><MemoryArt id={worn} className="size-full" /></span>}
      <PondPlank small className={cn('relative min-h-[22px] w-max rotate-2 text-[12px]', worn && '-mt-2')}>Memories</PondPlank>
    </button>
  );
}
