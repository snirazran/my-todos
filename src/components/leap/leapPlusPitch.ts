import type { LeapView } from '@/lib/leap/types';

export type LeapPlusPitchKind = 'opened' | 'promoted';

const PITCH_EVENT = 'leap-plus-pitch';
const PITCH_AT_KEY = 'leap-plus-pitch-at';
const PITCH_GAP_MS = 7 * 24 * 60 * 60 * 1000;

export function requestLeapPlusPitch(kind: LeapPlusPitchKind) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<LeapPlusPitchKind>(PITCH_EVENT, { detail: kind }));
}

export function onLeapPlusPitch(listener: (kind: LeapPlusPitchKind) => void) {
  const handler = (event: Event) => {
    const kind = (event as CustomEvent<LeapPlusPitchKind>).detail;
    if (kind === 'opened' || kind === 'promoted') listener(kind);
  };
  window.addEventListener(PITCH_EVENT, handler);
  return () => window.removeEventListener(PITCH_EVENT, handler);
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

export function leapPlusPitchAllowed() {
  try {
    const at = Number(window.localStorage.getItem(PITCH_AT_KEY) || 0);
    return !at || Date.now() - at >= PITCH_GAP_MS;
  } catch {
    return false;
  }
}

export function markLeapPlusPitch() {
  try {
    window.localStorage.setItem(PITCH_AT_KEY, String(Date.now()));
  } catch {
    return;
  }
}
