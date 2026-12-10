import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { RiveFile } from '@rive-app/react-canvas-lite';
import { getRoomFile, preloadRoomFile } from '@/lib/riveLoader';
import { roomMetrics, type RoomPlacement } from '@/lib/room/geometry';
import { ROOM_DARK_ATTRIBUTE, ROOM_NIGHT_ATTRIBUTE } from '@/lib/room/concept';
import {
  hydrateRoomLook,
  isRoomNight,
  setHomeRoom,
  useRoomStore,
} from '@/lib/room/roomStore';

const FALLBACK_VIEWPORT_WIDTH = 390;
const NIGHT_CHECK_MS = 60_000;

const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

const viewportWidth = () =>
  typeof document === 'undefined'
    ? FALLBACK_VIEWPORT_WIDTH
    : document.documentElement.clientWidth || window.innerWidth;

export function useRoomMetrics(placement: RoomPlacement) {
  const [width, setWidth] = useState(FALLBACK_VIEWPORT_WIDTH);

  useIsomorphicLayoutEffect(() => {
    const update = () => setWidth(viewportWidth());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return useMemo(() => roomMetrics(width, placement), [width, placement]);
}

export function useRoomLook() {
  const look = useRoomStore((s) => s.look);
  useEffect(() => {
    hydrateRoomLook();
  }, []);
  return look;
}

export function useRoomLampOn() {
  const lampOn = useRoomStore((s) => s.lampOn);
  useEffect(() => {
    hydrateRoomLook();
  }, []);
  return lampOn;
}

export function useRoomNight() {
  const [night, setNight] = useState(false);
  const lampOn = useRoomStore((s) => s.lampOn);

  useIsomorphicLayoutEffect(() => {
    setNight(isRoomNight());
  }, []);

  useEffect(() => {
    const update = () => setNight(isRoomNight());
    const timer = window.setInterval(update, NIGHT_CHECK_MS);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute(ROOM_NIGHT_ATTRIBUTE, night);
    document.documentElement.toggleAttribute(ROOM_DARK_ATTRIBUTE, night && !lampOn);
  }, [night, lampOn]);

  return night;
}

export function useHomeRoomPresence(enabled = true) {
  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    setHomeRoom(true);
    return () => setHomeRoom(false);
  }, [enabled]);
}

export function useSharedRoomFile(enabled = true): RiveFile | null {
  const [file, setFile] = useState<RiveFile | null>(getRoomFile);

  useEffect(() => {
    if (!enabled || file) return;
    let alive = true;
    void preloadRoomFile().then((loaded) => {
      if (alive && loaded) setFile(loaded);
    });
    return () => {
      alive = false;
    };
  }, [enabled, file]);

  return file;
}
