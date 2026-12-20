'use client';

import { Gift, Timer, X } from 'lucide-react';
import type { CampaignElement, CampaignPayload } from '@/lib/campaigns/types';
import { useTokenFill } from './CampaignTokens';
import { cn } from '@/lib/utils';

function BuyButton({ campaign, button, onBuy }: {
  campaign: CampaignPayload; button: CampaignElement; onBuy: () => void;
}) {
  const fill = useTokenFill(campaign, button);
  const price = fill('{price}');
  const bundle = campaign.bundles?.[button.productId ?? ''];
  return (
    <button type="button" onClick={onBuy} aria-label={bundle ? 'Buy ' + bundle.name + ' bundle for ' + price : 'Choose a product'}
      className="mt-4 min-h-12 w-full break-words rounded-xl bg-[#256c3c] px-2 py-2 text-base font-black text-white shadow-[0_3px_0_#164828] transition hover:bg-[#1d5b30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#164828] active:translate-y-0.5 active:shadow-none">
      {price || 'Set price'}
    </button>
  );
}

export function BundleOffer({ campaign, clock, onActivate, onDismiss }: {
  campaign: CampaignPayload; clock: React.ReactNode;
  onActivate: (element: CampaignElement) => void; onDismiss: () => void;
}) {
  const buttons = campaign.canvas.elements.filter((e) => e.action === 'buy_product');
  const choice = campaign.offer.layout === 'choice';
  return (
    <section className="relative my-auto max-h-full w-full max-w-[420px] overflow-y-auto overscroll-contain rounded-[28px] bg-[#f4f8e9] px-3 pb-5 pt-6 text-center text-[#193d2d] shadow-2xl">
      <button type="button" aria-label="Close offer" onClick={onDismiss}
        className="absolute right-1.5 top-1.5 grid size-11 place-items-center rounded-full hover:bg-[#dceacf]">
        <X className="size-5" strokeWidth={3} />
      </button>
      <h2 className="mx-8 text-balance break-words text-2xl font-black leading-tight tracking-tight">{campaign.copy.headline}</h2>
      <div className="mt-2 flex items-center justify-center gap-1.5 text-sm font-bold tabular-nums text-[#446048]">
        <Timer className="size-4" />{clock}
      </div>
      <div className={cn('mx-auto mt-6 grid gap-2.5', choice ? 'grid-cols-2' : 'max-w-[260px]')}>
        {buttons.map((button, index) => {
          const bundle = campaign.bundles?.[button.productId ?? ''];
          const highlight = choice && campaign.offer.recommended === index;
          return (
            <article key={button.id} className={cn('relative flex min-w-0 flex-col items-center rounded-[20px] border-[3px] px-2 pb-3 pt-5',
              highlight ? 'border-[#efb324] bg-[#fff9df]' : 'border-[#d9e6cf] bg-white')}>
              {highlight && <span className="absolute -top-3 rounded-full bg-[#ffce4d] px-2.5 py-1 text-xs font-black text-[#563c08]">Recommended</span>}
              <div className="grid aspect-square w-4/5 max-w-36 place-items-center">
                {bundle?.art ?
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" src={bundle.art} className="size-full object-contain" /> :
                  <Gift className="size-12 text-[#66975a]" aria-hidden />}
              </div>
              <p className="text-xs font-extrabold capitalize text-[#506949]">{bundle?.rarity || button.label}</p>
              <h3 className="mb-3 max-w-full flex-1 break-words text-base font-black leading-tight">{bundle?.name || 'Choose a product'}</h3>
              <div className="flex flex-wrap items-center justify-center gap-1 text-sm font-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/widgets/Fly.svg" alt="" className="size-5" />
                {bundle ? bundle.flies.toLocaleString() + ' flies' : 'Flies'}
              </div>
              <BuyButton campaign={campaign} button={button} onBuy={() => onActivate(button)} />
            </article>
          );
        })}
      </div>
      <p className="mt-4 text-sm font-bold text-[#496046]">{choice ? 'Choose one. ' : ''}One-time purchase</p>
    </section>
  );
}
