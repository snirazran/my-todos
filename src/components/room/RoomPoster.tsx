'use client';

import { useEffect, type CSSProperties } from 'react';
import {
  DEFAULT_ROOM_LOOK,
  roomFloorUrl,
  roomPosterUrl,
  roomWallpaperUrl,
  type RoomLook,
} from '@/lib/room/catalog';
import {
  ROOM_FLOOR_EDGE_TOP,
  ROOM_FLOOR_HEIGHT,
  ROOM_FLOOR_TOP,
  ROOM_FROG_CENTER_X,
  ROOM_HEIGHT,
  ROOM_NIGHT_TINTS,
  ROOM_WALLPAPER_TILE_HEIGHT,
  ROOM_WALLPAPER_TILE_WIDTH,
  ROOM_WIDTH,
  SHEET_LINE_GAP,
  roomPhoneCss,
  roomSafeTop,
  roomWideMetrics,
  type RoomMetrics,
} from '@/lib/room/geometry';
import {
  TRAIN_JOURNEY_RIVE_URL,
  preloadRiveAsset,
  preloadRoomFile,
  preloadTrainJourneyFile,
} from '@/lib/riveLoader';
import { whenSettled } from '@/lib/settled';
import { cn } from '@/lib/utils';

const WALLPAPER_SIDE_TILES = 2;
const FLOOR_SEAM_OVERLAP = 2;
const NIGHT_ONLY = 'hidden [[data-room-night]_&]:block';
const DAY_ONLY = '[[data-room-night]_&]:hidden';

export function RoomSides({
  metrics,
  look,
  night,
  lampOn = true,
  safeTop = false,
}: {
  metrics: RoomMetrics;
  look: RoomLook;
  night: boolean | 'css';
  lampOn?: boolean;
  safeTop?: boolean;
}) {
  const tint = ROOM_NIGHT_TINTS[lampOn ? 'lampOn' : 'lampOff'];
  const { scale } = metrics;
  const offsetTop = (roomY: number) =>
    safeTop
      ? `calc(${roomSafeTop(metrics)} + ${metrics.top + roomY * scale}px)`
      : `${metrics.top + roomY * scale}px`;
  const tileWidth = ROOM_WALLPAPER_TILE_WIDTH * scale;
  const floorStyle: CSSProperties = {
    top: offsetTop(ROOM_FLOOR_TOP),
    height: ROOM_FLOOR_HEIGHT * scale,
    width: 0,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderImageSource: `url(${roomFloorUrl(look)})`,
    borderImageRepeat: 'stretch',
  };

  return (
    <div className="absolute inset-0 isolate">
      <div
        className="absolute"
        style={{
          top: offsetTop(0),
          left: `calc(50% - ${ROOM_FROG_CENTER_X * scale + WALLPAPER_SIDE_TILES * tileWidth}px)`,
          width: tileWidth * (WALLPAPER_SIDE_TILES * 2 + 3),
          height: ROOM_WALLPAPER_TILE_HEIGHT * scale,
          backgroundImage: `url(${roomWallpaperUrl(look)})`,
          backgroundSize: `${tileWidth}px ${ROOM_WALLPAPER_TILE_HEIGHT * scale}px`,
          backgroundRepeat: 'repeat-x',
        }}
      />
      <div
        className="absolute"
        style={{
          ...floorStyle,
          right: `calc(50% + ${ROOM_FROG_CENTER_X * scale - FLOOR_SEAM_OVERLAP}px)`,
          borderWidth: '0 0 0 100vw',
          borderImageSlice: '0 0 0 2',
        }}
      />
      <div
        className="absolute"
        style={{
          ...floorStyle,
          left: `calc(50% + ${(ROOM_WIDTH - ROOM_FROG_CENTER_X) * scale - FLOOR_SEAM_OVERLAP}px)`,
          borderWidth: '0 100vw 0 0',
          borderImageSlice: '0 2 0 0',
        }}
      />
      {night && (
        <>
          <div
            className={cn(
              'absolute inset-x-0 top-0 mix-blend-multiply',
              night === 'css' && NIGHT_ONLY,
            )}
            style={{ height: offsetTop(ROOM_FLOOR_EDGE_TOP), backgroundColor: tint.wall }}
          />
          <div
            className={cn(
              'absolute inset-x-0 bottom-0 mix-blend-multiply',
              night === 'css' && NIGHT_ONLY,
            )}
            style={{ top: offsetTop(ROOM_FLOOR_EDGE_TOP), backgroundColor: tint.floor }}
          />
        </>
      )}
    </div>
  );
}

