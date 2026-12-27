'use client';

import React from 'react';
import { PAID_CONTENT_KINDS, paidGrants } from '@/lib/campaigns/offerContents';
import type { CampaignReward } from '@/lib/campaigns/types';
import { RewardEditor } from './RewardEditor';
import type { OfferEnv } from './StoreProductPicker';

export function OfferContents({
  productId,
  reward,
  env,
  exact = false,
  onChange,
}: {
  productId: string;
  reward: CampaignReward | undefined;
  env: OfferEnv;
  exact?: boolean;
  onChange: (reward: CampaignReward) => void;
}) {
  const product = env.products.find((row) => row.ref === productId);
  if (product?.contents !== 'campaign') return null;
  return (
    <RewardEditor
      reward={{ limit: 'once', grants: paidGrants(reward) }}
      catalog={env.rewardCatalog}
      kinds={PAID_CONTENT_KINDS}
      showLimit={false}
      title="The buyer gets"
      emptyText={exact ? 'Nothing yet. Add flies and one cosmetic item.' : 'Nothing yet. Add flies or a cosmetic item.'}
      onChange={onChange}
    />
  );
}
