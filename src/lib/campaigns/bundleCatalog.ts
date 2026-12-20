import StoreProduct, { storeProductGrants } from '@/lib/models/StoreProduct';
import { getFullCatalog } from '@/lib/skins/getCatalog';
import { describeBundle } from './bundles';
import type { BundleDisplay } from './types';

export async function bundleCatalog(refs: string[]) {
  const bundles: Record<string, BundleDisplay> = {};
  if (!refs.length) return bundles;
  const [items, products] = await Promise.all([
    getFullCatalog(),
    StoreProduct.find({ productId: { $in: refs }, archived: false, kind: 'consumable' }).lean(),
  ]);
  for (const product of products) {
    const bundle = describeBundle(storeProductGrants(product), items);
    if (bundle) bundles[product.productId] = bundle;
  }
  return bundles;
}
