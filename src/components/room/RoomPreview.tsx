'use client';

import React, { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Moon, Sun } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { RoomScene } from '@/components/room/RoomScene';
import {
  ROOM_FROG_CENTER_X,
  ROOM_HEIGHT,
  ROOM_WIDTH,
  roomFrogBox,
  type RoomMetrics,
} from '@/lib/room/geometry';
import type { RoomLook } from '@/lib/room/catalog';
import type { FurnitureSpot } from '@/lib/room/furniture';
import type { WardrobeSlot } from '@/lib/skins/catalog';
import { hapticSelect } from '@/lib/haptics';
import { cn } from '@/lib/utils';

const FROG_BASE_WIDTH = 240;

export type RoomFocus = FurnitureSpot | 'frog' | 'room';

const SPOT_FOCUS: Record<RoomFocus, { x: number; y: number; span: number }> = {
  frog: { x: ROOM_FROG_CENTER_X, y: 800, span: 580 },
  room: { x: ROOM_FROG_CENTER_X, y: 640, span: 1200 },
  window: { x: 900, y: 430, span: 920 },
  'wall-decor': { x: 1430, y: 380, span: 900 },
  lamp: { x: 1200, y: 340, span: 960 },
  door: { x: 1580, y: 590, span: 960 },
  dresser: { x: 920, y: 690, span: 960 },
  'floor-item': { x: 1410, y: 690, span: 920 },
  bed: { x: 1200, y: 710, span: 1120 },
  doormat: { x: 1540, y: 720, span: 960 },
  wallpaper: { x: 1200, y: 560, span: 1500 },
  floor: { x: 1200, y: 760, span: 1500 },
};

const EDGE_ROOM = 90;

export function roomFocusFor(spot: FurnitureSpot, others: FurnitureSpot[]): RoomFocus {
  const { x, span } = SPOT_FOCUS[spot];
  return others.every((other) => Math.abs(SPOT_FOCUS[other].x - x) < span / 2 - EDGE_ROOM) ? spot : 'room';
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function RoomPreview({
  look,
  spot,
  frogIndices,
  night,
  onNightChange,
  className,
  frogRef,
  fidget = false,
  nightButtonClassName,
  behindFrog,
  onFrogReady,
  frogFirst = false,
}: {
  look: RoomLook;
  spot: RoomFocus;
  frogIndices?: Partial<Record<WardrobeSlot, number>>;
  night: boolean;
  onNightChange?: (night: boolean) => void;
  className?: string;
  frogRef?: Ref<FrogHandle>;
  fidget?: boolean;
  nightButtonClassName?: string;
  behindFrog?: ReactNode;
  onFrogReady?: () => void;
  frogFirst?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [roomReady, setRoomReady] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const width = box.clientWidth;
      const height = box.clientHeight;
      if (width > 0 && height > 0) {
        setSize((prev) =>
          prev && prev.width === width && prev.height === height
            ? prev
            : { width, height },
        );
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const frame = useMemo(() => {
    if (!size) return null;
    const focus = SPOT_FOCUS[spot];
    const scale = Math.max(size.width / focus.span, size.height / ROOM_HEIGHT);
    const halfWidth = size.width / 2 / scale;
    const halfHeight = size.height / 2 / scale;
    const centerX = clamp(focus.x, halfWidth, ROOM_WIDTH - halfWidth);
    const centerY = clamp(focus.y, halfHeight, ROOM_HEIGHT - halfHeight);
    const top = size.height / 2 - centerY * scale;
    const frog = roomFrogBox(scale, top);
    const metrics: RoomMetrics = {
      wide: false,
      sides: false,
      scale,
      top,
      sheetTop: size.height,
      ...frog,
      frogScale: frog.frogWidth / FROG_BASE_WIDTH,
      bubbleTop: 0,
    };
    return {
      metrics,
      centerX,
      frogLeft: size.width / 2 + (ROOM_FROG_CENTER_X - centerX) * scale - frog.frogWidth / 2,
    };
  }, [size, spot]);

  return (
    <div ref={boxRef} className={cn('absolute inset-0 overflow-hidden', className)}>
      {frame && (
        <>
          <RoomScene
            metrics={frame.metrics}
            centerX={frame.centerX}
            look={look}
            night={night}
            onReady={() => setRoomReady(true)}
            className="absolute inset-0"
          />
          {onNightChange && <button
            type="button"
            aria-label={night ? 'Show the room by day' : 'Show the room at night'}
            aria-pressed={night}
            onClick={() => {
              hapticSelect();
              onNightChange(!night);
            }}
            className={cn(
              'absolute bottom-2.5 right-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-card/85 text-foreground shadow-[0_2px_6px_rgba(15,23,42,0.14)] backdrop-blur-sm transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              nightButtonClassName,
            )}
          >
            {night ? (
              <Sun className="h-[18px] w-[18px] text-amber-500" strokeWidth={2.5} />
            ) : (
              <Moon className="h-[18px] w-[18px] text-indigo-500" strokeWidth={2.5} />
            )}
          </button>}
          {(roomReady || frogFirst) && (
            <div
              className="pointer-events-none absolute"
              style={{
                left: frame.frogLeft,
                top: frame.metrics.frogTop,
                width: frame.metrics.frogWidth,
                height: frame.metrics.frogHeight,
              }}
            >
              {behindFrog}
              <Frog
                ref={frogRef}
                fidget={fidget}
                indices={frogIndices}
                width={frame.metrics.frogWidth}
                height={frame.metrics.frogHeight}
                visualOffsetY={0}
                arrive={frogFirst ? undefined : 'pop'}
                onDressed={onFrogReady}
                placeholder={frogFirst && (
                  <div className="absolute inset-0">
                    <FrogSnapshot indices={frogIndices} width="100%" height="100%" visualOffsetY={0} onPainted={onFrogReady} />
                  </div>
                )}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
