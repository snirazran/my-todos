'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alignment,
  DrawOptimizationOptions,
  Fit,
  Layout,
  Rive,
  decodeImage,
  type ViewModelInstance,
} from '@rive-app/react-canvas-lite';
import { useRoomLook, useRoomNight, useSharedRoomFile } from '@/hooks/useRoom';
import { useRoomSync } from '@/hooks/useFurniture';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import {
  roomBaseTheme,
  roomFloorUrl,
  roomImageSources,
  roomInstanceName,
  roomPosterUrl,
  roomWallpaperUrl,
  type RoomLook,
} from '@/lib/room/catalog';
import {
  ROOM_FLOOR_HEIGHT,
  ROOM_FLOOR_TOP,
  ROOM_FROG_CENTER_X,
  ROOM_HEIGHT,
  ROOM_NIGHT_TINT,
  ROOM_WALLPAPER_TILE_HEIGHT,
  ROOM_WALLPAPER_TILE_WIDTH,
  ROOM_WIDTH,
  type RoomMetrics,
} from '@/lib/room/geometry';
import { onRoomSway } from '@/lib/room/roomStore';
import { cn } from '@/lib/utils';

const ARTBOARD = 'Room';
const STATE_MACHINE = 'Room';
const VIEW_MODEL = 'Room';
const NIGHT_PROPERTY = 'night';
const SWAY_TRIGGER = 'playIdle';
const FROG_REFERENCE_PROPERTY = 'showFrogReference';
const SETTLE_MS = 320;
const SWAY_MS = 4600;
const OPENING_SWAY_DELAY_MS = 700;
const POSTER_LINGER_MS = 320;
const WALLPAPER_SIDE_TILES = 2;

type DecodedImage = Awaited<ReturnType<typeof decodeImage>>;
type ImageProperty = { value: DecodedImage | null };

type RoomSceneProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> & {
  metrics: RoomMetrics;
  safeTop?: boolean;
  active?: boolean;
  look?: RoomLook;
};

