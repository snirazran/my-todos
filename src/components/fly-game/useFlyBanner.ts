'use client';

import { useSyncExternalStore } from 'react';
import { flyDay } from '@/lib/flyChallenge';
import { readLocal, saveLocal } from './flyClient';

const change = 'frogress:fly-banner';
const fallback = new Map<string, string | null>();

function subscribe(notify: () => void) {
  let timer: number;
  function scheduleReset() {
    window.clearTimeout(timer);
    const { resetsAt, serverNow } = flyDay();
    timer = window.setTimeout(refresh, resetsAt - serverNow + 50);
  }
  function refresh() {
    notify();
    scheduleReset();
  }
  scheduleReset();
  window.addEventListener(change, notify);
  window.addEventListener('storage', notify);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener(change, notify);
    window.removeEventListener('storage', notify);
    document.removeEventListener('visibilitychange', refresh);
  };
}

export function useFlyBanner(uid?: string) {
  const key = 'frogress.fly-banner-hidden.' + uid;
  const hidden = useSyncExternalStore(subscribe, () => {
    const dismissedDay = fallback.has(key) ? fallback.get(key) : readLocal<string>(key);
    return dismissedDay === flyDay().day;
  }, () => false);

  function setHidden(value: boolean) {
    const day = value ? flyDay().day : null;
    saveLocal(key, day);
    if (readLocal(key) === day) fallback.delete(key);
    else fallback.set(key, day);
    window.dispatchEvent(new Event(change));
  }
  return { hidden, setHidden };
}
