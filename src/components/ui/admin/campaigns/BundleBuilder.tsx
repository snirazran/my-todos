'use client';

import { useState } from 'react';
import { Check, Clock3 } from 'lucide-react';
import { describeBundle } from '@/lib/campaigns/bundles';
import { paidGrants } from '@/lib/campaigns/offerContents';
import type { CampaignElement, CampaignPayload } from '@/lib/campaigns/types';
import type { CampaignRow } from './types';
import { OfferContents } from './OfferContents';
import { StoreProductPicker, type OfferEnv } from './StoreProductPicker';
import { Field, NumberInput, Select, TextInput } from './primitives';

export function previewBundles(
  elements: CampaignElement[],
  env: Pick<OfferEnv, 'products' | 'rewardCatalog'>,
): NonNullable<CampaignPayload['bundles']> {
  const items = env.rewardCatalog.filter((entry) => entry.kind === 'item');
  const bundles: NonNullable<CampaignPayload['bundles']> = {};
  for (const element of elements) {
    if (element.action !== 'buy_product') continue;
    const product = env.products.find((row) => row.ref === element.productId);
    if (product?.kind !== 'consumable' || product.source !== 'registered') continue;
    const bundle = describeBundle(
      product.contents === 'campaign' ? paidGrants(element.reward) : product.grants,
      items,
    );
    if (bundle) bundles[element.id] = bundle;
  }
  return bundles;
}

export function BundleBuilder({ draft, env, patch, bundles }: {
  draft: CampaignRow; env: OfferEnv; patch: (changes: Partial<CampaignRow>) => void;
  bundles: NonNullable<CampaignPayload['bundles']>;
}) {
  const buttons = draft.canvas.elements.filter((e) => e.action === 'buy_product');
  const timer = draft.canvas.elements.find((e) => e.type === 'timer');
  const update = (id: string, change: Partial<CampaignElement>) =>
    patch({ canvas: { ...draft.canvas, elements: draft.canvas.elements.map((e) => e.id === id ? { ...e, ...change } : e) } });
  const choice = buttons.length === 2;
  return (
    <div className="mx-auto max-w-3xl space-y-4 py-2">
      <Field label="Offer headline">
        <TextInput value={draft.copy.headline} maxLength={56} onChange={(headline) => patch({ copy: { ...draft.copy, headline } })} />
      </Field>
      <p className="text-sm text-muted-foreground">{choice ? 'Pick two different products. Each side needs' : 'Pick one product. It needs'} flies and one cosmetic.</p>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
      {buttons.map((button, i) => {
        const ref = button.productId || '';
        const duplicate = i === 1 && ref && ref === buttons[0].productId;
        return (
          <div key={button.id} className="min-w-0 space-y-2 rounded-xl border border-border p-3">
            <h4 className="flex items-center gap-2 text-sm font-black">
              {button.label}
              {bundles[button.id] && !duplicate && <Check className="size-4 text-primary" aria-label="Configured" />}
            </h4>
            <StoreProductPicker value={ref} env={env} allowShop={false}
              onChange={(productId) => update(button.id, { productId })} />
            <OfferContents exact productId={ref} reward={button.reward} env={env}
              onChange={(reward) => update(button.id, { reward })} />
            {duplicate ? <p role="alert" className="text-sm font-bold text-destructive">Pick a different product for this side.</p> :
              ref && !env.loading && !bundles[button.id] && <p role="alert" className="text-sm font-bold text-destructive">Add flies and exactly one available cosmetic, quantity 1.</p>}
          </div>
        );
      })}
      </div>
      {choice && <Field label="Recommended bundle">
        <Select value={String(draft.offer.recommended ?? -1)} options={[
          { value: '-1', label: 'Neither' }, { value: '0', label: 'Recommend left' }, { value: '1', label: 'Recommend right' },
        ]} onChange={(n) => patch({ offer: { ...draft.offer, recommended: Number(n) } })} />
      </Field>}
      {timer && <div className="space-y-3 border-t border-border pt-4">
        <h3 className="flex items-center gap-2 font-black"><Clock3 className="size-4" /> Offer window</h3>
        <CountdownFields timer={timer} draft={draft} patch={patch} update={update} />
      </div>}
    </div>
  );
}

export const toLocalInput = (value: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  // datetime-local wants wall-clock time; an ISO slice would show UTC and
  // quietly shift every schedule by the timezone offset.
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export function CountdownFields({ timer, draft, patch, update }: {
  timer: CampaignElement;
  draft: CampaignRow;
  patch: (changes: Partial<CampaignRow>) => void;
  update: (id: string, change: Partial<CampaignElement>) => void;
}) {
  const hours = [24, 48, 72];
  const [custom, setCustom] = useState(false);
  const minutes = timer.timerMinutes ?? 30;
  const showCustom = custom || !hours.includes(minutes / 60);
  return (
    <div className="space-y-3">
        <Field label="Countdown">
          <Select value={timer.timerMode || 'per_user'} options={[
            { value: 'per_user', label: 'Starts at first view' }, { value: 'schedule', label: 'Ends at the scheduled time' },
          ]} onChange={(timerMode) => update(timer.id, { timerMode })} />
        </Field>
      {timer.timerMode === 'schedule' ? (
        <Field label="Ends in your local time">
          <input type="datetime-local" className="h-10 w-full min-w-0 rounded-xl bg-muted px-3 text-sm"
            value={toLocalInput(draft.endAt)}
            onChange={(e) => patch({ endAt: e.target.value ? new Date(e.target.value).toISOString() : null })} />
        </Field>
      ) : (
        <>
          <Field label="Duration">
            <div className="flex flex-wrap items-center gap-1">
              {[...hours, 0].map((value) => (
                <button key={value} type="button" aria-pressed={value ? !showCustom && minutes === value * 60 : showCustom}
                  className="flex-1 rounded-lg bg-muted px-2 py-2.5 text-xs font-bold aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  onClick={() => {
                    setCustom(!value);
                    if (value) update(timer.id, { timerMinutes: value * 60 });
                  }}>{value ? value + 'h' : 'Custom'}</button>
              ))}
              {showCustom && <div className="mt-1 w-full">
                <NumberInput min={1} max={43200} value={timer.timerMinutes} suffix="min"
                  onChange={(timerMinutes) => update(timer.id, { timerMinutes })} />
              </div>}
            </div>
          </Field>
          <details open={!!draft.caps.repeatAfterDays}>
            <summary className="cursor-pointer text-xs font-bold text-muted-foreground">Repeat after expiry</summary>
            <Field label="Days between rounds" hint="0 keeps the offer closed.">
              <NumberInput min={0} value={draft.caps.repeatAfterDays ?? 0} suffix="days"
                onChange={(repeatAfterDays) => patch({ caps: { ...draft.caps, repeatAfterDays } })} />
            </Field>
          </details>
        </>
      )}
    </div>
  );
}
