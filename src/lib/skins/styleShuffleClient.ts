'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { create } from 'zustand';
import { useAuth } from '@/components/auth/AuthContext';
import {
  beginEquipMutation,
  endEquipMutation,
  mutateInventoryCaches,
} from '@/hooks/useInventory';
import { mutateBackgrounds } from '@/hooks/useBackgrounds';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { whenScreenIsFree } from '@/lib/popupGate';
import { useTryOnStore, type TryOnOffer } from '@/lib/tryOnStore';
import {
  ROTATION_INTERVAL_MS,
  isRotationInterval,
  localDayKey,
  type RotationInterval,
  type ShuffleLock,
  type ShuffleSource,
} from '@/lib/skins/styleShuffle';

const SHUFFLE_API = '/api/skins/shuffle';
export const SHUFFLE_TIMEOUT_MS = 12000;
const USED_KEY = 'frogress.shuffleUsedAt';

export type ShuffleEntry = 'dresser' | 'frog' | 'closet' | 'header' | 'menu' | 'settings';

type StyleShuffleStore = {
  open: boolean;
  spin: boolean;
  autoSwapAt: number;
};

export const useStyleShuffleStore = create<StyleShuffleStore>(() => ({
  open: false,
  spin: false,
  autoSwapAt: 0,
}));

export function openStyleShuffle(entry: ShuffleEntry, { spin = false }: { spin?: boolean } = {}) {
  trackAnalyticsEvent('style_shuffle_opened', { entry });
  useStyleShuffleStore.setState({ open: true, spin });
}

export function closeStyleShuffle() {
  useStyleShuffleStore.setState({ open: false, spin: false });
}

export function markShuffleUsed() {
  try {
    window.localStorage.setItem(USED_KEY, String(Date.now()));
  } catch {}
}

export function lastShuffleUse() {
  try {
    return Number(window.localStorage.getItem(USED_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      () => {
        window.clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

type ShufflePiece = { slot: ShuffleLock; name: string | null; options: number };

type ShuffleState = {
  interval: RotationInterval;
  lockedSlots?: ShuffleLock[];
  source?: ShuffleSource;
  eligible?: boolean;
  shuffleableSlots?: ShuffleLock[];
  ownedCount?: number;
  pieces?: ShufflePiece[];
  looksCount?: number;
  canUndo?: boolean;
  lastAutoAt?: string | null;
};

type ShufflePatch = Partial<
  Pick<ShuffleState, 'interval' | 'lockedSlots' | 'source'>
>;

const shuffleFetcher = async (url: string) => {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load shuffle setting');
  return (await res.json()) as ShuffleState;
};

export function useShuffleInterval() {
  const { user } = useAuth();
  const { data, mutate } = useSWR(user ? SHUFFLE_API : null, shuffleFetcher);

  const patch = useCallback(
    async (body: ShufflePatch) => {
      const optimistic = (curr?: ShuffleState): ShuffleState => ({
        ...(curr ?? { interval: 'disabled' as RotationInterval }),
        ...body,
        ...(body.interval ? { lastAutoAt: new Date().toISOString() } : {}),
      });
      try {
        await mutate(
          async (curr) => {
            const res = await fetch(SHUFFLE_API, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(
                body.interval ? { ...body, localDay: localDayKey() } : body,
              ),
            });
            if (!res.ok) throw new Error('Failed to save shuffle setting');
            return optimistic(curr);
          },
          { optimisticData: optimistic, rollbackOnError: true, revalidate: false },
        );
        return true;
      } catch {
        return false;
      }
    },
    [mutate],
  );

  const setValue = useCallback(
    (interval: RotationInterval) => patch({ interval }),
    [patch],
  );
  const setLockedSlots = useCallback(
    (lockedSlots: ShuffleLock[]) => patch({ lockedSlots }),
    [patch],
  );
  const setSource = useCallback(
    (source: ShuffleSource) => patch({ source }),
    [patch],
  );

  return {
    value: normalizeInterval(data?.interval),
    setValue,
    setLockedSlots,
    setSource,
    lockedSlots: data?.lockedSlots ?? [],
    source: data?.source ?? 'wardrobe',
    eligible: data?.eligible ?? false,
    shuffleableSlots: data?.shuffleableSlots ?? [],
    ownedCount: data?.ownedCount ?? 0,
    pieces: data?.pieces ?? [],
    looksCount: data?.looksCount ?? 0,
    canUndo: data?.canUndo ?? false,
    lastAutoAt: data?.lastAutoAt ?? null,
    loaded: !!data,
    refresh: mutate,
  };
}

/** Accounts saved under the retired minute-scale options land on hourly. */
function normalizeInterval(raw: unknown): RotationInterval {
  if (!isRotationInterval(raw)) return 'disabled';
  if (raw === '1m' || raw === '5m' || raw === '10m') return '1h';
  return raw;
}

export function labelForInterval(v: RotationInterval): string {
  const value = normalizeInterval(v);
  if (value === '1h') return 'Every hour';
  return value === '1d' ? 'Every day' : 'Off';
}

export function autoStatus(interval: RotationInterval, lastAutoAt: string | null) {
  if (interval === 'disabled') return 'Your frog changes only when you say so.';
  if (interval === '1d') return 'A fresh look every morning.';
  const last = lastAutoAt ? new Date(lastAutoAt).getTime() : 0;
  const mins = Math.ceil((last + ROTATION_INTERVAL_MS['1h'] - Date.now()) / 60000);
  if (!last || mins <= 1) return 'Next look any moment now.';
  return `Next look in about ${mins} min.`;
}

function showTryOn(offer: TryOnOffer) {
  whenScreenIsFree(
    () => {
      useTryOnStore.getState().show(offer);
      trackAnalyticsEvent('tryon_shown', {
        item_id: offer.itemId,
        price: offer.price,
        can_afford: offer.canAfford,
      });
    },
    { dropAfterMs: 60_000 },
  );
}

export type RotateResult = { ok: boolean; shuffled: boolean; tryOn: TryOnOffer | null };

export async function rotateOnce({
  auto = false,
  undo = false,
}: { auto?: boolean; undo?: boolean } = {}): Promise<RotateResult> {
  let spinStarted = !auto;
  if (spinStarted) window.dispatchEvent(new Event('style-shuffle-start'));
  beginEquipMutation();
  const controller = new AbortController();
  const abortTimer = window.setTimeout(() => controller.abort(), SHUFFLE_TIMEOUT_MS);
  try {
    const res = await fetch(SHUFFLE_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ auto, undo, localDay: localDayKey() }),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, shuffled: false, tryOn: null };
    const data = (await res.json()) as {
      shuffled?: boolean;
      tryOn?: TryOnOffer | null;
    };
    if (!data.shuffled) return { ok: true, shuffled: false, tryOn: null };

    if (!spinStarted) {
      spinStarted = true;
      window.dispatchEvent(new Event('style-shuffle-start'));
    }
    mutateInventoryCaches();
    mutateBackgrounds();
    window.dispatchEvent(new Event('wardrobe-refresh'));
    window.dispatchEvent(new Event('background-refresh'));
    window.dispatchEvent(new Event('style-shuffle-swap'));
    if (auto) useStyleShuffleStore.setState({ autoSwapAt: Date.now() });

    if (data.tryOn) showTryOn(data.tryOn);
    return { ok: true, shuffled: true, tryOn: data.tryOn ?? null };
  } catch {
    return { ok: false, shuffled: false, tryOn: null };
  } finally {
    window.clearTimeout(abortTimer);
    endEquipMutation();
    if (spinStarted) window.dispatchEvent(new Event('style-shuffle-end'));
  }
}
