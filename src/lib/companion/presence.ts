import type { Perch } from './flight';

const SEEN_KEY = 'frogress.companion-seen';
const AWAY_MS = 3 * 60_000;

const arrived = new Set<string>();
const perches = new Map<string, Perch>();
let greeted = false;
let hiddenAt = 0;
let watching = false;

export const hasArrived = (key: string) => arrived.has(key);
export const markArrived = (key: string) => { arrived.add(key); };
export const perchOf = (who: string): Perch => perches.get(who) ?? 'right';
export const rememberPerch = (who: string, perch: Perch) => { perches.set(who, perch); };

export function lastSeen() {
  try {
    return Number(window.localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function markGreeted() {
  greeted = true;
  try {
    window.localStorage.setItem(SEEN_KEY, String(Date.now()));
  } catch {}
}

export function owesHello() {
  return !greeted && Date.now() - lastSeen() >= AWAY_MS;
}

export function watchAbsence() {
  if (watching) return;
  watching = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      if (greeted) markGreeted();
    } else if (Date.now() - hiddenAt >= AWAY_MS) {
      greeted = false;
    }
  });
}
