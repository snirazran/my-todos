'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Check } from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { FlyAmount, FlyPriceChip } from '@/components/ui/FlyAmount';
import { TopUpButton } from '@/components/ui/shop/purchase/TopUpButton';
import { Icon } from '@/components/ui/Icon';
import { PlusUpgradeModal } from '@/components/ui/PlusUpgradeModal';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/lib/uiStore';
import { hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import { patchInventoryFlies } from '@/hooks/useInventory';
import { patchStreakShields, revalidateStreak } from '@/hooks/useLoginStreak';
import {
  buyShields,
  dismissShieldOffer,
  patchShieldView,
  useShields,
  type ShieldSheetContext,
} from '@/hooks/useShields';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { lilyPadDate, lilyPadQuote } from '@/lib/shields/display';
import type { ShieldOffer } from '@/lib/shields/types';

const primary = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#447d3f] px-3 py-2 text-base font-black text-white shadow-[0_4px_0_#2c511a] transition-transform active:translate-y-1 active:shadow-none disabled:opacity-60';

export function ShieldSheet({
  open,
  onOpenChange,
  offer,
  context = 'streak',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  offer: ShieldOffer | null;
  context?: ShieldSheetContext;
}) {
  const { shields, flyBalance, error: loadError, refresh } = useShields(open);
  const [selected, setSelected] = useState<1 | 2>(1);
  const [purchased, setPurchased] = useState<1 | 2 | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plusOpen, setPlusOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const openFlyShop = useUIStore((s) => s.openFlyShop);
  const flyShopOpen = useUIStore((s) => s.isFlyShopOpen);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    trackAnalyticsEvent('shield_sheet_opened', {
      reason: offer?.reason ?? 'manual', source: context,
      system: offer?.system ?? 'login', at_stake: offer?.atStake ?? 0,
    });
  }, [open, offer, context]);

  const nestedShop = flyShopOpen || plusOpen;
  const wasShopping = useRef(false);
  useEffect(() => {
    if (open && wasShopping.current && !nestedShop) {
      void refresh();
      revalidateStreak();
    }
    wasShopping.current = nestedShop;
  }, [open, nestedShop, refresh]);

  const close = () => {
    if (pending.current || flyShopOpen || plusOpen) return;
    if (offer && !purchased) void dismissShieldOffer().catch(() => {});
    setError(null);
    setSelected(1);
    setPurchased(null);
    onOpenChange(false);
  };

  useEffect(() => {
    if (!open || flyShopOpen || plusOpen) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      close();
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  });

  const quote = shields && lilyPadQuote(shields, flyBalance, selected);
  const cooldown = shields?.cooldowns.login;
  const full = quote?.room === 0;
  const buy = async () => {
    if (!shields?.isActive || !quote?.room || pending.current || purchased) return;
    const { price, quantity, shortfall } = quote;
    if (shortfall) {
      openFlyShop(shortfall, undefined, { name: quantity === 1 ? 'Lily Pad' : 'Two Lily Pads', price });
      return;
    }
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      const { ok, payload } = await buyShields(quantity, price, shields.count);
      if (!ok || !payload.shields || typeof payload.flyBalance !== 'number') {
        setError(payload.error ?? 'Couldn’t confirm the purchase. Check your balance.');
        void refresh();
        return;
      }
      setPurchased(quantity);
      patchShieldView(payload.shields, payload.flyBalance);
      patchStreakShields(payload.shields.count, payload.shields.cap);
      patchInventoryFlies(payload.flyBalance);
    } catch {
      setError('Lost the connection. Check your balance before trying again.');
      void refresh();
      revalidateStreak();
      return;
    } finally {
      pending.current = false;
      setBusy(false);
    }
    trackAnalyticsEvent('shield_purchased', {
      quantity, reason: offer?.reason ?? 'manual', source: context, fly_amount: price,
    });
    hapticSuccess();
    playSuccess();
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!reduceMotion && rect) {
      confetti({
        particleCount: 48, spread: 65, startVelocity: 30,
        origin: { x: (rect.left + rect.width / 2) / window.innerWidth, y: rect.top / window.innerHeight },
        zIndex: 99999, colors: ['#6FBF5F', '#447d3f', '#F7A8C8'],
      });
    }
  };

  return (
    <BaseSheet
      open={open}
      onOpenChange={(value) => { if (!value) close(); }}
      className="max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] select-none sm:max-w-[410px]"
      zIndex={1420}
      closeAriaLabel="Close Lily Pads"
      closeButtonClassName="size-11"
      hideHandle
    >
      {({ bindScroll }) => (
        <div ref={bindScroll} role="dialog" aria-modal="true" aria-labelledby="pad-title"
          className="no-scrollbar min-h-0 overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:pb-6">
          <div className="relative isolate grid h-[clamp(7.5rem,21dvh,11rem)] place-items-center overflow-hidden bg-gradient-to-b from-[#d6f5e6] to-[#a7e4db] dark:from-[#173d36] dark:to-[#24615b]">
            <span aria-hidden className="absolute top-3 h-1.5 w-12 rounded-full bg-foreground/15 sm:hidden" />
            <div className="relative mt-2 grid size-[clamp(5.5rem,16dvh,8.25rem)] place-items-center">
              <span aria-hidden className="absolute bottom-[12%] -z-10 h-[30%] w-[155%] rounded-[50%] border-2 border-white/60 outline outline-2 outline-offset-[7px] outline-white/30" />
              <Icon name="lilyPad" className="size-full drop-shadow-[0_6px_3px_rgba(21,77,52,0.24)]" />
              {purchased && (
                <span className="absolute bottom-2 right-0 grid size-8 place-items-center rounded-full bg-[#397137] text-white ring-[3px] ring-card">
                  <Check size={18} strokeWidth={4} />
                </span>
              )}
            </div>
            <div aria-hidden className="absolute inset-x-0 -bottom-px h-4"><div className="pond-wave bg-card" /></div>
          </div>

          <div className="px-5 text-center sm:px-6">
            <h2 id="pad-title" aria-live="polite" className="mt-2 text-2xl font-black tracking-tight">
              {purchased ? (purchased === 1 ? 'Lily Pad added' : 'Two Lily Pads added')
                : full ? 'Your pond is full' : context === 'refill' ? 'Room for a spare' : 'Lily Pads'}
            </h2>
            {loadError && !purchased ? (
              <div className="mt-3">
                <p role="alert">We couldn’t check your balance.</p>
                <button type="button" onClick={() => void refresh()} className={cn(primary, 'mt-4')}>Try again</button>
              </div>
            ) : !shields || !quote ? (
              <p role="status" className="py-8">Checking the pond…</p>
            ) : !shields.isActive ? (
              <p className="py-6">Lily Pads are unavailable right now.</p>
            ) : (
              <>
                <p className="mx-auto mt-1 max-w-[21rem] text-balance text-sm font-semibold leading-snug text-foreground/75">
                  {purchased
                    ? cooldown ? 'I’ll keep watch until the next save.' : 'I’ll take the next missed day. You take the day off.'
                    : 'Miss one day? A Lily Pad automatically keeps your daily streak going.'}
                </p>
                <p className={cn('mt-2 text-balance text-xs font-bold', cooldown ? 'text-amber-800 dark:text-amber-300' : 'text-foreground/70')}>
                  {cooldown ? `Next save available ${lilyPadDate(cooldown)}. Extra pads don’t shorten the wait.`
                    : shields.rescueCooldownDays > 1 ? `One save every ${shields.rescueCooldownDays} days, even with extra pads.`
                    : 'Covers one missed day at a time.'}
                </p>
                <div className="mt-5 flex items-center justify-between gap-2 text-sm font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="lilyPad" className="size-6" /> {shields.count}/{shields.cap} held
                  </span>
                  <span className="inline-flex items-center gap-1.5" aria-label={`${flyBalance} flies`}>
                    <FlyAmount amount={flyBalance} size={15} />
                  </span>
                </div>
                {!purchased && !full && (
                  <>
                    {quote.pair && (
                      <div role="group" aria-label="Choose quantity" className="mt-3 grid grid-cols-2 gap-2.5">
                        {([1, 2] as const).map((q) => (
                          <button key={q} type="button" aria-pressed={quote.quantity === q} disabled={busy}
                            onClick={() => { setSelected(q); setError(null); }}
                            className={cn('relative flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 pb-4 pt-3 text-sm font-bold transition-colors',
                              quote.quantity === q ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted')}>
                            <span>{q === 1 ? '1 pad' : '2 pads'}</span>
                            <FlyAmount amount={q === 1 ? shields.priceFlies : shields.twoPackPriceFlies} size={14} className="mt-0.5 font-black" />
                            <span className="sr-only">flies</span>
                            {quote.quantity === q && <Check aria-hidden className="absolute right-2 top-2 size-4 text-primary" strokeWidth={3.5} />}
                            {q === 2 && quote.saving > 0 && (
                              <span className="absolute -bottom-3.5 rounded-lg bg-[#ffda71] px-2 py-0.5 text-[11px] font-black text-[#59400d]">
                                Save {quote.saving} flies
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                    {!quote.pair && quote.shortfall > 0 && (
                      <p className="mt-3 text-sm font-bold">One Lily Pad costs {quote.price} flies.</p>
                    )}
                    {error && <p role="alert" className="mt-4 text-sm font-bold text-red-700 dark:text-red-300">{error}</p>}
                    {quote.shortfall && !busy ? (
                      <TopUpButton className="mt-9" amount={quote.shortfall} price={quote.price} disabled={flyShopOpen} onClick={buy}
                        reward={`to protect your streak${quote.quantity === 2 ? ' twice' : ''}`} />
                    ) : <button type="button" ref={buttonRef} disabled={busy || flyShopOpen} onClick={buy} className={cn(primary, 'mt-6')}>
                      {busy ? 'Adding to your pond…'
                        : <>Buy {quote.quantity === 1 ? '1 pad' : '2 pads'} <FlyPriceChip inset amount={quote.price} /><span className="sr-only"> flies</span></>}
                    </button>}
                  </>
                )}
                {!purchased && !shields.isPremium && (shields.capPlus > shields.cap || shields.plusMonthlyGrant > 0) && (
                  <button type="button" disabled={busy} onClick={() => setPlusOpen(true)}
                    className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 text-left text-xs font-bold text-amber-800 dark:text-amber-300">
                    <Icon name="frogPlus" className="size-8 shrink-0" />
                    <span>Plus {[
                      shields.capPlus > shields.cap && `holds ${shields.capPlus} pads`,
                      shields.plusMonthlyGrant > 0 && `adds ${shields.plusMonthlyGrant} each month`,
                    ].filter(Boolean).join(' and ')}</span>
                  </button>
                )}
                {(purchased || full) && <button type="button" onClick={close} className={cn(primary, 'mt-5')}>Done</button>}
              </>
            )}
          </div>
          {plusOpen && <PlusUpgradeModal open onClose={() => setPlusOpen(false)} placement="shield_offer" />}
        </div>
      )}
    </BaseSheet>
  );
}
