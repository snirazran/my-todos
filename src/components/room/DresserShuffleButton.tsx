'use client';

import { Icon } from '@/components/ui/Icon';
import { SHUFFLE_ICON_ON_DARK } from '@/components/ui/SkinRotation';
import { ROOM_DRESSER_BOX, ROOM_FROG_CENTER_X, type RoomMetrics } from '@/lib/room/geometry';
import { hapticTick } from '@/lib/haptics';
import {
  openStyleShuffle,
  useShuffleInterval,
  type ShuffleEntry,
} from '@/lib/skins/styleShuffleClient';
import { cn } from '@/lib/utils';

export function DresserShuffleButton({
  metrics,
  entry,
  safeTop = false,
  hint,
  className,
}: {
  metrics: RoomMetrics;
  entry: ShuffleEntry;
  safeTop?: boolean;
  hint?: string;
  className?: string;
}) {
  const { eligible, loaded } = useShuffleInterval();
  if (!loaded || !eligible) return null;

  const { scale } = metrics;
  const top = metrics.top + ROOM_DRESSER_BOX.top * scale;
  return (
    <button
      type="button"
      data-hint={hint}
      data-fly-fade
      aria-haspopup="dialog"
      aria-label="Style Shuffle"
      onClick={() => {
        hapticTick();
        openStyleShuffle(entry);
      }}
      className={cn(
        'group pointer-events-auto absolute flex items-end justify-center focus-visible:outline-none',
        className,
      )}
      style={{
        top: safeTop ? `calc(env(safe-area-inset-top) + ${top}px)` : top,
        left: `calc(50% + ${(ROOM_DRESSER_BOX.left - ROOM_FROG_CENTER_X) * scale}px)`,
        width: ROOM_DRESSER_BOX.width * scale,
        height: ROOM_DRESSER_BOX.height * scale,
      }}
    >
      <span className="flex h-9 -translate-y-1 items-center gap-1 rounded-full border border-border/60 bg-background/95 pl-1.5 pr-3 text-[13px] font-black text-foreground shadow-[0_2px_0_0_rgba(15,23,42,0.12),0_6px_14px_-6px_rgba(15,23,42,0.45)] transition-transform group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-primary">
        <Icon name="shuffle" className={cn('h-7 w-7', SHUFFLE_ICON_ON_DARK)} />
        Shuffle
      </span>
    </button>
  );
}
