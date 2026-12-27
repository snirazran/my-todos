import StoreProduct, { storeProductGrants, type StoreProductDoc } from '@/lib/models/StoreProduct';
import { getFullCatalog } from '@/lib/skins/getCatalog';
import { describeBundle } from './bundles';
import { purchaseButtons, type PurchaseButton, type PurchaseCampaign } from './offerContents';
import type { BundleDisplay, CampaignRewardGrant } from './types';

export type ResolvedOffer = PurchaseButton & {
  delivers: CampaignRewardGrant[];
  reservable: boolean;
  bundle?: BundleDisplay;
  problem?: string;
};

export async function resolveOffers(campaigns: PurchaseCampaign[]): Promise<ResolvedOffer[][]> {
  const buttons = campaigns.map(purchaseButtons);
  const refs = Array.from(new Set(buttons.flat().map((button) => button.ref).filter(Boolean)));
  const [items, products] = refs.length
    ? await Promise.all([
        getFullCatalog(),
        StoreProduct.find({ productId: { $in: refs } }).lean<StoreProductDoc[]>(),
      ])
    : [[], []];
  const byRef = new Map(products.map((product) => [product.productId, product]));
  const itemIds = new Set(items.map((item) => item.id));

  return buttons.map((list, index) =>
    list.map((button) => {
      const product = byRef.get(button.ref);
      const generic = product?.contents === 'campaign';
      const delivers = generic ? button.grants : product ? storeProductGrants(product) : [];
      const bundle =
        product && !product.archived && product.kind === 'consumable'
          ? describeBundle(delivers, items)
          : undefined;
      let problem: string | undefined;
      if (campaigns[index].offer.layout && !bundle) {
        problem = `"${button.label}" needs flies and one available cosmetic item. Check it in Design.`;
      } else if (
        generic &&
        (!delivers.length ||
          delivers.some((grant) => grant.kind === 'item' && !itemIds.has(grant.id ?? '')))
      ) {
        problem = `Choose what "${button.label}" delivers. Its product only sets the price.`;
      }
      return {
        ...button,
        delivers,
        reservable: !!product && product.kind !== 'subscription',
        bundle,
        problem,
      };
    }),
  );
}
