import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import type { BundleDisplay, CampaignRewardGrant } from './types';

type CatalogEntry = { id: string; name: string; rarity: string; slot?: string; riveIndex?: number };

// Only show a guided offer if every grant can be represented accurately.
export function describeBundle(grants: CampaignRewardGrant[], items: CatalogEntry[]): BundleDisplay | undefined {
  const flies = grants.find((g) => g.kind === 'flies');
  const skin = grants.find((g) => g.kind === 'item');
  if (grants.length !== 2 || !flies || flies.amount <= 0 || skin?.amount !== 1) return;
  const item = items.find((entry) => entry.id === skin.id);
  if (!item || item.slot === 'container') return;
  return {
    flies: flies.amount, itemId: item.id, name: item.name, rarity: item.rarity,
    art: ITEM_ART[item.slot + ':' + item.riveIndex],
  };
}
