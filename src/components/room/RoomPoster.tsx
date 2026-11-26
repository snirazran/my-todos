import type { CSSProperties } from 'react';
import { DEFAULT_ROOM_LOOK, roomPosterUrl } from '@/lib/room/catalog';
import {
  ROOM_FROG_CENTER_X,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  type RoomMetrics,
} from '@/lib/room/geometry';
import { cn } from '@/lib/utils';

export function RoomPoster({
  metrics,
  night = false,
  safeTop = false,
  className,
  style,
}: {
  metrics: RoomMetrics;
  night?: boolean;
  safeTop?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const poster = roomPosterUrl(DEFAULT_ROOM_LOOK, night);
  const { scale } = metrics;

  return (
    <div
      aria-hidden
      className={cn('overflow-hidden bg-[#fdecd4]', className)}
      style={style}
    >
      {poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={poster}
          alt=""
          draggable={false}
          className="absolute max-w-none"
          style={{
            top: safeTop
              ? `calc(env(safe-area-inset-top) + ${metrics.top}px)`
              : metrics.top,
            left: `calc(50% - ${ROOM_FROG_CENTER_X * scale}px)`,
            width: ROOM_WIDTH * scale,
            height: ROOM_HEIGHT * scale,
          }}
        />
      )}
    </div>
  );
}
