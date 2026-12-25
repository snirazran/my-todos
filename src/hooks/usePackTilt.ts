'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { Capacitor } from '@capacitor/core';
import { createPhoneTilt } from '@/lib/phoneTilt';

const SWAY_SECONDS = 2.4;
const SWAY = 0.6;
const REST_SWAY_SECONDS = 4.2;
const REST_SWAY = 0.12;
const MOUSE_MEMORY_MS = 1600;

type AskMotion = { requestPermission?: () => Promise<'granted' | 'denied'> };
type PackLean = { x: number; y: number; phone: boolean };

export function usePackTilt(area: RefObject<HTMLElement | null>, active: boolean) {
  const phone = useRef(createPhoneTilt());
  const mouse = useRef({ value: 0, at: -Infinity });
  const lean = useRef<PackLean>({ x: 0, y: 0, phone: false });
  const read = useRef((clock: number) => {
    const now = lean.current;
    now.phone = false;
    now.y = 0;
    if (performance.now() - mouse.current.at < MOUSE_MEMORY_MS) {
      now.x = mouse.current.value;
    } else if (phone.current.known()) {
      const held = phone.current.lean;
      now.phone = true;
      now.x = held.x + Math.sin((clock * Math.PI * 2) / REST_SWAY_SECONDS) * REST_SWAY * phone.current.calm() * (1 - Math.abs(held.x));
      now.y = held.y;
    } else {
      now.x = Math.sin((clock * Math.PI * 2) / SWAY_SECONDS) * SWAY;
    }
    return now;
  });

  useEffect(() => {
    if (!active) return;
    let alive = true;
    phone.current = createPhoneTilt();

    const onTurn = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      phone.current.feed(event.alpha ?? 0, event.beta, event.gamma, performance.now(), window.screen.orientation?.angle ?? 0);
    };
    const listen = () => {
      if (!alive) return;
      window.removeEventListener('deviceorientation', onTurn);
      window.addEventListener('deviceorientation', onTurn);
    };
    listen();
    const ask = (window.DeviceOrientationEvent as unknown as AskMotion | undefined)?.requestPermission;
    if (ask && Capacitor.isNativePlatform()) {
      ask.call(window.DeviceOrientationEvent).then((answer) => answer === 'granted' && listen()).catch(() => {});
    }

    const onMouse = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const rect = area.current?.getBoundingClientRect();
      if (!rect?.width) return;
      const reach = Math.min(rect.width / 2, 320);
      const value = (event.clientX - rect.left - rect.width / 2) / reach;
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
