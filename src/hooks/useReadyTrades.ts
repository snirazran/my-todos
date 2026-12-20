'use client';

import { useMemo } from 'react';
import useSWR from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { INVENTORY_SUMMARY_KEY } from '@/hooks/useInventory';
import { BACKGROUNDS_KEY, type BackgroundsApiData } from '@/hooks/useBackgrounds';
import { useTradeConfig } from '@/hooks/useTradeConfig';
import { BACKGROUNDS_RETIRED, DEFAULT_BACKGROUND_ID } from '@/lib/backgrounds/constants';
import {
  countReadyTrades,
  tradeCandidates,
  type TradeReadiness,
} from '@/lib/skins/tradeModifiers';
import type { ItemDef, Rarity } from '@/lib/skins/catalog';
import { useRoomCounts } from '@/hooks/useFurniture';
import { useRoomConcept } from '@/hooks/useRoomConcept';
import { isTradeableFurniture } from '@/lib/room/furniture';

type SummaryShape = {
  catalog?: ItemDef[];
  wardrobe?: { inventory?: Record<string, number> };
  isPremium?: boolean;
};

/**
 * The single answer to "how many trades can I make right now", shared by every
 * badge. Both keys are bootstrap slices, so this costs no extra request — and
 * having one source stops the tab, the nav and the wardrobe popup from quoting
 * three different numbers for the same wardrobe.
 */
export function useTradeReadiness(enabled: boolean = true, skinsOnly = false): TradeReadiness {
  const { data } = useSWR<SummaryShape>(
    enabled ? INVENTORY_SUMMARY_KEY : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const roomConcept = useRoomConcept();
  const backgroundsHidden = skinsOnly || BACKGROUNDS_RETIRED || roomConcept;
  const { data: backgrounds } = useSWR<BackgroundsApiData>(
    enabled && !backgroundsHidden ? BACKGROUNDS_KEY : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const modifiers = useTradeConfig(enabled);
  const room = useRoomCounts(enabled && roomConcept && !skinsOnly);

  const clothes = useMemo(
    () =>
      countReadyTrades({
        candidates: tradeCandidates({
          catalog: data?.catalog ?? [],
          inventory: data?.wardrobe?.inventory,
          backgrounds: backgrounds?.catalog,
          backgroundInventory: backgrounds?.inventory,
          modifiers,
          skipBackgroundIds: [DEFAULT_BACKGROUND_ID],
        }),
        modifiers,
      }),
    [
      data?.catalog,
      data?.wardrobe?.inventory,
      backgrounds?.catalog,
      backgrounds?.inventory,
      modifiers,
    ],
  );

  return useMemo(() => {
    if (skinsOnly || !room || room.guest) return clothes;
    const furniture = countReadyTrades({
      candidates: tradeCandidates({
        inventory: {},
        backgrounds: room.catalog.filter(isTradeableFurniture),
        backgroundInventory: room.counts,
        modifiers,
      }),
      modifiers,
    });
    if (furniture.trades === 0) return clothes;
    const byRarity: Partial<Record<Rarity, number>> = { ...clothes.byRarity };
    const sparesByRarity: Partial<Record<Rarity, number>> = { ...clothes.sparesByRarity };
    (Object.keys(furniture.byRarity) as Rarity[]).forEach((rarity) => {
      byRarity[rarity] = (byRarity[rarity] ?? 0) + (furniture.byRarity[rarity] ?? 0);
    });
    (Object.keys(furniture.sparesByRarity) as Rarity[]).forEach((rarity) => {
      sparesByRarity[rarity] = (sparesByRarity[rarity] ?? 0) + (furniture.sparesByRarity[rarity] ?? 0);
    });
    return {
      trades: clothes.trades + furniture.trades,
      startRarity: clothes.startRarity ?? furniture.startRarity,
      byRarity,
      sparesByRarity,
    };
  }, [clothes, room, modifiers, skinsOnly]);
}

/** Just the number, for the badges that only render a count. */
export function useReadyTrades(enabled: boolean = true) {
  return useTradeReadiness(enabled).trades;
}
