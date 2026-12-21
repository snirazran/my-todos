'use client';

import useSWR, { mutate as mutateGlobal } from 'swr';
import type { ShieldOffer, ShieldView } from '@/lib/shields/types';

type ShieldResponse = { shields: ShieldView; flyBalance: number };

function clientTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function shieldsKey() {
  return `/api/shields?timezone=${encodeURIComponent(clientTimezone())}`;
}

async function fetcher(url: string): Promise<ShieldResponse> {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) throw new Error('Couldn’t load Lily Pads.');
  return response.json();
}

export function useShields(enabled: boolean = true) {
  const { data, isLoading, error, mutate } = useSWR<ShieldResponse>(
    enabled ? shieldsKey() : null,
    fetcher,
    { revalidateOnFocus: false },
  );
  return {
    shields: data?.shields ?? null,
    flyBalance: data?.flyBalance ?? 0,
    isLoading,
    error,
    refresh: mutate,
  };
}

export function revalidateShields() {
  return mutateGlobal(shieldsKey());
}

export function patchShieldView(shields: ShieldView, flyBalance?: number) {
  mutateGlobal(
    shieldsKey(),
    (curr: ShieldResponse | undefined) => ({
      shields,
      flyBalance: flyBalance ?? curr?.flyBalance ?? 0,
    }),
    { revalidate: false },
  );
}

async function post(body: Record<string, unknown>) {
  const res = await fetch('/api/shields', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ timezone: clientTimezone(), ...body }),
  });
  const payload = await res.json().catch(() => ({}));
  return { ok: res.ok, payload } as {
    ok: boolean;
    payload: Partial<ShieldResponse> & { error?: string };
  };
}

export function buyShields(quantity: 1 | 2, expectedPrice: number, expectedCount: number) {
  return post({ action: 'buy', quantity, expectedPrice, expectedCount });
}

/**
 * Records that an auto-opened offer was closed without buying. Manual opens
 * must never call this — a user who went looking for the sheet has not said no
 * to anything, and counting it would mute the offer they were interested in.
 */
export function dismissShieldOffer() {
  return post({ action: 'dismiss' });
}

/* --- Cross-tree request channel, mirroring the streak sheet's --- */

export type ShieldSheetContext = 'streak' | 'leap' | 'shop' | 'refill' | 'milestone' | 'rescue';

type ShieldSheetListener = (
  offer: ShieldOffer | null,
  context: ShieldSheetContext,
) => void;

let sheetListener: ShieldSheetListener | null = null;
let pending: { offer: ShieldOffer | null; context: ShieldSheetContext } | null = null;

export function openShieldSheet(
  offer: ShieldOffer | null = null,
  context: ShieldSheetContext = 'streak',
) {
  if (sheetListener) sheetListener(offer, context);
  else pending = { offer, context };
}

export function subscribeShieldSheet(cb: ShieldSheetListener) {
  sheetListener = cb;
  if (pending) {
    const req = pending;
    pending = null;
    cb(req.offer, req.context);
  }
  return () => {
    if (sheetListener === cb) sheetListener = null;
  };
}
