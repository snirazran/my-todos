'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Check, X } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { warmFrogStamps } from '@/lib/frogStampEngine';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { FlyAmount, FlyPriceChip } from '@/components/ui/FlyAmount';
import { TopUpButton } from '@/components/ui/shop/purchase/TopUpButton';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { Icon } from '@/components/ui/Icon';
import { EMOTE_MS, purchaseEmotes } from '@/lib/frogEmotes';
import { celebratePurchase } from '@/lib/purchaseCelebration';
import type { DailyDeal } from '@/lib/skins/dailyDeal';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { CLOSET_TONE } from '@/components/ui/skins/DressingRoom';
import { rarityRank, type ItemDef, type WardrobeSlot } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';

export type ShopLook = {
  items: ItemDef[];
  indices: Partial<Record<WardrobeSlot, number>>;
  change: (items: ItemDef[] | null) => void;
  buy: (look: { itemId: string; price: number }[]) => Promise<void>;
  active: boolean;
};

export function ShopTryOn({ look, onView, deals, inventory, isPremium, isGuest, balance, onGetFlies, onPlus }: {
  look: ShopLook;
  onView: (item: ItemDef) => void;
  inventory: Record<string, number>;
  deals: DailyDeal[];
  isPremium: boolean;
  isGuest: boolean;
  balance?: number;
  onGetFlies: (total: number) => void;
  onPlus: (item: ItemDef) => void;
}) {
  const { items, indices } = look;
  const current = items[items.length - 1];
  const [review, setReview] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const frogRef = useRef<FrogHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lines = items.map(item => {
    const deal = deals.find(d => d.itemId === item.id);
    return { item, owned: inventory[item.id] > 0, locked: !!deal?.plusOnly && !isPremium,
      price: deal?.onSale ? deal.dealPrice : item.priceFlies ?? 0 };
  });
  const toBuy = lines.filter(line => !line.owned);
  const locked = toBuy.find(line => line.locked);
  const total = toBuy.reduce((sum, line) => sum + line.price, 0);
  const short = total > (balance ?? 0);
  const bundle = !isGuest && items.length > 1 && toBuy.length > 0;
  useEffect(() => {
    if (bundle) return warmFrogStamps([indices], Math.ceil(144 * riveDevicePixelRatio()));
  }, [bundle, indices]);

  const confirm = async () => {
    if (pending || !toBuy.length) return;
    if (locked || short) {
      setReview(false);
      if (locked) onPlus(locked.item);
      else onGetFlies(total);
      return;
    }
    setPending(true);
    setError('');
    try {
      await look.buy(toBuy.map(({ item, price }) => ({ itemId: item.id, price })));
      setReview(false);
      const best = toBuy.map(({ item }) => item).sort((a, b) => rarityRank[b.rarity] - rarityRank[a.rarity])[0];
      const [first, encore] = purchaseEmotes(best.rarity, true);
      celebratePurchase({ id: best.id, name: best.name, rarity: best.rarity }, stageRef.current);
      frogRef.current?.fireEmote(first);
      window.setTimeout(() => frogRef.current?.fireEmote(encore), EMOTE_MS[first] + 200);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not buy this look.');
    } finally {
      setPending(false);
    }
  };
  return (
    <section aria-label="Outfit preview"
      className="grid min-h-[160px] grid-cols-[44%_1fr] items-center gap-3 narrow:gap-2 short:min-h-[136px] md:grid-cols-[1fr_1fr] md:gap-6 lg:grid-cols-1 lg:gap-4">
      <div ref={stageRef} className="relative flex h-full min-w-0 items-center justify-center overflow-hidden rounded-[20px] bg-[#cbe6c6] lg:h-[244px]">
        {/* Keep the shop window behind the frog while the shelves scroll. */}
        <div aria-hidden className="absolute inset-0 bg-[url('/shop/shop-interior.webp?v=3')] bg-cover bg-[center_80%] dark:brightness-75" />
        <span aria-hidden className="absolute bottom-[9%] h-[10%] w-3/4 max-w-32 rounded-[50%] bg-[#683d19]/40 blur-[2px]" />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center short:scale-[0.8] [@media(max-width:350px)]:scale-[0.78] lg:scale-[1.48]">
          <Frog ref={frogRef} indices={indices} visualOffsetY={5} width={180} height={203} oversample={1.5} className="shrink-0" />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2 short:gap-1 lg:gap-3">
        {current ? (
          <>
            <h2 className="line-clamp-2 text-[16px] font-black leading-tight tracking-tight narrow:text-sm" aria-live="polite">
              {items.length > 1 ? `Your look · ${items.length} pieces` : current.name}
            </h2>
            <div className="flex h-11 items-center gap-1.5 narrow:gap-1">
              {items.map((item) => (
                <button type="button" key={item.id} onClick={() => onView(item)}
                  aria-label={`View ${item.name}`}
                  className={cn('relative aspect-square w-11 min-w-0 rounded-xl active:scale-95', CLOSET_TONE[item.rarity],
                    current.id === item.id && 'ring-2 ring-inset ring-primary')}>
                  <span className="absolute inset-1"><ItemArt item={item} /></span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => {
              if (!bundle) return onView(current);
              setError('');
              setReview(true);
            }}
              className="mb-0.5 flex min-h-10 flex-wrap items-center justify-center gap-1 rounded-[14px] bg-primary px-2 text-sm font-black text-primary-foreground shadow-[0_3px_0_#2c511a] active:translate-y-0.5 active:shadow-none lg:min-h-12">
              {bundle && !locked ? <>Buy look <FlyPriceChip inset amount={total} size={14} /></> :
                <>{bundle ? 'Review look' : 'View item'} <ChevronRight size={16} strokeWidth={3} /></>}
            </button>
          </>
        ) : (
          <>
            <h2 className="text-lg font-black leading-tight tracking-tight narrow:text-base">Try on a look</h2>
            <p className="text-[13px] font-semibold leading-snug text-muted-foreground">Tap a piece to try it on. Tap again to take it off.</p>
          </>
        )}
      </div>
      <BaseSheet open={review && !!current} onOpenChange={(next) => { if (!pending) setReview(next); }}
        className="max-h-[92dvh] max-w-md bg-[#edf5e7] dark:bg-[#213426]" showClose={!pending} closeAriaLabel="Close look review">
        {({ bindScroll }) => (
          <div ref={bindScroll} className="overflow-y-auto">
            <div className="flex min-h-28 items-center gap-3 px-5 pr-12 sm:pt-4 narrow:gap-1 narrow:pl-2">
              <div className="pointer-events-none relative flex h-[116px] w-[120px] shrink-0 items-center justify-center narrow:w-[92px]">
                <span aria-hidden className="absolute bottom-2 h-4 w-4/5 rounded-[50%] bg-primary/20" />
                <FrogSnapshot indices={indices} visualOffsetY={3} width={128} height={144} className="shrink-0 narrow:scale-90" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-black leading-tight tracking-tight narrow:text-lg">Review your look</h2>
                <p className="mt-1 text-sm font-bold text-primary narrow:text-xs">
                  {toBuy.length ? `${toBuy.length} new ${toBuy.length === 1 ? 'piece' : 'pieces'}` : 'All yours'}
                  {lines.length > toBuy.length && !!toBuy.length && ` · ${lines.length - toBuy.length} owned`}
                </p>
              </div>
            </div>
            <div className="rounded-t-[24px] bg-card px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-1 narrow:px-3">
            <ul className="divide-y divide-border/70">
              {lines.map(({ item, price, owned, locked }) => (
                <li key={item.id} className="flex items-center gap-2 py-2.5 text-sm font-black narrow:text-[13px]">
                  <span className={cn('relative size-14 shrink-0 rounded-2xl narrow:size-12', CLOSET_TONE[item.rarity])}><ItemArt item={item} /></span>
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-1 break-words leading-tight">
                    {item.name}
                    {locked && !owned && <span className="inline-flex items-center gap-1 rounded-lg bg-[#fff0bf] px-1.5 py-0.5 text-xs text-[#734700]"><Icon name="frogPlus" className="size-5" />Plus only</span>}
                    {!owned && price < (item.priceFlies ?? 0) && <span className="text-xs text-primary">Plus discount</span>}
                  </span>
                  {owned ? <span className="flex items-center gap-1 text-primary"><Check size={16} />Owned</span>
                    : <FlyAmount amount={price} size={15} />}
                  <button type="button" disabled={pending} aria-label={`Remove ${item.name}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                    onClick={() => {
                      setError('');
                      if (items.length === 1) setReview(false);
                      look.change(items.filter(piece => piece.id !== item.id));
                    }}><span className="grid size-8 place-items-center rounded-full bg-muted"><X size={16} strokeWidth={2.75} /></span></button>
                </li>
              ))}
            </ul>
            <div className="mb-3 flex items-center justify-between gap-2 border-t border-dashed border-border py-3">
              <span className="flex flex-col gap-1 pl-1 text-xs font-bold text-muted-foreground">Balance <FlyAmount amount={balance ?? 0} className="ml-1 text-foreground" /></span>
              <span className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 font-black text-primary narrow:text-sm">{locked ? 'With Plus' : 'Total'} <FlyAmount amount={total} size={17} /></span>
            </div>
            {error && <p role="alert" className="mb-3 text-sm font-bold text-destructive">{error}</p>}
            {short && !locked && !pending ? (
              <TopUpButton amount={total - (balance ?? 0)} price={total} reward="to bring the look home" onClick={() => void confirm()} />
            ) : locked && toBuy.length ? (
              <PlusButton busy={pending} onClick={() => void confirm()} title="See Plus options" />
            ) : <button type="button" disabled={pending} onClick={() => toBuy.length ? void confirm() : setReview(false)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-base font-black text-primary-foreground shadow-[0_3px_0_#2c511a] active:translate-y-0.5 active:shadow-none disabled:opacity-70">
              {pending ? 'Adding to closet…' : !toBuy.length ? 'Done' : <>Confirm purchase <FlyPriceChip inset amount={total} size={16} /></>}
            </button>}
            </div>
          </div>
        )}
      </BaseSheet>
    </section>
  );
}
