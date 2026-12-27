'use client';

import { useEffect, useState } from 'react';
import { onLaunchDone } from '@/lib/launchGate';

const AFTER_LAUNCH_MS = 900;
const IDLE_TIMEOUT_MS = 2000;
const NO_IDLE_API_MS = 120;

export function nextIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => resolve(), { timeout: IDLE_TIMEOUT_MS });
    } else {
      window.setTimeout(resolve, NO_IDLE_API_MS);
    }
  });
}

function documentParsed(): Promise<void> {
  if (document.readyState !== 'loading') return Promise.resolve();
  return new Promise((resolve) => {
    document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
  });
}

let settled: Promise<void> | null = null;
let isSettled = false;

export function whenSettled(): Promise<void> {
  settled ??= documentParsed().then(() => new Promise<void>((resolve) => {
    const idle = () => void nextIdle().then(resolve);
    if (document.querySelector('.launch-screen')) {
      onLaunchDone(() => {
        window.setTimeout(idle, AFTER_LAUNCH_MS);
        window.addEventListener('pointerdown', () => resolve(), { once: true, passive: true });
      });
    } else if (document.readyState === 'complete') {
      idle();
    } else {
      window.addEventListener('load', idle, { once: true });
    }
  })).then(() => {
    isSettled = true;
  });
  return settled;
}

export function useSettled() {
  const [value, setValue] = useState(isSettled);
  useEffect(() => {
    if (value) return;
    let live = true;
    void whenSettled().then(() => {
      if (live) setValue(true);
    });
    return () => {
      live = false;
    };
  }, [value]);
  return value;
}
