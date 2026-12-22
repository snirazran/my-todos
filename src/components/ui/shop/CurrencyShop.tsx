'use client';

import React, { useEffect, useRef, useState } from 'react';
import useSWR, { mutate as revalidateAll } from 'swr';
import { Check, ChevronDown, ChevronRight, Loader2, Play } from 'lucide-react';
import confetti from 'canvas-confetti';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { cn } from '@/lib/utils';
import { FlyCounter } from '@/components/ui/FlyCounter';
import { Icon } from '@/components/ui/Icon';
import { useUIStore } from '@/lib/uiStore';
import { useInventory, patchInventoryFlies } from '@/hooks/useInventory';
import { creditRewardedAd, rewardedAdFailureMessage, rewardedAdsAvailable, showRewardedAd } from '@/lib/ads';
import { markFliesFlown } from '@/lib/flyEarn';
import { flyFliesToCounter, holdFlyCounter } from '@/lib/flyFlight';
import { useRewardedAdPreload } from '@/hooks/useRewardedAdPreload';
import { hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { getFlyPackPrices, purchaseFlyPack, type FlyPackPrices } from '@/lib/purchases';
import { FLY_PACKS, type FlyPackId } from '@/lib/flyPacks';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { prefetchStoreBundleBytes } from '@/lib/riveLoader';
import { emitCampaignTrigger, markCampaignConverted } from '@/lib/campaigns/orchestrator';
import { BundleArt } from './BundleArt';

const CONFETTI_LAYER = 10040;
const PACK_TONES = [
  'from-slate-100/80 to-slate-50 dark:from-slate-800 dark:to-slate-900',
  'from-lime-100/80 to-emerald-50 dark:from-emerald-950 dark:to-slate-900',
  'from-teal-100/80 to-emerald-50 dark:from-teal-950 dark:to-slate-900',
  'from-sky-100/80 to-sky-50 dark:from-sky-950 dark:to-slate-900',
  'from-orange-100/80 to-amber-50 dark:from-orange-950 dark:to-slate-900',
  'from-amber-100 to-yellow-50 dark:from-amber-950 dark:to-slate-900',
];
// Compare using numeric store prices, never a parsed localized string or the USD reference price.
function bestRate(prices: FlyPackPrices) {
  const priced = FLY_PACKS.flatMap(pack => {
    const quote = prices[pack.id];
    return quote && quote.amount > 0
      ? [{ id: pack.id, rate: quote.amount / pack.amount, currency: quote.currency }]
      : [];
  });
  if (priced.length < 2 || priced.some(p => p.currency !== priced[0].currency)) return;
  priced.sort((a, b) => a.rate - b.rate);
  if (priced[0].rate < priced[1].rate) return priced[0].id;
}
type FreeMode = 'ads' | 'plus' | 'none';
type AdFlyStatus = {
  reward: number;
  cap: number;
  remaining: number;
  cooldownSeconds?: number;
  cooldownLeft?: number;
  available?: boolean;
  isPremium?: boolean;
};
type DeliverFlies = {
  source: Element | null;
  counter: Element | null;
  amount: number;
  balance: number;
  onLanded?: () => void;
};

function deliverFlies({ source, counter, amount, balance, onLanded }: DeliverFlies) {
  const from = source?.getBoundingClientRect();
  const to = counter?.querySelector('[data-fly-counter]');
  if (!from || !to) {
    patchInventoryFlies(balance);
    onLanded?.();
    return;
  }
  const release = holdFlyCounter();
  window.setTimeout(release, 4000);
  markFliesFlown(amount);
  patchInventoryFlies(balance);
  flyFliesToCounter({ from, to, count: amount, onFirstLand: release, onAllLanded: onLanded });
}

type PurchaseStatus = { text: string; tone: 'muted' | 'success' | 'error' };

export function CurrencyShop() {
  const open = useUIStore((s) => s.isFlyShopOpen);
  const setOpen = useUIStore((s) => s.setFlyShopOpen);
  const need = useUIStore((s) => s.flyShopNeed);
  const target = useUIStore((s) => s.flyShopTarget);
  const focusPackId = useUIStore((s) => s.flyShopFocusPackId);
  const { data: inventoryData } = useInventory(open, true);
  const balance = inventoryData?.wardrobe?.flies ?? 0;
  const [startingBalance, setStartingBalance] = useState<number | null>(null);
  if (!open && startingBalance !== null) setStartingBalance(null);
  if (open && startingBalance === null && inventoryData) setStartingBalance(balance);
  const earnedSinceOpen = Math.max(0, balance - (startingBalance ?? balance));
  const remaining = target ? Math.max(0, target.price - balance) : Math.max(0, (need ?? 0) - earnedSinceOpen);
  const [storePrices, setStorePrices] = useState<FlyPackPrices | undefined>();
  const pricesLoading = !storePrices;
  const priceError = !!storePrices && !Object.keys(storePrices).length;
  const [priceAttempt, setPriceAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<PurchaseStatus | null>(null);
  if (!open && status) setStatus(null);
  if (!open && storePrices) setStorePrices(undefined);
  const [heldNeed, setHeldNeed] = useState<number | null>(null);
  if (!open && heldNeed !== null) setHeldNeed(null);
  const openedRef = useRef(false);
  const boughtRef = useRef(false);
  const purchaseInFlight = useRef(false);
  const sessionRef = useRef(0);
  const counterRef = useRef<HTMLDivElement>(null);
  const packRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    sessionRef.current += 1;
    if (open) {
      trackAnalyticsEvent('fly_shop_viewed');
      emitCampaignTrigger('shop_opened');
      boughtRef.current = false;
      openedRef.current = true;
      void prefetchStoreBundleBytes().catch(() => {});
      return;
    }
    if (openedRef.current && !boughtRef.current) emitCampaignTrigger('shop_abandoned');
    openedRef.current = false;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void getFlyPackPrices().then((prices) => {
      if (!cancelled) setStorePrices(prices);
    }).catch(() => {
      if (!cancelled) setStorePrices({});
    });
    return () => { cancelled = true; };
  }, [open, priceAttempt]);

  const buy = async (selected: typeof FLY_PACKS[number]) => {
    if (purchaseInFlight.current || pricesLoading || priceError || !storePrices[selected.id]?.formatted) return;
    purchaseInFlight.current = true;
    const session = sessionRef.current;
    const sameSession = () => session === sessionRef.current;
    setBusy(true);
    setStatus(null);
    try {
      const result = await purchaseFlyPack(selected.id);
      if (result !== 'purchased') return;
      boughtRef.current = true;
      markCampaignConverted();
      emitCampaignTrigger('purchase_completed');
      if (sameSession()) setStatus({text: 'Adding your flies…', tone: 'muted'});
      const deadline = Date.now() + 60000;
      while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        try {
          const res = await fetch(`/api/skins/inventory?view=summary&t=${Date.now()}`, {cache: 'no-store'});
          const payload = await res.json();
          const flies = payload?.wardrobe?.flies;
          if (typeof flies !== 'number' || flies <= balance) continue;
          if (sameSession()) {
            setHeldNeed(remaining);
            deliverFlies({
              source: packRef.current,
              counter: counterRef.current,
              amount: selected.amount,
              balance: flies,
              onLanded: () => {
                if (!target || flies < target.price) {
                  setHeldNeed(null);
                  return;
                }
                window.setTimeout(() => { if (sameSession()) setOpen(false); }, 600);
              },
            });
          } else {
            patchInventoryFlies(flies);
          }
          void revalidateAll(() => true);
          hapticSuccess();
          playSuccess();
          if (sameSession()) {
            setStatus({text: `${selected.amount.toLocaleString()} flies added`, tone: 'success'});
            confetti({particleCount: 50, spread: 65, origin: {y: 0.65}, zIndex: CONFETTI_LAYER, colors: ['#4ade80', '#22c55e', '#fbbf24']});
          }
          return;
        } catch { /* Retry while the store receipt is being credited. */ }
      }
      if (sameSession()) setStatus({text: 'Payment received. Your flies are still processing—no need to buy again.', tone: 'muted'});
    } catch (error) {
      if (sameSession()) setStatus({text: error instanceof Error && error.message.includes('not configured') ? 'This pack is unavailable right now. Please try again later.' : 'Purchase didn’t go through. Please try again.', tone: 'error'});
    } finally {
      purchaseInFlight.current = false;
      setBusy(false);
    }
  };

  return <FlyShopPanel open={open} setOpen={setOpen} target={target} remaining={remaining}
    layoutNeed={heldNeed ?? remaining} balance={inventoryData?.wardrobe?.flies} hasGoal={!!target || !!need} focusPackId={focusPackId}
    storePrices={storePrices} pricesLoading={pricesLoading} priceError={priceError}
    retry={() => { setStorePrices(undefined); setPriceAttempt(attempt => attempt + 1); }}
    counterRef={counterRef} packRef={packRef}
    status={status} clearStatus={() => setStatus(null)}
    busy={busy} buy={buy} />;
}

