'use client';

import { useTradeConfig } from '@/hooks/useTradeConfig';
import type { Rarity } from '@/lib/skins/catalog';
import { recipeFor } from '@/lib/skins/tradeModifiers';

export function useSpareLine(rarity: Rarity | undefined, copies: number | undefined, active: boolean): string | null {
  const spare = active && (copies ?? 0) > 1;
  const modifiers = useTradeConfig(spare);
  return spare && rarity && recipeFor(modifiers, rarity) ? 'One extra for Trade Up' : null;
}
