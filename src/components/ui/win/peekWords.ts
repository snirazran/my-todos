import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import type { Rarity } from '@/lib/skins/catalog';
import type { PeekEntry, PeekItem, PeekPrize } from './prizePeek';

export const BARE = { skin: 0, hat: 0, body: 0, hand_item: 0 };
const PACK_LOOK: Rarity[] = ['common', 'epic', 'legendary'];
export const SLOT_NAME: Record<string, string> = {
  skin: 'skin',
  hat: 'hat',
  body: 'outfit',
  hand_item: 'hand item',
  background: 'background',
  furniture: 'furniture',
  container: 'pack',
};

export const packOf = (prize: PeekPrize) => (prize.kind === 'item' && prize.item.slot === 'container' ? prize.item : null);
export const isWearable = (item: PeekItem) => item.slot in BARE && !item.imageUrl;

export function lookOf(prize: PeekPrize): Rarity {
  const pack = packOf(prize);
  if (pack) return PACK_LOOK[Math.min(2, Math.max(0, pack.riveIndex))];
  if (prize.kind === 'item') return prize.item.rarity;
  if (prize.kind === 'mystery') return prize.rarity;
  return 'uncommon';
}

export function nameOf(prize: PeekPrize) {
  if (prize.kind === 'item') return prize.item.name;
  if (prize.kind === 'flies') return `${prize.amount} ${prize.amount === '1' ? 'fly' : 'flies'}`;
  if (prize.kind === 'lily') return prize.amount > 1 ? `${prize.amount} Lily Pads` : 'Lily Pad';
  if (prize.name) return prize.name;
  const label = RARITY_CONFIG[prize.rarity].label;
  return `${label === 'Epic' || label === 'Uncommon' ? 'An' : 'A'} ${label.toLowerCase()} outfit`;
}

export function titleOf({ status }: PeekEntry) {
  if (status === 'ready') return 'It’s yours!';
  if (status === 'won') return 'You won it!';
  if (status === 'missed') return 'Not this time';
  if (status === 'plus') return 'Plus prize!';
  return 'Win this!';
}
