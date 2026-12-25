'use client';

import { useMemo } from 'react';
import { useRoomCounts } from '@/hooks/useFurniture';
import { useInventory } from '@/hooks/useInventory';
import { useTradeConfig } from '@/hooks/useTradeConfig';
import { isTradeableFurniture } from '@/lib/room/furniture';
import type { ItemDef, Rarity, WardrobeSlot } from '@/lib/skins/catalog';
import { recipeFor, sparesOf } from '@/lib/skins/tradeModifiers';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';

type Prize = ItemDef & { kind?: 'item' | 'background' | 'furniture' };

export type CollectionProgress = {
  kind: 'set' | 'extras';
  label: string;
  have: number;
  total: number;
  grew: boolean;
  to?: Rarity;
};

const NOUN: Record<WardrobeSlot, string> = {
  skin: 'skins',
  hat: 'hats',
  body: 'body items',
  hand_item: 'held items',
  container: 'packs',
};

export function useCollectionProgress(prize: Prize | null, copies: number | undefined, active: boolean): CollectionProgress | null {
  const furniture = prize?.kind === 'furniture';
  const clothing = !!prize && !furniture && prize.kind !== 'background' && prize.slot !== 'container';
  const { data } = useInventory(active && clothing);
  const room = useRoomCounts(active && furniture);
  const modifiers = useTradeConfig(active && (copies ?? 0) > 1);

  return useMemo(() => {
    if (!prize || !active) return null;
    const counts: Record<string, number> = (furniture ? room?.counts : data?.wardrobe?.inventory) ?? {};
    const shelf: { id: string; rarity: Rarity }[] = furniture
      ? (room?.catalog ?? []).filter(isTradeableFurniture)
      : clothing
        ? (data?.catalog ?? []).filter(({ slot }) => slot !== 'container')
        : [];
    if (!shelf.some(({ id }) => id === prize.id)) return null;
    const duplicate = (copies ?? 0) > 1;
    const recipe = duplicate ? recipeFor(modifiers, prize.rarity) : null;
    if (recipe) {
      const extras = shelf.reduce(
        (sum, { id, rarity }) => (rarity !== prize.rarity || id === prize.id ? sum : sum + sparesOf(counts[id] ?? 0)),
        sparesOf(copies ?? 0),
      );
      return {
        kind: 'extras',
        label: extras >= recipe.itemCount ? 'Ready to trade up' : `Extras for ${recipe.to === 'epic' ? 'an' : 'a'} ${RARITY_CONFIG[recipe.to].label}`,
        have: Math.min(extras, recipe.itemCount),
        total: recipe.itemCount,
        grew: extras <= recipe.itemCount,
        to: recipe.to,
      };
    }
    const peers = furniture
      ? shelf.filter(({ rarity }) => rarity === prize.rarity)
      : (data?.catalog ?? []).filter(({ slot, rarity }) => slot === prize.slot && rarity === prize.rarity);
    return {
      kind: 'set',
      label: `${RARITY_CONFIG[prize.rarity].label} ${furniture ? 'furniture' : NOUN[prize.slot]}`,
      have: peers.filter(({ id }) => id === prize.id || (counts[id] ?? 0) > 0).length,
      total: peers.length,
      grew: !duplicate,
    };
  }, [active, clothing, copies, data, furniture, modifiers, prize, room]);
}
