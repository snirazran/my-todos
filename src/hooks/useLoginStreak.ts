'use client';

import useSWR, { mutate as mutateGlobal } from 'swr';
import type {
  CheckInResult,
  LoginStreakRescue,
  LoginStreakView,
  RescueMethod,
  RescueResult,
} from '@/lib/streak/types';

type StreakResponse = {
  active: boolean;
  view: LoginStreakView | null;
  rescue?: LoginStreakRescue | null;
};

function clientTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function streakKey() {
  return `/api/streak?timezone=${encodeURIComponent(clientTimezone())}`;
}

const fetcher = (url: string) =>
  fetch(url, { credentials: 'include' }).then((r) => r.json());

export function useLoginStreak(enabled: boolean = true) {
  const { data, isLoading } = useSWR<StreakResponse>(
    enabled ? streakKey() : null,
    fetcher,
    { revalidateOnFocus: false },
  );
  return {
    view: data?.view ?? null,
    rescue: data?.rescue ?? null,
    active: data?.active ?? true,
    isLoading,
  };
}

export function patchStreakView(
  view: LoginStreakView,
  rescue?: LoginStreakRescue | null,
) {
  mutateGlobal<StreakResponse>(
    streakKey(),
    (current) => ({
      active: true,
      view,
      rescue: rescue === undefined ? (current?.rescue ?? null) : rescue,
    }),
    { revalidate: false },
  );
}

function clearCachedRescue() {
  mutateGlobal<StreakResponse>(
    streakKey(),
    (current) => (current ? { ...current, rescue: null } : current),
    { revalidate: false },
  );
}

export function revalidateStreak() {
  mutateGlobal(streakKey());
}

export async function checkInStreak(): Promise<CheckInResult | null> {
  try {
    const res = await fetch('/api/streak/check-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ timezone: clientTimezone() }),
    });
    if (!res.ok) return null;
    const result = (await res.json()) as CheckInResult;
    if (result.view) patchStreakView(result.view, result.rescue);
    return result;
  } catch {
    return null;
  }
}

let prewarmedCheckIn: Promise<CheckInResult | null> | null = null;

export function prewarmStreakCheckIn() {
  prewarmedCheckIn ??= checkInStreak();
}

export function takePrewarmedCheckIn(): Promise<CheckInResult | null> | null {
  const pending = prewarmedCheckIn;
  prewarmedCheckIn = null;
  return pending;
}

export async function rescueStreak(
  rescueId: string,
  method: RescueMethod = 'ad',
): Promise<RescueResult | null> {
  try {
    const res = await fetch('/api/streak/rescue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ rescueId, method, timezone: clientTimezone() }),
    });
    if (!res.ok) return null;
    const result = (await res.json()) as RescueResult;
    if (result.completed && result.view) patchStreakView(result.view, null);
    return result;
  } catch {
    return null;
  }
}

/** Records that the user chose to let the streaks break, retiring the offer. */
export async function dismissStreakRescue(rescueId: string): Promise<void> {
  clearCachedRescue();
  try {
    await fetch('/api/streak/rescue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        rescueId,
        action: 'dismiss',
        timezone: clientTimezone(),
      }),
    });
  } catch {
    /* ignored */
  }
}

export type StreakSheetRequest = {
  celebration?: CheckInResult | null;
  rescue?: LoginStreakRescue | null;
  /** Open straight on the pledge picker, for the "no commitment yet" invite. */
  commit?: boolean;
};

let sheetListener: ((req: StreakSheetRequest) => void) | null = null;
let pendingSheetRequest: StreakSheetRequest | null = null;

export function openStreakSheet(req: StreakSheetRequest = {}) {
  if (sheetListener) {
    sheetListener(req);
  } else {
    pendingSheetRequest = req;
  }
}

export function subscribeStreakSheet(cb: (req: StreakSheetRequest) => void) {
  sheetListener = cb;
  if (pendingSheetRequest) {
    const pending = pendingSheetRequest;
    pendingSheetRequest = null;
    cb(pending);
  }
  return () => {
    if (sheetListener === cb) sheetListener = null;
  };
}

export function localDayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToKey(dayKey: string, delta: number) {
  const date = new Date(`${dayKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}
