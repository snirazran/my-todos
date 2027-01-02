import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useSWR, { mutate as mutateGlobal } from 'swr';
import type { RoomLook } from '@/lib/room/catalog';
import {
  furnitureMatchesLook,
  placeFurniture,
  type FurnitureDiscount,
  type FurnitureInventory,
  type FurnitureItem,
} from '@/lib/room/furniture';
import { setRoomLook, syncRoomLamp, useRoomStore } from '@/lib/room/roomStore';
import { mutateInventorySummary, patchInventoryFlies } from '@/hooks/useInventory';
import { takeEarly } from '@/lib/earlyData';
import { useUIStore } from '@/lib/uiStore';
import {
  creditRewardedAd,
  rewardedAdFailureMessage,
  rewardedAdsAvailable,
  showRewardedAd,
} from '@/lib/ads';

export type RoomStateResponse = {
  catalog: FurnitureItem[];
  owned: string[];
  counts: FurnitureInventory;
  unseen?: string[];
  look: RoomLook;
  lampOn?: boolean;
  saleById?: Record<string, FurnitureDiscount>;
  specialFamilies: string[];
  plusFamilies: string[];
  endsAt: string;
  isPlus: boolean;
  rerollsAllowed: number;
  rerollsLeft: number;
  rerollFree: boolean;
  guest: boolean;
};

const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export const roomKey = () => `/api/room?timezone=${encodeURIComponent(timezone())}`;

const fetcher = async (url: string) => {
  const early = await takeEarly<RoomStateResponse>(url);
  if (early) return early;
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error('Could not load your room');
  return (await res.json()) as RoomStateResponse;
};

export function mutateRoomState() {
  return mutateGlobal(roomKey());
}

let lastSyncedLook = '';

export async function placeFurnitureById(id: string) {
  const state = await fetcher(roomKey()).catch(() => null);
  const item = state?.catalog.find((entry) => entry.id === id);
  if (!state || state.guest || !item || state.owned.indexOf(id) === -1) return false;
  const next = placeFurniture(useRoomStore.getState().look, item);
  setRoomLook(next);
  lastSyncedLook = JSON.stringify(next);
  const res = await fetch('/api/room', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ look: next }),
  }).catch(() => null);
  void mutateGlobal(roomKey());
  mutateInventorySummary();
  return !!res?.ok;
}

export function useRoomSync() {
  const { data } = useSWR<RoomStateResponse>(roomKey(), fetcher, {
    revalidateOnFocus: false,
  });
  useEffect(() => {
    if (!data || data.guest) return;
    const serialized = JSON.stringify(data.look);
    if (serialized === lastSyncedLook) return;
    lastSyncedLook = serialized;
    setRoomLook(data.look);
  }, [data]);
  useEffect(() => {
    if (!data || data.guest || typeof data.lampOn !== 'boolean') return;
    syncRoomLamp(data.lampOn);
  }, [data]);
}

export function useRoomCounts(enabled = true) {
  const { data } = useSWR<RoomStateResponse>(enabled ? roomKey() : null, fetcher, {
    revalidateOnFocus: false,
  });
  return data;
}

