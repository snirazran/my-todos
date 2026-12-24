'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { Capacitor } from '@capacitor/core';

const SWAY_SECONDS = 2.4;
const SWAY = 0.6;
const GYRO_SWAY = 0.22;
const GYRO_RANGE = 16;
const MOUSE_MEMORY_MS = 1600;

type AskMotion = { requestPermission?: () => Promise<'granted' | 'denied'> };

export function usePackTilt(area: RefObject<HTMLElement | null>, active: boolean) {
  const roll = useRef<{ base: number; now: number } | null>(null);
  const mouse = useRef({ value: 0, at: -Infinity });
  const read = useRef((clock: number) => {
    const sway = Math.sin((clock * Math.PI * 2) / SWAY_SECONDS);
    if (performance.now() - mouse.current.at < MOUSE_MEMORY_MS) return mouse.current.value;
    const gyro = roll.current;
    if (!gyro) return sway * SWAY;
    const lean = (gyro.now - gyro.base) / GYRO_RANGE;
    return Math.max(-1, Math.min(1, lean + sway * GYRO_SWAY * (1 - Math.min(1, Math.abs(lean)))));
  });

  useEffect(() => {
    if (!active) return;
    let alive = true;

    const onTurn = (event: DeviceOrientationEvent) => {
      if (event.gamma === null) return;
      const gamma = Math.max(-80, Math.min(80, event.gamma));
      const known = roll.current;
      if (!known) roll.current = { base: gamma, now: gamma };
      else {
        known.now = gamma;
        known.base += (gamma - known.base) * 0.004;
      }
    };
    const listen = () => {
      if (alive) window.addEventListener('deviceorientation', onTurn);
    };
    const ask = (window.DeviceOrientationEvent as unknown as AskMotion | undefined)?.requestPermission;
    if (!ask) listen();
    else if (Capacitor.isNativePlatform()) {
      ask.call(window.DeviceOrientationEvent).then((answer) => answer === 'granted' && listen()).catch(() => {});
    }

    const onMouse = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const rect = area.current?.getBoundingClientRect();
      if (!rect?.width) return;
      const reach = Math.min(rect.width / 2, 320);
      const value = (rect.left + rect.width / 2 - event.clientX) / reach;
      mouse.current = { value: Math.max(-1, Math.min(1, value)), at: performance.now() };
    };
    window.addEventListener('pointermove', onMouse);
    return () => {
      alive = false;
      window.removeEventListener('deviceorientation', onTurn);
      window.removeEventListener('pointermove', onMouse);
    };
  }, [active, area]);

  return read;
}
