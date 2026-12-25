import type { BackgroundItem } from '@/hooks/useBackgrounds';
import { FurnitureArt } from '@/components/room/FurnitureDepartment';
import type { FurnitureItem } from '@/lib/room/furniture';
import type { ItemDef, Rarity } from '@/lib/skins/catalog';
import { BackgroundArt, ItemArt } from '../DressingRoom';

export type TradeEntry = {
  key: string;
  id: string;
  kind: 'item' | 'background' | 'furniture';
  rarity: Rarity;
  owned: number;
  name: string;
  item?: ItemDef;
  bg?: BackgroundItem;
  furniture?: FurnitureItem;
};

export type TradePrize = ItemDef & {
  kind?: 'item' | 'background' | 'furniture';
  imageUrl?: string;
  owned?: number;
};

export type Box = { left: number; top: number; width: number; height: number };

export function EntryArt({
  entry,
  faded = false,
}: {
  entry: Pick<TradeEntry, 'item' | 'bg' | 'furniture'>;
  faded?: boolean;
}) {
  if (entry.item) return <ItemArt item={entry.item} faded={faded} />;
  if (entry.bg) return <BackgroundArt bg={entry.bg} />;
  if (entry.furniture) return <FurnitureArt item={entry.furniture} faded={faded} />;
  return null;
}