export function useFurniture(active = true) {
  const key = active ? roomKey() : null;
  const { data, error, isLoading, mutate } = useSWR<RoomStateResponse>(key, fetcher, {
    revalidateOnFocus: false,
  });
  const look = useRoomStore((s) => s.look);
  const premiumOpen = useUIStore((s) => s.isPremiumModalOpen);
  const wasPremiumOpen = useRef(premiumOpen);
  const [rerolling, setRerolling] = useState(false);

  useEffect(() => {
    if (wasPremiumOpen.current && !premiumOpen && active) void mutate();
    wasPremiumOpen.current = premiumOpen;
  }, [premiumOpen, active, mutate]);

  const owned = useMemo(() => new Set(data?.owned ?? []), [data?.owned]);
  const specialFamilies = useMemo(
    () => new Set(data?.specialFamilies ?? []),
    [data?.specialFamilies],
  );
  const plusFamilies = useMemo(() => new Set(data?.plusFamilies ?? []), [data?.plusFamilies]);
  const shelf = useMemo(
    () => ({ free: data?.specialFamilies ?? [], plus: data?.plusFamilies ?? [] }),
    [data?.specialFamilies, data?.plusFamilies],
  );

  useEffect(() => {
    if (!active || !data?.endsAt) return;
    const delay = Date.parse(data.endsAt) - Date.now();
    if (delay <= 0) return;
    const timer = window.setTimeout(() => void mutate(), delay + 500);
    return () => window.clearTimeout(timer);
  }, [active, data?.endsAt, mutate]);

  const place = useCallback(
    async (...items: FurnitureItem[]) => {
      if (!data || !items.length || items.some((item) => !owned.has(item.id))) return false;
      const next = items.reduce(placeFurniture, useRoomStore.getState().look);
      setRoomLook(next);
      lastSyncedLook = JSON.stringify(next);
      if (data.guest) return true;
      const placed = new Set(items.map((item) => item.id));
      const hadUnseen = !!data.unseen?.some((id) => placed.has(id));
      void mutate(
        (curr) =>
          curr
            ? { ...curr, look: next, unseen: curr.unseen?.filter((id) => !placed.has(id)) }
            : curr,
        { revalidate: false },
      );
      const res = await fetch('/api/room', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ look: next }),
      }).catch(() => null);
      if (!res?.ok) {
        void mutate();
        return false;
      }
      if (hadUnseen) mutateInventorySummary();
      return true;
    },
    [data, owned, mutate],
  );

  const buy = useCallback(
    async (item: FurnitureItem | FurnitureItem[], options: { place?: boolean } = {}) => {
      const items = Array.isArray(item) ? item : [item];
      const res = await fetch('/api/room/buy', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((entry) => ({
            itemId: entry.id,
            expectedPrice: data?.isPlus ? data.saleById?.[entry.id]?.price ?? entry.priceFlies : entry.priceFlies,
          })),
          place: options.place ?? false,
          timezone: timezone(),
        }),
      }).catch(() => null);
      const body = (await res?.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            look?: RoomLook;
            owned?: string[];
            counts?: FurnitureInventory;
            unseen?: string[];
            flies?: number;
          }
        | null;
      if (!res?.ok || !body?.ok) {
        if (res?.status === 409) void mutate();
        return { ok: false as const, error: body?.error ?? 'Purchase failed' };
      }
      if (typeof body.flies === 'number') patchInventoryFlies(body.flies);
      if (body.look) {
        setRoomLook(body.look);
        lastSyncedLook = JSON.stringify(body.look);
      }
      void mutate(
        (curr) =>
          curr
            ? {
                ...curr,
                owned: body.owned ?? curr.owned,
                counts: body.counts ?? curr.counts,
                unseen: body.unseen ?? curr.unseen,
                look: body.look ?? curr.look,
              }
            : curr,
        { revalidate: false },
      );
      mutateInventorySummary();
      return { ok: true as const };
    },
    [mutate, data?.isPlus, data?.saleById],
  );

  const reroll = useCallback(async (): Promise<string | null> => {
    if (!data || data.guest || rerolling) return null;
    const openPlus = () => useUIStore.getState().setPremiumModalOpen(true, 'shop_reroll');
    if (data.rerollsLeft <= 0) {
      if (!data.isPlus) openPlus();
      return null;
    }
    const viaAd = !data.isPlus && !data.rerollFree;
    if (viaAd && !rewardedAdsAvailable()) {
      openPlus();
      return null;
    }
    setRerolling(true);
    try {
      if (viaAd) {
        const result = await showRewardedAd('shop_reroll');
        if (result !== 'rewarded') return result === 'failed' ? rewardedAdFailureMessage() : null;
      }
      const res = await fetch('/api/room/reroll', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timezone: timezone(), viaAd }),
      }).catch(() => null);
      const body = (await res?.json().catch(() => null)) as
        | (RoomStateResponse & { ok?: boolean; error?: string })
        | null;
      if (!res?.ok || !body?.ok) {
        if (viaAd) creditRewardedAd('shop_reroll');
        void mutate();
        return body?.error ?? 'Could not refresh the picks';
      }
      void mutate(body, { revalidate: false });
      return null;
    } finally {
      setRerolling(false);
    }
  }, [data, rerolling, mutate]);

  const markSeen = useCallback(async () => {
    void mutate((curr) => (curr ? { ...curr, unseen: [] } : curr), { revalidate: false });
    await fetch('/api/room', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'markSeen' }),
    }).catch(() => null);
    mutateInventorySummary();
  }, [mutate]);

  const isPlaced = useCallback((item: FurnitureItem) => furnitureMatchesLook(item, look), [look]);

  return {
    data,
    error,
    isLoading,
    catalog: data?.catalog ?? [],
    owned,
    counts: data?.counts ?? {},
    specialFamilies,
    plusFamilies,
    shelf,
    isPlus: !!data?.isPlus,
    endsAt: data?.endsAt,
    guest: !!data?.guest,
    rerollsLeft: data?.rerollsLeft ?? 0,
    rerollFree: !!data?.rerollFree,
    rerolling,
    reroll,
    look,
    place,
    buy,
    markSeen,
    isPlaced,
    refresh: () => mutateGlobal(roomKey()),
  };
}

const NOTHING_NEW: string[] = [];

export function useFurnitureArrivals(
  { data, markSeen }: ReturnType<typeof useFurniture>,
  viewing: boolean,
) {
  const unseen = data?.unseen ?? NOTHING_NEW;
  const [arrived, setArrived] = useState<string[]>(NOTHING_NEW);
  const [tried, setTried] = useState<string[]>(NOTHING_NEW);

  useEffect(() => {
    if (viewing) return;
    setArrived(NOTHING_NEW);
    setTried(NOTHING_NEW);
  }, [viewing]);

  useEffect(() => {
    if (!viewing || !unseen.length) return;
    setArrived((current) => Array.from(new Set([...current, ...unseen])));
    void markSeen();
  }, [viewing, unseen, markSeen]);

  return useMemo(
    () => ({
      arrived: new Set([...arrived, ...(viewing ? unseen : NOTHING_NEW)]),
      isNew: (id: string) =>
        (arrived.includes(id) || unseen.includes(id)) && !tried.includes(id),
      markTried: (id: string) => setTried((current) => [...current, id]),
    }),
    [arrived, tried, unseen, viewing],
  );
}