export function RoomScene({
  metrics,
  safeTop = false,
  active = true,
  look: lookOverride,
  className,
  ...rest
}: RoomSceneProps) {
  useRoomSync();
  const storedLook = useRoomLook();
  const look = lookOverride ?? storedLook;
  const night = useRoomNight();
  const file = useSharedRoomFile();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const planeRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const riveRef = useRef<Rive | null>(null);
  const instanceRef = useRef<ViewModelInstance | null>(null);
  const baseThemeRef = useRef<string | null>(null);
  const appliedRef = useRef<Record<string, string>>({});
  const applyTokenRef = useRef(0);
  const settleTimerRef = useRef(0);
  const swayingUntilRef = useRef(0);
  const lookRef = useRef(look);
  lookRef.current = look;
  const nightRef = useRef(night);
  nightRef.current = night;
  const activeRef = useRef(active);
  activeRef.current = active;

  const [bound, setBound] = useState(false);
  const [ready, setReady] = useState(false);
  const [posterGone, setPosterGone] = useState(false);

  const burst = useCallback((ms: number) => {
    const rive = riveRef.current;
    if (!rive) return;
    rive.play();
    window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      riveRef.current?.pause();
    }, Math.max(ms, swayingUntilRef.current - performance.now()));
  }, []);

  const place = useCallback(() => {
    const container = containerRef.current;
    const plane = planeRef.current;
    const canvas = canvasRef.current;
    if (!container || !plane || !canvas) return null;
    const left = Math.max(0, plane.offsetLeft);
    const top = Math.max(0, plane.offsetTop);
    const right = Math.min(
      container.clientWidth,
      plane.offsetLeft + plane.offsetWidth,
    );
    const bottom = Math.min(
      container.clientHeight,
      plane.offsetTop + plane.offsetHeight,
    );
    const width = right - left;
    const height = bottom - top;
    if (width <= 0 || height <= 0) return null;

    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const dpr = riveDevicePixelRatio();
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    const minX = (plane.offsetLeft - left) * dpr;
    const minY = (plane.offsetTop - top) * dpr;
    return new Layout({
      fit: Fit.Contain,
      alignment: Alignment.TopLeft,
      minX,
      minY,
      maxX: minX + plane.offsetWidth * dpr,
      maxY: minY + plane.offsetHeight * dpr,
    });
  }, []);

  const applyLook = useCallback(async () => {
    const instance = instanceRef.current;
    const baseTheme = baseThemeRef.current;
    if (!instance || !baseTheme) return;
    const token = ++applyTokenRef.current;
    const applied = appliedRef.current;
    const pending = roomImageSources(lookRef.current, baseTheme).filter(
      (source) =>
        applied[source.property] !== source.url &&
        !(applied[source.property] === undefined && source.embedded),
    );

    await Promise.all(
      pending.map(async (source) => {
        try {
          const response = await fetch(source.url);
          if (!response.ok) return;
          const image = await decodeImage(
            new Uint8Array(await response.arrayBuffer()),
          );
          if (
            token === applyTokenRef.current &&
            instanceRef.current === instance
          ) {
            const property = instance.image(
              source.property,
            ) as unknown as ImageProperty | null;
            if (property) {
              property.value = image;
              applied[source.property] = source.url;
            }
          }
          image.unref();
        } catch {
          return;
        }
      }),
    );

    if (token === applyTokenRef.current) burst(SETTLE_MS);
  }, [burst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!file || !canvas) return;
    let disposed = false;

    const rive = new Rive({
      riveFile: file,
      canvas,
      artboard: ARTBOARD,
      stateMachines: STATE_MACHINE,
      autoplay: true,
      autoBind: false,
      drawingOptions: DrawOptimizationOptions.AlwaysDraw,
      layout: place() ?? new Layout({ fit: Fit.Contain }),
      onLoad: () => {
        if (disposed) return;
        const viewModel = rive.viewModelByName(VIEW_MODEL) ?? rive.defaultViewModel();
        if (!viewModel) return;
        const baseTheme = roomBaseTheme(lookRef.current);
        const instanceName = roomInstanceName(
          baseTheme.name,
          viewModel.instanceNames,
        );
        const instance = instanceName
          ? viewModel.instanceByName(instanceName)
          : viewModel.defaultInstance();
        if (!instance) return;

        const frogReference = instance.boolean(FROG_REFERENCE_PROPERTY);
        if (frogReference) frogReference.value = false;
        const nightValue = instance.number(NIGHT_PROPERTY);
        if (nightValue) nightValue.value = nightRef.current ? 1 : 0;
        rive.bindViewModelInstance(instance);

        riveRef.current = rive;
        instanceRef.current = instance;
        baseThemeRef.current = instanceName ? baseTheme.id : null;
        appliedRef.current = {};
        setBound(true);
      },
    });

    return () => {
      disposed = true;
      window.clearTimeout(settleTimerRef.current);
      applyTokenRef.current += 1;
      riveRef.current = null;
      instanceRef.current = null;
      baseThemeRef.current = null;
      setBound(false);
      setReady(false);
      rive.cleanup();
    };
  }, [file, place]);

  useEffect(() => {
    if (!bound) return;
    let alive = true;
    let frame = 0;
    void applyLook().then(() => {
      if (!alive) return;
      burst(SETTLE_MS);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => setReady(true));
      });
    });
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
    };
  }, [bound, look, applyLook, burst]);

  useEffect(() => {
    if (!bound) return;
    const nightValue = instanceRef.current?.number(NIGHT_PROPERTY);
    if (!nightValue) return;
    nightValue.value = night ? 1 : 0;
    burst(SETTLE_MS);
  }, [bound, night, burst]);

  useEffect(() => {
    if (!bound) return;
    const container = containerRef.current;
    if (!container) return;
    const relayout = () => {
      const rive = riveRef.current;
      const layout = place();
      if (!rive || !layout) return;
      rive.layout = layout;
      burst(SETTLE_MS);
    };
    relayout();
    const observer = new ResizeObserver(relayout);
    observer.observe(container);
    return () => observer.disconnect();
  }, [bound, place, burst, metrics.scale, metrics.top, safeTop]);

  useEffect(() => {
    if (!ready) return;
    const sway = () => {
      if (!activeRef.current || document.hidden) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const now = performance.now();
      if (now < swayingUntilRef.current) return;
      const trigger = instanceRef.current?.trigger(SWAY_TRIGGER);
      if (!trigger) return;
      swayingUntilRef.current = now + SWAY_MS;
      riveRef.current?.play();
      trigger.trigger();
      burst(SWAY_MS);
    };
    const opening = window.setTimeout(sway, OPENING_SWAY_DELAY_MS);
    const off = onRoomSway(sway);
    return () => {
      window.clearTimeout(opening);
      off();
    };
  }, [ready, burst]);

  useEffect(() => {
    if (!ready) {
      setPosterGone(false);
      return;
    }
    const timer = window.setTimeout(() => setPosterGone(true), POSTER_LINGER_MS);
    return () => window.clearTimeout(timer);
  }, [ready]);

  const { scale } = metrics;
  const planeTop = safeTop
    ? `calc(env(safe-area-inset-top) + ${metrics.top}px)`
    : `${metrics.top}px`;
  const offsetTop = (roomY: number) =>
    safeTop
      ? `calc(env(safe-area-inset-top) + ${metrics.top + roomY * scale}px)`
      : `${metrics.top + roomY * scale}px`;
  const poster = roomPosterUrl(look, night);
  const tileWidth = ROOM_WALLPAPER_TILE_WIDTH * scale;
  const floorStyle: React.CSSProperties = {
    top: offsetTop(ROOM_FLOOR_TOP),
    height: ROOM_FLOOR_HEIGHT * scale,
    width: 0,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderImageSource: `url(${roomFloorUrl(look)})`,
    borderImageRepeat: 'stretch',
  };

  return (
    <div
      ref={containerRef}
      aria-hidden
      {...rest}
      className={cn('overflow-hidden bg-[#fdecd4]', className)}
    >
      {metrics.sides && (
        <div className="absolute inset-0 isolate">
          <div
            className="absolute"
            style={{
              top: planeTop,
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
              right: `calc(50% + ${ROOM_FROG_CENTER_X * scale}px)`,
              borderWidth: '0 0 0 100vw',
              borderImageSlice: '0 0 0 2',
            }}
          />
          <div
            className="absolute"
            style={{
              ...floorStyle,
              left: `calc(50% + ${(ROOM_WIDTH - ROOM_FROG_CENTER_X) * scale}px)`,
              borderWidth: '0 100vw 0 0',
              borderImageSlice: '0 2 0 0',
            }}
          />
          {night && (
            <div
              className="absolute inset-0 mix-blend-multiply"
              style={{ backgroundColor: ROOM_NIGHT_TINT }}
            />
          )}
        </div>
      )}
      <div
        ref={planeRef}
        className="absolute"
        style={{
          top: planeTop,
          left: `calc(50% - ${ROOM_FROG_CENTER_X * scale}px)`,
          width: ROOM_WIDTH * scale,
          height: ROOM_HEIGHT * scale,
        }}
      >
        {poster && !posterGone && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt=""
            draggable={false}
            decoding="async"
            className="absolute inset-0 h-full w-full max-w-none"
          />
        )}
      </div>
      <canvas
        ref={canvasRef}
        className={cn(
          'absolute block transition-opacity duration-200 ease-out',
          ready ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
}
