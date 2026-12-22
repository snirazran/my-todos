import type { LeapView } from '@/lib/leap/types';

const PITCH_EVENT = 'leap-plus-pitch';
const PITCH_KEY = 'leap-plus-pitch';
const PATIENCE = 2;
const REST_MS = 28 * 24 * 60 * 60 * 1000;

type PitchRecord = { week: string; at: number; passes: number };

export function requestLeapPlusPitch() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(PITCH_EVENT));
}

export function onLeapPlusPitch(listener: () => void) {
  window.addEventListener(PITCH_EVENT, listener);
  return () => window.removeEventListener(PITCH_EVENT, listener);
}

export function leapPlusPitchFits(view: LeapView | null | undefined): view is LeapView {
  return (
    !!view &&
    view.enabled &&
    !view.isPremium &&
    view.week.chest.plusRewards.length > 0 &&
    !view.week.chest.plusClaimed
  );
}

function readPitch(): PitchRecord | null {
  return JSON.parse(window.localStorage.getItem(PITCH_KEY) ?? 'null');
}

export function leapPlusPitchAllowed(week: string) {
  try {
    const last = readPitch();
    if (!last) return true;
    if (last.week === week) return false;
    return last.passes < PATIENCE || Date.now() - last.at >= REST_MS;
  } catch {
    return false;
  }
}

export function markLeapPlusPitch(week: string) {
  try {
    const last = readPitch();
    window.localStorage.setItem(PITCH_KEY, JSON.stringify({ week, at: Date.now(), passes: (last?.passes ?? 0) + 1 }));
  } catch {
    return;
  }
}

export function welcomeLeapPlusPitch() {
  try {
    const last = readPitch();
    if (last) window.localStorage.setItem(PITCH_KEY, JSON.stringify({ ...last, passes: 0 }));
  } catch {
    return;
  }
}
