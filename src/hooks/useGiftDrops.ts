import useSWR from 'swr';
import type { ItemDef, Rarity } from '@/lib/skins/catalog';

export type GiftDrop = {
  itemId: string;
  chance: number;
  kind?: 'item' | 'background' | 'furniture';
  item?: ItemDef & { imageUrl?: string };
};

export type GiftMechanics = {
  luckPerReveal: number;
  softPityLuck: number;
  softPityBonusPoints: number;
  hardPityLuck: number;
  epicPityLuck: number;
  backgroundSharePercent: number;
  newFirstWeight: number;
  wishlistRedirectPercent: number;
  tierBumpEnabled: boolean;
};

export type GiftDrops = {
  gift?: ItemDef;
  drops: GiftDrop[];
  dropMode: 'item' | 'rarity';
  rarityDrops: { rarity: Rarity; chance: number }[];
  mechanics?: GiftMechanics;
};

async function loadDrops(url: string): Promise<GiftDrops> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load the chances');
  return response.json();
}

export function useGiftDrops(giftId: string | null | undefined) {
  return useSWR<GiftDrops>(
    giftId ? `/api/skins/gift-drops?giftId=${encodeURIComponent(giftId)}` : null,
    loadDrops,
    { revalidateOnFocus: false, dedupingInterval: 60_000 },
  );
}