function PosterPair({ style }: { style: CSSProperties }) {
  const day = roomPosterUrl(DEFAULT_ROOM_LOOK, false);
  const night = roomPosterUrl(DEFAULT_ROOM_LOOK, true);
  return (
    <>
      {day && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={day}
          alt=""
          draggable={false}
          fetchPriority="high"
          className={cn('absolute max-w-none', DAY_ONLY)}
          style={style}
        />
      )}
      {night && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={night}
          alt=""
          draggable={false}
          fetchPriority="high"
          className={cn('absolute max-w-none', NIGHT_ONLY)}
          style={style}
        />
      )}
    </>
  );
}

export function roomSheetVars(): CSSProperties {
  return {
    ['--room-sheet-phone' as string]: roomPhoneCss().sheetTop,
    ['--room-sheet-wide' as string]: `${roomWideMetrics().sheetTop}px`,
  };
}

export const ROOM_SHEET_HEIGHT =
  'h-[var(--room-sheet-phone)] md:h-[var(--room-sheet-wide)]';

export const SHEET_LINE_STYLE = {
  '--sheet-line-phone': `calc(${roomPhoneCss().sheetTop} + ${SHEET_LINE_GAP}px)`,
  '--sheet-line-wide': `${roomWideMetrics().sheetTop + SHEET_LINE_GAP}px`,
} as CSSProperties;

export const ROOM_FROG_STYLE = {
  '--room-frog-phone': roomPhoneCss().frogWidth,
  '--room-frog-wide': `${roomWideMetrics().frogWidth}px`,
} as CSSProperties;

export const ROOM_FROG = '[--room-frog:var(--room-frog-phone)] md:[--room-frog:var(--room-frog-wide)]';

export const SHEET_LINE =
  '[--sheet-line:var(--sheet-line-phone)] md:[--sheet-line:var(--sheet-line-wide)]';

export function RoomPoster({ className }: { className?: string }) {
  useEffect(() => {
    void preloadRoomFile();
    void preloadRiveAsset(TRAIN_JOURNEY_RIVE_URL).then(whenSettled).then(preloadTrainJourneyFile);
  }, []);

  const phone = roomPhoneCss();
  const wide = roomWideMetrics();

  return (
    <div aria-hidden className={cn('overflow-hidden bg-[#fdecd4]', className)}>
      <div className="absolute inset-0 md:hidden">
        <PosterPair
          style={{
            top: phone.top,
            left: `calc(50% - ${phone.length(ROOM_FROG_CENTER_X)})`,
            width: phone.length(ROOM_WIDTH),
            height: phone.length(ROOM_HEIGHT),
          }}
        />
      </div>
      <div className="absolute inset-0 hidden md:block">
        <div className="hidden [@media(min-width:1105px)]:block">
          <RoomSides metrics={wide} look={DEFAULT_ROOM_LOOK} night="css" />
        </div>
        <PosterPair
          style={{
            top: wide.top,
            left: `calc(50% - ${ROOM_FROG_CENTER_X * wide.scale}px)`,
            width: ROOM_WIDTH * wide.scale,
            height: ROOM_HEIGHT * wide.scale,
          }}
        />
      </div>
    </div>
  );
}
