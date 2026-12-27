'use client';

import React, { useMemo } from 'react';
import useSWR from 'swr';
import { AlertTriangle } from 'lucide-react';
import { describeGrants } from '@/lib/campaigns/offerProducts';
import type { OfferPurchaseRow, OfferPurchasesResponse } from '@/lib/campaigns/offerPurchases';
import type { CampaignRewardGrant } from '@/lib/campaigns/types';
import type { RewardCatalogEntry } from './RewardEditor';

const fetcher = async (url: string): Promise<OfferPurchasesResponse> => {
  const res = await fetch(url, { credentials: 'include' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Could not load purchases');
  return data;
};

const money = (amount: number | null) => (amount == null ? '' : `$${amount.toFixed(2)}`);

export function OfferPurchases({ campaignId, catalog }: { campaignId: string; catalog: RewardCatalogEntry[] }) {
  const { data, error } = useSWR(
    `/api/admin/campaigns/purchases?campaignId=${encodeURIComponent(campaignId)}`,
    fetcher,
    { revalidateOnFocus: false },
  );
  const contents = useMemo(() => {
    const names = new Map(catalog.map((entry) => [`${entry.kind}:${entry.id}`, entry.name]));
    return (grants: CampaignRewardGrant[]) =>
      describeGrants(grants, (grant) => names.get(`${grant.kind}:${grant.id}`)) || 'Nothing recorded';
  }, [catalog]);

  if (error) return <p className="text-[11px] font-bold text-red-500">{error.message}</p>;
  if (!data) return null;
  return (
    <>
      {data.undelivered.length ? (
        <div className="space-y-1.5 rounded-2xl bg-red-500/10 p-3">
          <p className="flex items-center gap-1.5 text-[13px] font-black text-red-500">
            <AlertTriangle className="h-4 w-4" />
            Paid, but nothing was delivered
          </p>
          <p className="text-[11px] font-medium leading-snug">
            No campaign checkout matched these payments. Deliver by hand or refund. The list covers every campaign.
          </p>
          {data.undelivered.map((row) => (
            <PurchaseLine key={row.id} row={row} contents={row.productId} />
          ))}
        </div>
      ) : null}
      {data.purchases.length ? (
        <div className="space-y-2 rounded-2xl bg-muted/40 p-3">
          <p className="text-[12px] font-black uppercase tracking-wide text-muted-foreground">Purchases</p>
          {data.totals.map((total, index) => (
            <div key={`${total.optionId}-${index}`} className="flex items-center gap-2 rounded-xl bg-background px-2.5 py-2 text-[11px] font-bold">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-black">{total.optionLabel || total.optionId}</span>
                <span className="block truncate text-muted-foreground">{contents(total.grants)}</span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                {total.count} sold · {money(total.revenueUsd)}
                {total.refunded ? <span className="block text-red-500">{total.refunded} refunded</span> : null}
              </span>
            </div>
          ))}
          <details>
            <summary className="cursor-pointer text-[11px] font-black text-muted-foreground">
              Latest {data.purchases.length}, with what each person received
            </summary>
            <div className="mt-1.5 space-y-1.5">
              {data.purchases.map((row) => (
                <PurchaseLine key={row.id} row={row} contents={`${row.optionLabel}: ${contents(row.grants)}`} />
              ))}
            </div>
          </details>
        </div>
      ) : null}
    </>
  );
}

function PurchaseLine({ row, contents }: { row: OfferPurchaseRow; contents: string }) {
  return (
    <div className="rounded-lg bg-background px-2.5 py-1.5 text-[11px] font-bold">
      <p className="break-words">{contents}</p>
      <p className="break-words font-medium text-muted-foreground">
        {[
          row.email,
          new Date(row.purchasedAt).toLocaleString(),
          money(row.revenueUsd),
          row.store,
          row.transactionId,
        ].filter(Boolean).join(' · ')}
        {row.sandbox ? <span className="ml-1 text-amber-600 dark:text-amber-400">Sandbox</span> : null}
        {row.refundedAt ? <span className="ml-1 text-red-500">Refunded</span> : null}
      </p>
    </div>
  );
}
