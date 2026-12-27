'use client';

import { useEffect } from 'react';
import useSWR from 'swr';
import { byId as staticById } from '@/lib/skins/catalog';
import type { ItemDef } from '@/lib/skins/catalog';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { OUTFIT_CACHE_KEY } from '@/lib/frogArt';
import { useTryOnStore } from '@/lib/tryOnStore';

// NOTE: `mood` is deliberately NOT included here. The wardrobe never sets mood,
// and because this object is rebuilt every render, including `mood: 0` made the
// Frog's controlled-indices effect re-assert mood=0 on every render — which
// clobbered transient mood reactions (e.g. the post-eat "questions" mood).
// Leaving mood out lets those reactions be driven imperatively instead.
type Indices = { skin: number; hat: number; body: number; hand_item: number };

export function primeWardrobeIndicesCache(indices: Indices) {
  try {
    localStorage.setItem(OUTFIT_CACHE_KEY, JSON.stringify(indices));
  } catch {}
}

function getCachedIndices(): Indices | null {
  try {
    const raw = localStorage.getItem(OUTFIT_CACHE_KEY);
    if (raw) return JSON.parse(raw) as Indices;
  } catch {}
  return null;
}

export function useWardrobeIndices(enabled: boolean) {
  const tryOn = useTryOnStore((s) => s.offer);
  const { data, error } = useSWR<{
    wardrobe?: { equipped?: Partial<Record<keyof Indices, string | null>> };
    catalog?: ItemDef[];
  }>(
    enabled ? '/api/skins/inventory?view=summary' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false }
  );

  const eq = data?.wardrobe?.equipped ?? {};

  // Build byId from the returned catalog (includes DB items)
  const catalogById: Record<string, ItemDef> = {};
  if (data?.catalog) {
    for (const item of data.catalog) {
      catalogById[item.id] = item;
    }
  }

  const getIndex = (itemId?: string | null) => {
    if (!itemId) return 0;
    const item = catalogById[itemId] ?? staticById[itemId];
    return item ? item.riveIndex : 0;
  };

  const loaded = !!data;
  const cached = loaded ? null : getCachedIndices();

  const indices: Indices = loaded
    ? {
        skin: getIndex(eq.skin),
        hat: getIndex(eq.hat),
        body: getIndex(eq.body),
        hand_item: getIndex(eq.hand_item),
      }
    : cached ?? { skin: 0, hat: 0, body: 0, hand_item: 0 };

  // Persist to localStorage when fresh data arrives. The try-on overlay is
  // deliberately applied AFTER this — a previewed item the user does not own
  // must never be cached as their look.
  useEffect(() => {
    if (loaded) {
      try {
        localStorage.setItem(OUTFIT_CACHE_KEY, JSON.stringify(indices));
      } catch {}
    }
  }, [loaded, indices.skin, indices.hat, indices.body, indices.hand_item]);

  const displayIndices: Indices =
    tryOn && tryOn.slot !== 'container'
      ? { ...indices, [tryOn.slot]: tryOn.riveIndex }
      : indices;

  return {
    indices: displayIndices,
    // A real all-zero outfit is valid. Distinguish it from the loading default.
    resolvedIndices: loaded || cached || error ? displayIndices : undefined,
    ownedIndices: indices,
    tryOn,
    wardrobeData: data,
  };
}
