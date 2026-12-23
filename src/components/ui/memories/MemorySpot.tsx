'use client';

import { hapticTick } from '@/lib/haptics';
import { isKeepsakeId, type Keepsake } from '@/lib/friends/social';
import { cn } from '@/lib/utils';
import { MemoryArt } from './MemoryArt';
import styles from './Memories.module.css';

const RING = 2 * Math.PI * 46;

export function MemorySpot({ pinnedId, next, size, onOpen }: {
  pinnedId?: string | null;
  next?: Keepsake;
  size: number;
  onOpen?: () => void;
}) {
  const worn = isKeepsakeId(pinnedId) ? pinnedId : null;
  if (!worn && !next) return null;
  return (
    <button type="button" aria-haspopup="dialog" aria-label={worn ? 'Open your memories' : `Open your memories. Next: ${next!.name}`}
      onClick={() => { hapticTick(); onOpen?.(); }}
      style={{ width: size, right: -size * 0.08, bottom: -size * 0.12 }}
      className="pointer-events-auto absolute z-10 flex touch-manipulation flex-col items-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-safe:transition-transform motion-safe:active:scale-95">
      {worn ? (
        <span key={worn} className={cn(styles.spot, 'block')} style={{ width: size, height: size }}><MemoryArt id={worn} className="size-full" /></span>
      ) : (
        <span className="relative block rounded-full bg-white/90 shadow-[0_2px_6px_-1px_rgba(12,40,10,0.35)]" style={{ width: size, height: size }}>
          <MemoryArt id={next!.id} faded className="absolute inset-[13%] !size-[74%]" />
          <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" fill="none" strokeWidth="7" strokeLinecap="round">
            <circle cx="50" cy="50" r="46" stroke="#dcead3" />
            {next!.progress > 0 && <circle cx="50" cy="50" r="46" stroke="#5aa63f" strokeDasharray={`${(next!.progress / next!.required) * RING} ${RING}`} />}
          </svg>
        </span>
      )}
      <span aria-hidden className="relative -mt-1.5 whitespace-nowrap rounded-full bg-white/95 px-2 py-1 text-[12px] font-black leading-none text-[#1d3a17] shadow-[0_2px_6px_-1px_rgba(12,40,10,0.35)]">Memories</span>
    </button>
  );
}
