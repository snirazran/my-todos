import type { CampaignRewardGrant } from './types';

export type OfferPurchaseRow = {
  id: string;
  email: string;
  optionId: string;
  optionLabel: string;
  productId: string;
  grants: CampaignRewardGrant[];
  revenueUsd: number | null;
  store: string;
  sandbox: boolean;
  transactionId: string;
  purchasedAt: string;
  refundedAt: string | null;
};

export type OfferOptionTotal = {
  optionId: string;
  optionLabel: string;
  grants: CampaignRewardGrant[];
  count: number;
  refunded: number;
  revenueUsd: number;
};

export type OfferPurchasesResponse = {
  purchases: OfferPurchaseRow[];
  totals: OfferOptionTotal[];
  undelivered: OfferPurchaseRow[];
};
