import type { ItemDef } from '@/lib/skins/catalog';

export function fliesPrize(flies: number): ItemDef {
  return {
    id: 'flies-gift',
    name: `${flies} Flies`,
    rarity: 'uncommon',
    priceFlies: 0,
    slot: 'hand_item',
    riveIndex: 0,
    icon: '',
  };
}