type PanelProps = {
  open: boolean;
  setOpen: (open: boolean) => void;
  target: { name: string; price: number } | null;
  remaining: number;
  layoutNeed?: number;
  balance?: number;
  hasGoal: boolean;
  focusPackId?: string | null;
  storePrices?: FlyPackPrices;
  pricesLoading?: boolean;
  priceError?: boolean;
  retry?: () => void;
  status?: PurchaseStatus | null;
  clearStatus?: () => void;
  busy?: boolean;
  buy: (pack: typeof FLY_PACKS[number]) => void;
  demo?: boolean;
  counterRef?: React.RefObject<HTMLDivElement | null>;
  packRef?: React.RefObject<HTMLSpanElement | null>;
};

export function FlyShopPanel({
  open, setOpen, target, remaining, layoutNeed = remaining, balance, hasGoal, focusPackId, storePrices = {},
  pricesLoading, priceError, retry, status, clearStatus, busy, buy, demo, counterRef, packRef,
}: PanelProps) {
  const [selectedId, setSelectedId] = useState<FlyPackId | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [freeMode, setFreeMode] = useState<FreeMode>('none');
  const priceFor = (id: FlyPackId) => demo ? 'Demo' : !pricesLoading && !priceError ? storePrices[id]?.formatted : undefined;
  const best = !pricesLoading && !priceError ? bestRate(storePrices) : undefined;
  const availablePacks = FLY_PACKS.filter((pack) => pricesLoading || priceFor(pack.id));
  const suggested = availablePacks.find((pack) => pack.amount >= layoutNeed) ?? availablePacks[availablePacks.length - 1] ?? FLY_PACKS[0];
  const defaultPack = availablePacks.find((pack) => pack.id === focusPackId) ?? suggested;
  const selected = availablePacks.find((pack) => pack.id === selectedId) ?? defaultPack;
  const focused = layoutNeed > 0 && !showAll && availablePacks.length > 0;
  const visiblePacks = focused
    ? [defaultPack, ...availablePacks.filter((pack) => pack.id !== defaultPack.id && pack.amount >= layoutNeed)].slice(0, 2)
    : availablePacks.length ? availablePacks : FLY_PACKS;
  const goalReached = hasGoal && balance !== undefined && remaining === 0;

  if (!open && (selectedId || showAll)) {
    setSelectedId(null);
    setShowAll(false);
  }

  return (
    <BaseSheet open={open} onOpenChange={setOpen} zIndex={1700} backdropClassName="bg-black/50 backdrop-blur-sm"
      className="max-h-[92dvh] bg-background sm:max-h-[90dvh] sm:max-w-xl" closeAriaLabel="Close fly shop">
      {({ bindScroll, entered }) => (
        <>
          <div className="shrink-0 px-4 pb-3 sm:px-6 sm:pt-5">
            <div className="flex items-center justify-between gap-2 pr-10">
              <h2 className="text-[25px] font-black leading-tight tracking-tight narrow:text-xl">Fly shop</h2>
              <div ref={counterRef}>
                <FlyCounter key={balance === undefined ? 'loading' : 'ready'} balance={balance ?? 0} variant="desktop" alwaysCelebrate flyTarget />
              </div>
            </div>
            <p className="mt-1 text-sm font-semibold leading-snug text-muted-foreground narrow:text-xs">
              {goalReached ? 'You have enough flies!' : remaining > 0 ? (
                <><strong className="font-black text-primary">{remaining.toLocaleString()} more flies</strong>
                  {target ? <> for <strong className="text-foreground">{target.name}</strong></> : ' to finish your purchase'}</>
              ) : 'Dress your frog and decorate their room.'}
            </p>
          </div>
          <div ref={bindScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 narrow:px-3 sm:px-6">
            {priceError && (
              <div role="status" className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-muted px-3 py-2 text-xs font-semibold">
                <span>Prices couldn’t load.</span>
                <button type="button" onClick={retry} className="min-h-10 rounded-full px-3 font-black text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Retry</button>
              </div>
            )}
            <fieldset disabled={busy} className="min-w-0">
              <legend className="sr-only">Choose a fly pack</legend>
              <div className={cn('grid gap-x-2.5 gap-y-5 pb-1 pt-3 narrow:gap-x-1.5 sm:gap-x-3',
                visiblePacks.length === 1 ? 'mx-auto max-w-[220px]' : visiblePacks.length <= 2 ? 'grid-cols-2' : 'grid-cols-3')}>
                {visiblePacks.map((pack) => {
                  const index = FLY_PACKS.findIndex((entry) => entry.id === pack.id);
                  const checked = selected.id === pack.id;
                  const covers = layoutNeed > 0 && pack.id === suggested.id && pack.amount >= layoutNeed;
                  const badge = covers ? 'Covers it' : pack.id === best ? 'Best value' : null;
                  const price = priceFor(pack.id);
                  return (
                    <label key={pack.id} className="group relative min-w-0 cursor-pointer">
                      <input type="radio" name="fly-pack" value={pack.id} checked={checked && !!price} disabled={!price}
                        onChange={() => {setSelectedId(pack.id); clearStatus?.();}} className="peer sr-only" />
                      <span ref={checked ? packRef : undefined} className={cn('relative flex h-full flex-col items-center rounded-[20px] border-2 bg-gradient-to-b px-1.5 pb-2 pt-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background peer-disabled:cursor-default narrow:rounded-2xl narrow:px-1',
                        PACK_TONES[index], checked && !priceError ? 'border-primary shadow-[0_3px_0_hsl(var(--primary))]' : 'border-transparent shadow-[0_2px_0_#142b1914] group-hover:border-primary/30')}>
                        {badge && <span className={cn('absolute -top-3 z-10 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-black leading-tight narrow:text-[10px]',
                          covers ? 'bg-[#447d3f] text-white' : 'bg-[#ffd34f] text-[#543200] shadow-[0_2px_0_#d59616]')}>
                          {badge}{!covers && <span className="sr-only">, lowest price per fly</span>}
                        </span>}
                        <BundleArt bundle={index + 1} animate={entered && checked && !priceError}
                          className={cn('w-full', focused ? 'h-32 short:h-24' : 'h-[clamp(58px,calc(25dvh-84px),114px)]')} />
                        <span className="flex flex-wrap items-baseline justify-center gap-x-1 pb-1.5 font-black leading-none">
                          <span className="text-[22px] tabular-nums tracking-tight narrow:text-[18px]">{pack.amount.toLocaleString()}</span>
                          <span className="text-xs font-bold narrow:text-[10px]">flies</span>
                        </span>
                        <span className={cn('mt-auto flex min-h-8 w-full flex-wrap items-center justify-center gap-1 rounded-xl py-1 text-center text-sm font-black leading-tight tabular-nums [overflow-wrap:anywhere] narrow:text-xs',
                          checked && price ? 'bg-primary text-primary-foreground' : 'bg-background/80 text-foreground')}>
                          {checked && price && <Check aria-hidden className="size-4 shrink-0 narrow:size-3" strokeWidth={3.5} />}
                          {price ?? (pricesLoading ? '…' : 'Unavailable')}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {focused && visiblePacks.length < availablePacks.length && (
              <button type="button" onClick={() => setShowAll(true)} className="mx-auto mt-3 flex min-h-10 items-center gap-1 rounded-full px-4 text-xs font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                See all {availablePacks.length} packs <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            )}
            {!demo && <FreeFliesCard open={open} onMode={setFreeMode} counterRef={counterRef} />}
            {freeMode !== 'none' && !remaining && <PlusFliesCard />}
          </div>

          <div className="shrink-0 border-t border-border/60 bg-background px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:px-6">
            <div aria-live="polite" className="mb-2 flex flex-wrap items-center justify-center gap-x-2 text-center text-xs font-bold text-muted-foreground">
              {status && !busy ? <span className={status.tone === 'error' ? 'text-destructive' : 'text-primary'}>{status.text}</span>
                : goalReached ? <span className="text-primary">{target ? <>You have enough for {target.name}</> : 'You have enough flies now'}</span>
                : priceFor(selected.id) && (
                  <>
                    <span>{demo ? 'Demo · No charge' : 'One-time purchase'}</span>
                    {balance !== undefined && <><span aria-hidden>·</span>
                      <span className="font-black tabular-nums text-primary">
                        {remaining > 0 ? selected.amount >= remaining ? `${(selected.amount - remaining).toLocaleString()} flies left after your item`
                          : `Still ${(remaining - selected.amount).toLocaleString()} flies short`
                          : `New balance ${(balance + selected.amount).toLocaleString()}`}
                      </span>
                    </>}
                  </>
                )}
            </div>
            <button type="button" onClick={goalReached ? () => setOpen(false) : () => buy(selected)} disabled={busy || (!goalReached && !priceFor(selected.id))} className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-3 text-base font-black text-primary-foreground shadow-[0_4px_0_0_#2c511a] transition-[transform,opacity] active:translate-y-0.5 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              {busy ? <><Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> {status?.text ?? 'Opening checkout…'}</> : goalReached ? (target ? 'Back to your item' : 'Continue') : priceFor(selected.id) ? <>Get {selected.amount.toLocaleString()} flies <span className="opacity-60">·</span> {priceFor(selected.id)}</> : pricesLoading ? 'Loading prices…' : 'Packs unavailable'}
            </button>
          </div>
        </>
      )}
    </BaseSheet>
  );
}

function PlusFliesCard() {
  const openPremium = useUIStore((s) => s.setPremiumModalOpen);
  return (
    <button type="button" onClick={() => openPremium(true, 'fly_shop_free_flies')} className="plus-upgrade-button plus-club group mb-1 mt-4 flex min-h-[60px] w-full items-center gap-2.5 rounded-[18px] py-2 pl-2 pr-3 text-left">
      <Icon name="frogPlus" className="-my-2 h-14 w-14 shrink-0" />
      <span className="min-w-0 flex-1"><span className="block text-[15px] font-black leading-tight">Earn double on every quest</span><span className="plus-club-sub mt-0.5 block text-xs font-bold">2× flies with Frogress Plus</span></span>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 opacity-70" strokeWidth={3} />
    </button>
  );
}

function FreeFliesCard({
  open,
  onMode,
  counterRef,
}: {
  open: boolean;
  onMode: (mode: FreeMode) => void;
  counterRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const fliesRef = useRef<HTMLSpanElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const available = rewardedAdsAvailable();

  useRewardedAdPreload('daily_flies', open && available);

  const { data, mutate } = useSWR<AdFlyStatus>(
    open ? `/api/rewards/flies?timezone=${encodeURIComponent(timezone)}` : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );

  const [lastCooldown, setLastCooldown] = useState(data?.cooldownLeft);
  const [cooldown, setCooldown] = useState(data?.cooldownLeft ?? 0);
  if (lastCooldown !== data?.cooldownLeft) {
    setLastCooldown(data?.cooldownLeft);
    setCooldown(data?.cooldownLeft ?? 0);
  }

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((left) => Math.max(0, left - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const mode: FreeMode = !data
    ? 'none'
    : data.available === false
      ? 'none'
      : available
        ? 'ads'
        : 'plus';

  useEffect(() => {
    onMode(mode);
  }, [mode, onMode]);

  // Plus pays to not see ads, so the surface is gone rather than merely refused.
  if (data && data.available === false) return null;
  if (!available) return null;

  const remaining = data?.remaining ?? 0;
  const cap = data?.cap ?? 5;
  const reward = data?.reward ?? 10;
  const exhausted = data ? remaining <= 0 : false;
  const waiting = cooldown > 0;

  const handleWatch = async () => {
    if (busy || exhausted || waiting || !data) return;
    setBusy(true);
    setError(null);
    try {
      const result = await showRewardedAd('daily_flies');
      if (result !== 'rewarded') {
        if (result === 'failed') setError(rewardedAdFailureMessage());
        return;
      }
      const res = await fetch('/api/rewards/flies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timezone }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.granted) {
        creditRewardedAd('daily_flies');
        setError('Could not grant flies — try again.');
        mutate();
        return;
      }
      deliverFlies({
        source: fliesRef.current,
        counter: counterRef?.current ?? null,
        amount: payload.reward ?? reward,
        balance: payload.balance,
      });
      mutate(
        {
          reward: payload.reward,
          cap: payload.cap,
          remaining: payload.remaining,
          cooldownSeconds: payload.cooldownSeconds,
          cooldownLeft: payload.cooldownLeft,
          available: true,
        },
        { revalidate: false },
      );
      setCooldown(payload.cooldownLeft ?? 0);
      confetti({
        particleCount: 50,
        spread: 70,
        startVelocity: 32,
        origin: { y: 0.35 },
        zIndex: CONFETTI_LAYER,
        colors: ['#4ade80', '#22c55e', '#bbf7d0'],
      });
      hapticSuccess();
      playSuccess();
    } finally {
      setBusy(false);
    }
  };

  const idle = !busy && !exhausted && !waiting;

  return (
    <div>
      <div className="mb-2 mt-5 flex items-baseline justify-between gap-3 px-1">
        <p className="text-[12px] font-black text-muted-foreground">Free flies</p>
        {!exhausted && (
          <p className="text-[11px] font-bold tabular-nums text-muted-foreground/80">
            {remaining} of {cap} left today
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={handleWatch}
        disabled={busy || exhausted || waiting}
        aria-label={idle ? `Watch an ad for ${reward} flies` : undefined}
        className={cn(
          'group relative flex w-full items-center gap-3 rounded-[22px] py-3 pl-3 pr-3.5 text-left transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          exhausted
            ? 'bg-muted/50'
            : 'bg-gradient-to-b from-amber-100/80 to-amber-50 dark:from-amber-950/70 dark:to-slate-900',
          idle && 'active:scale-[0.985]',
        )}
      >
        <span
          ref={fliesRef}
          aria-hidden
          className={cn(
            'relative h-14 w-14 shrink-0 rounded-full',
            exhausted ? 'grid place-items-center bg-muted' : 'bg-white/80 dark:bg-white/10',
          )}
        >
          {exhausted ? (
            <Check className="h-6 w-6 text-muted-foreground" strokeWidth={3} />
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/widgets/Fly.svg" alt="" className="absolute left-[13px] top-[15px] h-[30px] w-[30px] motion-safe:animate-[fly-bob_2.4s_ease-in-out_infinite]" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/widgets/Fly.svg" alt="" className="absolute right-0.5 top-0 h-4 w-4 motion-safe:animate-[fly-bob_2.8s_ease-in-out_0.4s_infinite]" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/widgets/Fly.svg" alt="" className="absolute bottom-1 left-0 h-3.5 w-3.5 motion-safe:animate-[fly-bob_2.6s_ease-in-out_0.9s_infinite]" />
            </>
          )}
        </span>

        <span className="min-w-0 flex-1">
          {exhausted ? (
            <span className="block text-[15px] font-black tracking-tight text-muted-foreground">
              All caught for today
            </span>
          ) : (
            <span className="flex items-baseline gap-1.5 text-foreground">
              <span className="text-[22px] font-black leading-none tabular-nums tracking-tight">{reward}</span>
              <span className="text-[15px] font-black tracking-tight">free flies</span>
            </span>
          )}
          <span className="mt-1 block text-xs font-semibold text-muted-foreground">
            {exhausted
              ? `Your ${cap} free videos refill tomorrow.`
              : waiting
                ? 'Almost ready'
                : 'Watch a short video'}
          </span>
        </span>

        {!exhausted && (
          <span
            aria-hidden
            className={cn(
              'flex h-10 min-w-[84px] shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 text-[14px] font-black transition-[transform,box-shadow] duration-100',
              waiting || busy
                ? 'bg-foreground/10 text-muted-foreground'
                : 'bg-gradient-to-b from-[#fbbf24] to-[#f97316] text-white shadow-[0_3px_0_#c2410c] [text-shadow:0_1px_0_rgba(194,65,12,0.45)] group-active:translate-y-[3px] group-active:shadow-none',
            )}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={3} />
            ) : waiting ? (
              <span className="tabular-nums">{cooldown}s</span>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" fill="currentColor" strokeWidth={0} />
                Watch
              </>
            )}
          </span>
        )}
      </button>
      {error && (
        <p className="mt-2 text-center text-xs font-bold text-destructive">{error}</p>
      )}
    </div>
  );
}
