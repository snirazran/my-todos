'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Repeat,
} from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { SendGift } from '@/components/ui/friends/SendGift';
import { giftButton } from '@/components/ui/friends/GiftKit';
import { useGiftMode } from '@/components/ui/friends/GiftMode';
import { CloseButton } from '@/components/ui/CloseButton';
import { FlyAmount, FlyPriceChip } from '@/components/ui/FlyAmount';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { BAR_TONE, CLOSET_TONE } from '@/components/ui/skins/DressingRoom';
import { VariantSwatchButton } from '@/components/ui/skins/VariantSwatch';
import { FittingRack, FittingStage, type FittingRoom } from './FittingRoom';
import { ItemArt } from './ItemArt';
import { hapticSelect } from '@/lib/haptics';
import { PurchaseBurst } from '@/components/ui/skins/PurchaseBurst';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/lib/uiStore';
import { emitCampaignTrigger } from '@/lib/campaigns/orchestrator';
import { celebratePurchase } from '@/lib/purchaseCelebration';
import { useWishlist } from '@/hooks/useWishlist';
import { useTradeConfig } from '@/hooks/useTradeConfig';
import { Icon } from '@/components/ui/Icon';
import type { WishlistKind } from '@/lib/skins/wishlist';
import { isTradeOnlyRarity, type ItemDef, type Rarity } from '@/lib/skins/catalog';

const RARITY: Record<Rarity, { label: string; chip: string }> = {
  common: { label: 'Common', chip: 'bg-muted text-muted-foreground' },
  uncommon: {
    label: 'Uncommon',
    chip: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  rare: { label: 'Rare', chip: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  epic: {
    label: 'Epic',
    chip: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
  legendary: {
    label: 'Legendary',
    chip: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
};

const CARD_SURFACE =
  'bg-popover ring-1 ring-border/80 shadow-[0_3px_0_0_rgba(0,0,0,0.18)]';

export type PurchaseTarget = {
  id: string;
  name: string;
  rarity: Rarity;
  price: number;
  originalPrice?: number;
  slotLabel?: string;
  kind?: WishlistKind;
  inShopToday?: boolean;
  giftKind?: 'item' | 'furniture';
  plusLocked?: boolean;
  plusSale?: { price: number; percent: number };
};

export function PurchaseSheet({
  open,
  onClose,
  target,
  preview,
  fitting,
  balance: liveBalance,
  ownedCount,
  isGuest,
  isPremium = false,
  onBuy,
  onEquip,
  onGoToTrade,
  onUpgrade,
  onUnlockPlus,
  equipLabel = 'Equip now',
  previewWide = false,
  variants,
  onPickVariant,
  wishlist = true,
  repeatable = true,
  error = null,
}: {
  open: boolean;
  onClose: () => void;
  target: PurchaseTarget | null;
  preview: React.ReactNode;
  fitting?: FittingRoom;
  balance: number;
  ownedCount: number;
  isGuest: boolean;
  isPremium?: boolean;
  onBuy: () => Promise<boolean>;
  onEquip: () => Promise<void>;
  onGoToTrade?: () => void;
  onUpgrade?: () => void;
  onUnlockPlus?: () => void;
  equipLabel?: string;
  previewWide?: boolean;
  variants?: { item: ItemDef; owned: boolean }[];
  onPickVariant?: (id: string) => void;
  wishlist?: boolean;
  repeatable?: boolean;
  error?: string | null;
}) {
  const [phase, setPhase] = useState<'confirm' | 'success'>('confirm');
  const [busy, setBusy] = useState(false);
  const [gifting, setGifting] = useState(false);
  const giftMode = useGiftMode();
  const [buying, setBuying] = useState<{ balance: number; ownedCount: number } | null>(null);
  const [balanceRowAtBuy, setBalanceRowAtBuy] = useState(false);
  const [tradeInfoOpen, setTradeInfoOpen] = useState(false);
  const [beforeId, setBeforeId] = useState<string | null>(null);
  const comparing = !!fitting && !fitting.equipped && beforeId === target?.id;
  const primaryRef = useRef<HTMLButtonElement>(null);
  const tileRef = useRef<HTMLDivElement>(null);
  const openFlyShop = useUIStore((s) => s.openFlyShop);
  const {
    has: onWishlist,
    add: addToWishlist,
    remove: removeFromWishlist,
    slots: wishlistSlots,
    isFull: wishlistFull,
    busy: wishlistBusy,
    error: wishlistError,
  } = useWishlist(open && !isGuest && wishlist);
  const modifiers = useTradeConfig(open && !isGuest);
  const plusSlots = modifiers.wishlistSlotsPlus;
  const isPinned = !!target && onWishlist(target.id, target.kind ?? 'item');
  const wishlistLocked = !isPinned && wishlistFull;
  const wishlistUpsell = wishlistLocked && !isPremium && !!onUpgrade;
  const toggleWishlist = async () => {
    if (!target) return;
    if (wishlistUpsell) {
      onUpgrade?.();
      return;
    }
    if (wishlistLocked) return;
    const kind = target.kind ?? 'item';
    if (isPinned) {
      await removeFromWishlist(target.id, kind);
      return;
    }
    const ok = await addToWishlist(target.id, kind);
    if (ok) emitCampaignTrigger('wishlist_pinned');
  };
  const wishlistLabel = (base: string) =>
    wishlistUpsell
      ? `Wishlist full — get ${plusSlots} slots`
      : wishlistLocked
        ? 'Wishlist full'
        : base;
  const wishlistHint = wishlistError
    ? wishlistError
    : wishlistLocked
      ? wishlistUpsell
        ? 'Or free a slot by removing one.'
        : 'Remove one to save this instead.'
      : null;
  const slotsTrailing =
    !isPinned && !wishlistUpsell && wishlistSlots.max > 0
      ? `${wishlistSlots.used}/${wishlistSlots.max}`
      : undefined;

  useEffect(() => {
    if (open) {
      setPhase('confirm');
      setGifting(false);
      setBeforeId(null);
      setBusy(false);
      setBuying(null);
      setTradeInfoOpen(false);
    }
  }, [open, target?.id]);

  const rarity = target ? RARITY[target.rarity] : RARITY.common;
  const price = target?.price ?? 0;
  const balance = buying ? buying.balance : liveBalance;
  const owned = !giftMode && (buying ? buying.ownedCount : ownedCount) > 0;
  const giftable = !isGuest && !!target?.giftKind && !target.plusLocked && price > 0;
  const tradeOnly = !!target && isTradeOnlyRarity(target.rarity) && !target.inShopToday;
  const canAfford = !isGuest && balance >= price;
  const plusLocked = !!target?.plusLocked && !isPremium && !owned && !!onUnlockPlus;
  const plusSale = !owned && !isGuest && !isPremium && onUnlockPlus ? target?.plusSale : undefined;
  const compactOffer = !!fitting || !!plusSale;
  const showGift = phase === 'confirm' && !giftMode && !comparing && giftable;
  const pairActions = showGift && canAfford && !owned && !tradeOnly && !plusSale && !plusLocked &&
    !(fitting?.equipped && fitting.pairsWith);
  const giftAction = showGift && (
    <button type="button" className={cn(giftButton, 'w-full')} disabled={busy}
      aria-label="Buy as a gift" onClick={() => setGifting(true)}>
      <Icon name="closetGifts" className="size-9 shrink-0 rotate-6" />
      {pairActions ? 'Gift' : 'Buy as a gift'}
    </button>
  );
  const shortBy = Math.max(0, price - balance);
  const onDeal = !!target?.originalPrice && target.originalPrice > price;
  const savedPercent = onDeal
    ? Math.round((1 - price / (target?.originalPrice ?? price)) * 100)
    : 0;
  const progress = price > 0 ? Math.min(100, (balance / price) * 100) : 0;
  const showFoil =
    !!target && (target.rarity === 'epic' || target.rarity === 'legendary');
  const showBalance = !fitting && (phase === 'success' ? balanceRowAtBuy : owned);
  const showGoal =
    phase === 'confirm' && !owned && !tradeOnly && !canAfford && !isGuest && !plusLocked;

  useEffect(() => {
    if (!open || !target || isGuest || canAfford || owned || tradeOnly || plusLocked || plusSale) return;
    emitCampaignTrigger('insufficient_flies', { gap: shortBy });
  }, [open, target?.id, isGuest, canAfford, owned, shortBy, tradeOnly, plusLocked, plusSale]);

  const handleBuy = async () => {
    if (busy) return;
    setBusy(true);
    setBuying({ balance: liveBalance, ownedCount });
    setBalanceRowAtBuy(showBalance);
    const ok = await onBuy();
    setBusy(false);
    setBuying(null);
    if (ok && target) {
      celebratePurchase(
        { id: target.id, name: target.name, rarity: target.rarity },
        tileRef.current,
      );
      setPhase('success');
    }
  };

  const handleEquip = async () => {
    if (busy) return;
    setBusy(true);
    await onEquip();
    setBusy(false);
    if (fitting) setPhase('confirm');
    else onClose();
  };

  const getFlies = () =>
    target && openFlyShop(shortBy, undefined, { name: target.name, price });

  const wishlistButton = (label: string, pinnedLabel: string, trailing?: string) => !wishlist || fitting ? null : (
    <WishlistButton
      isPinned={isPinned}
      upsell={wishlistUpsell}
      disabled={wishlistBusy || (wishlistLocked && !wishlistUpsell)}
      onClick={toggleWishlist}
      pinnedLabel={pinnedLabel}
      label={wishlistLabel(label)}
      trailing={trailing}
    />
  );

  const hint = (text: string | null) =>
    text ? (
      <p className="px-4 text-center text-xs font-bold text-muted-foreground">
        {text}
      </p>
    ) : null;

  return (
    <BaseSheet
      open={open && !!target}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
      className="max-h-[92dvh] select-none !border-0 !bg-transparent !shadow-none sm:max-w-[420px]"
      zIndex={1200}
      hideHandle
      showClose={false}
      closeAriaLabel="Close purchase"
    >
      {({ entered, bindScroll, dragControls }) =>
        target ? (
          <div className={cn(
            'flex min-h-0 flex-1 flex-col',
            fitting
              ? 'mx-2.5 mb-[calc(env(safe-area-inset-bottom)+10px)] mt-1 rounded-[28px] bg-popover pb-5 shadow-xl sm:m-1'
              : 'gap-3 px-3 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-1 sm:px-1.5 sm:pb-3',
          )}>
            <div
              className={cn(
                'relative flex min-h-0 flex-col overflow-hidden rounded-[28px] sm:shadow-[0_3px_0_0_rgba(0,0,0,0.18),0_24px_56px_-18px_rgba(0,0,0,0.45)]',
                fitting ? 'rounded-b-none sm:shadow-none' : CARD_SURFACE,
              )}
            >
              <div
                onPointerDown={(e) => dragControls.start(e)}
                className="flex h-7 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing sm:hidden"
              >
                <div className="h-1.5 w-10 rounded-full bg-muted-foreground/25" />
              </div>
              <CloseButton
                onClick={onClose}
                ariaLabel="Close purchase"
                className={cn('hidden sm:flex', fitting && 'right-5 top-5 bg-popover')}
              />

              <div
                ref={bindScroll}
                className={cn('min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 pb-4 pt-px sm:pt-3', fitting && 'px-4 narrow:px-3')}
              >
                <div className="relative">
                <div
                  ref={tileRef}
                  className={cn(
                    'closet-tile relative z-[1] flex w-full shrink-0 items-center justify-center rounded-[22px]',
                    previewWide ? 'aspect-[16/10] overflow-hidden'
                      : fitting ? 'h-[clamp(148px,min(55vw,26dvh),218px)]' : 'h-[min(232px,27dvh)]',
                  )}
                >
                  <div
                    aria-hidden
                    className={cn(
                      'pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden rounded-[22px]',
                      CLOSET_TONE[target.rarity],
                      showFoil && phase === 'confirm' && 'closet-foil',
                      target.rarity === 'legendary' && phase === 'confirm' && 'closet-foil-gold',
                    )}
                  >
                    {phase === 'success' && (
                      <PurchaseBurst rarity={target.rarity} size={320} />
                    )}
                  </div>
                  {fitting ? (
                    <FittingStage
                      room={fitting}
                      comparing={comparing}
                      onCompare={() => {
                        hapticSelect();
                        setBeforeId(comparing ? null : target.id);
                      }}
                      disabled={busy || phase === 'success'}
                      balance={isGuest ? undefined : balance}
                    >
                      {entered && (comparing ? fitting.before : preview)}
                    </FittingStage>
                  ) : (
                    <motion.div
                      key={phase}
                      initial={phase === 'success' ? { scale: 0.9 } : false}
                      animate={
                        phase === 'success' ? { scale: [0.9, 1.06, 1] } : { scale: 1 }
                      }
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      className={cn(
                        'relative flex h-full items-center justify-center',
                        previewWide ? 'w-full' : 'aspect-square',
                      )}
                    >
                      {entered && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.25 }}
                          className={cn('flex h-full w-full items-center justify-center', !previewWide && 'translate-y-[2px]')}
                        >
                          {preview}
                        </motion.div>
                      )}
                    </motion.div>
                  )}

                  <AnimatePresence>
                    {!fitting && phase === 'success' && (
                      <motion.div
                        initial={{ scale: 0, rotate: -25 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 18, delay: 0.08 }}
                        className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#447d3f] text-white shadow-[0_2px_0_0_#2c511a]"
                      >
                        <Check className="h-5 w-5 stroke-[4]" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                </div>

                <div className={cn('pt-3.5', !fitting && 'px-1.5')}>
                  <div className={cn(fitting && 'flex items-center gap-2.5 min-[370px]:gap-3')}>
                    {fitting && (
                      <span aria-hidden className={cn('relative h-14 w-14 shrink-0 rounded-2xl', CLOSET_TONE[target.rarity])}>
                        <ItemArt key={target.id} item={fitting.item} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1" aria-live="polite" aria-atomic>
                      <motion.h2
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, delay: 0.05 }}
                        className="text-balance text-[22px] font-black leading-tight tracking-tight text-foreground"
                      >
                        {target.name}
                      </motion.h2>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className={cn('inline-flex h-6 items-center gap-1.5 rounded-full pl-2 pr-2.5 text-[12.5px] font-black', rarity.chip)}>
                          <span aria-hidden className={cn('h-2 w-2 shrink-0 rounded-full', BAR_TONE[target.rarity])} />
                          {rarity.label}
                        </span>
                        {target.slotLabel && (
                          <span className="inline-flex h-6 items-center rounded-full bg-muted px-2.5 text-[12.5px] font-bold text-muted-foreground">
                            {target.slotLabel}
                          </span>
                        )}
                        {plusLocked && !fitting && (
                          <span className="inline-flex h-6 items-center gap-1 rounded-full bg-[#f5c84c]/25 pl-1 pr-2.5 text-[12.5px] font-black text-[#7a5410] dark:bg-[#f5c84c]/15 dark:text-[#fde68a]">
                            <Icon name="frogPlus" className="h-5 w-5" />
                            Plus pick
                          </span>
                        )}
                        {phase === 'success' && (
                          <span className="yours-seal flex items-center gap-1 rounded-full bg-[#447d3f] px-2.5 py-0.5 text-[12px] font-black text-white">
                            <Check className="h-3 w-3 stroke-[4]" />
                            It&apos;s yours
                          </span>
                        )}
                        {owned && phase === 'confirm' && (
                          <span className="flex items-center gap-1 rounded-full bg-[#447d3f]/10 px-2.5 py-0.5 text-[12px] font-black text-[#3d7a38] dark:text-emerald-400">
                            <Check className="h-3 w-3 stroke-[4]" />
                            {fitting?.equipped ? 'Equipped' : 'Owned'}{ownedCount > 1 ? ` ×${ownedCount}` : ''}
                          </span>
                        )}
                        {!owned && onDeal && (
                          <span className="flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[12px] font-black text-amber-700 dark:text-amber-300">
                            −{savedPercent}%
                            <span className="font-bold tabular-nums line-through decoration-2 opacity-70">
                              {target.originalPrice?.toLocaleString()}
                            </span>
                          </span>
                        )}
                      </div>

                    </div>
                    {!giftMode && fitting && wishlist && !owned && !isGuest && phase === 'confirm' && (
                      <button
                        type="button"
                        aria-label={wishlistLabel(isPinned ? 'Remove from wishlist' : 'Save for later')}
                        aria-pressed={isPinned}
                        disabled={busy || wishlistBusy || (wishlistLocked && !wishlistUpsell)}
                        onClick={toggleWishlist}
                        className={cn(
                          'grid h-11 w-11 shrink-0 place-items-center rounded-2xl border-2 border-border/80 shadow-[0_2px_0_hsl(var(--border))] transition-transform active:scale-95 disabled:opacity-60',
                          isPinned && 'text-rose-500',
                        )}
                      >
                        {wishlistBusy ? <Loader2 className="h-5 w-5 animate-spin" /> :
                          <Heart className="h-[22px] w-[22px]" strokeWidth={2.6} fill={isPinned ? 'currentColor' : 'none'} />}
                      </button>
                    )}
                  </div>
                  {!giftMode && fitting && wishlistLocked && !isGuest && !owned && wishlist && (
                    <p className="mt-2 text-xs font-bold text-muted-foreground">{wishlistLabel('')}</p>
                  )}
                  {variants && variants.length > 1 && (
                    <div role="group" aria-label="Colors" className="mt-3 flex flex-wrap gap-2.5">
                      {variants.map((variant) => (
                        <VariantSwatchButton
                          key={variant.item.id}
                          item={variant.item}
                          selected={variant.item.id === target.id}
                          marked={!giftMode && variant.owned}
                          onSelect={() => {
                            if (busy || variant.item.id === target.id) return;
                            setBeforeId(null);
                            hapticSelect();
                            onPickVariant?.(variant.item.id);
                          }}
                        />
                      ))}
                    </div>
                  )}

                  {phase === 'confirm' && !owned && tradeOnly && (
                    <div className="mt-2.5">
                      <button
                        type="button"
                        onClick={() => setTradeInfoOpen((v) => !v)}
                        className="flex items-center gap-1.5 rounded-full bg-amber-500/15 py-1.5 pl-3 pr-2.5 text-[13px] font-black text-amber-700 transition-colors hover:bg-amber-500/25 dark:text-amber-300"
                      >
                        <Repeat className="h-3.5 w-3.5" strokeWidth={3} />
                        Not sold in the shop
                        <ChevronDown
                          className={cn(
                            'h-3.5 w-3.5 transition-transform duration-200',
                            tradeInfoOpen && 'rotate-180',
                          )}
                          strokeWidth={3}
                        />
                      </button>
                      <AnimatePresence initial={false}>
                        {tradeInfoOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                            className="overflow-hidden"
                          >
                            <p className="pt-2.5 text-[13px] font-medium leading-snug text-muted-foreground">
                              There are two ways to get it: trade up your spare
                              items, or open a gift. Add it to your wishlist and
                              both are likelier to land on this piece.
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>

                {fitting && phase === 'confirm' && (
                  <FittingRack
                    room={fitting}
                    comparing={comparing}
                    disabled={busy}
                    onTryCurrent={() => setBeforeId(null)}
                  />
                )}

                {(showBalance || showGoal) && (
                  <div className="mx-1.5 mt-3.5 h-px bg-border/60" />
                )}

                {showBalance && (
                  <div className="flex items-center gap-2 px-1.5 pt-3 text-[13px] font-bold text-muted-foreground">
                    Balance
                    <FlyAmount
                      size={15}
                      className="font-black text-foreground"
                      amount={<AnimatedNumber value={balance} haptics />}
                    />
                  </div>
                )}

                {showGoal && (
                  <div className="px-1.5 pt-3">
                    <div className="relative h-2.5 overflow-hidden rounded-full bg-foreground/[0.07] shadow-[inset_0_1px_2px_rgba(0,0,0,0.10)]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(5, progress)}%` }}
                        transition={{ duration: 0.75, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-b from-amber-300 to-amber-400"
                      >
                        <span className="absolute inset-x-[3px] top-px h-[35%] rounded-full bg-white/50" />
                      </motion.div>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[13px] font-bold text-muted-foreground">
                      <FlyAmount
                        size={14}
                        className="font-black text-foreground"
                        amount={
                          <>
                            {balance.toLocaleString()}
                            <span className="ml-1 text-muted-foreground">
                              / {price.toLocaleString()}
                            </span>
                          </>
                        }
                      />
                      <span className="tabular-nums">
                        {shortBy.toLocaleString()} to go
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className={cn('flex shrink-0 flex-col gap-3.5', fitting && 'px-4 pt-1 narrow:px-3')}>
              {hint(error)}
              {giftMode && !plusLocked && !comparing ? (
                <PrimaryButton onClick={() => setGifting(true)} busy={busy} disabled={!giftMode.friend || !giftable}>
                  <Icon name="closetGifts" className="size-8 shrink-0" />
                  <span className="truncate">{!giftable ? 'Unavailable as a gift' : !giftMode.friend ? 'Friend unavailable' :
                    'Gift to ' + (giftMode.friend.name || giftMode.friend.frogName)}</span>
                  <FlyPriceChip amount={price} />
                </PrimaryButton>
              ) : comparing ? (
                <PrimaryButton ref={primaryRef} onClick={() => setBeforeId(null)} busy={busy}>
                  Try on {target.name}
                </PrimaryButton>
              ) : phase === 'success' ? (
                <>
                  <PrimaryButton ref={primaryRef} onClick={handleEquip} busy={busy}>
                    {equipLabel}
                  </PrimaryButton>
                  <SecondaryButton onClick={onClose} disabled={busy}>
                    Keep shopping
                  </SecondaryButton>
                </>
              ) : fitting?.equipped && fitting.pairsWith ? (
                <PrimaryButton ref={primaryRef} onClick={onClose} busy={busy}>
                  Keep shopping
                </PrimaryButton>
              ) : owned && tradeOnly ? (
                <PrimaryButton ref={primaryRef} onClick={handleEquip} busy={busy}>
                  {equipLabel}
                </PrimaryButton>
              ) : plusLocked || plusSale ? (
                <>
                  <button
                    ref={primaryRef}
                    type="button"
                    onClick={() => {
                      onClose();
                      onUnlockPlus?.();
                    }}
                    disabled={busy}
                    aria-label={plusSale
                      ? `Explore Plus for ${plusSale.percent}% off ${target.name}, ${plusSale.price} flies instead of ${price}`
                      : fitting ? `Explore Plus to buy ${target.name} for ${price} flies` : `Unlock Plus to buy ${target.name}`}
                    className={cn('plus-upgrade-button plus-club relative flex h-14 w-full touch-manipulation flex-col items-center justify-center rounded-[20px] focus-visible:outline-none short:h-12', plusSale ? 'pl-12 pr-8' : fitting && 'pl-9 pr-1')}
                  >
                    <Icon
                      name="frogPlus"
                      className={cn('plus-cta-frog pointer-events-none absolute drop-shadow-[0_3px_0_rgba(110,76,6,0.35)]',
                        compactOffer ? '-top-1 left-1 h-12 w-12 min-[370px]:left-2 min-[370px]:h-14 min-[370px]:w-14' : '-top-6 left-3 h-16 w-16')}
                    />
                    {plusSale ? (
                      <>
                        <span className="relative flex items-center gap-1.5 text-[17px] font-black leading-tight narrow:text-base">
                          <FlyAmount amount={plusSale.price} size={20} />
                          <span>with Plus</span>
                        </span>
                        <span className="plus-club-sub relative mt-0.5 text-xs font-bold leading-tight">
                          Upgrade to save {plusSale.percent}%
                        </span>
                        <ChevronRight aria-hidden className="absolute right-3 size-5" strokeWidth={3} />
                      </>
                    ) : (
                      <>
                        <span className="relative text-[16px] font-black leading-tight">
                          {fitting ? 'Explore Plus' : 'Get it with Plus'}
                        </span>
                        <span className="plus-club-sub relative mt-0.5 text-[11.5px] font-bold leading-tight">
                          {fitting ? `Members can buy for ${price.toLocaleString()} flies` : 'Every Special pick, every day'}
                        </span>
                      </>
                    )}
                  </button>
                  {plusSale && (
                    <SecondaryButton onClick={canAfford ? handleBuy : getFlies} disabled={busy}>
                      {busy ? <Loader2 className="size-5 animate-spin" /> : canAfford ? (
                        <>Buy for <FlyAmount amount={price} size={16} /></>
                      ) : (
                        <>Get <FlyAmount amount={shortBy} size={16} /> more</>
                      )}
                    </SecondaryButton>
                  )}
                  {wishlistButton('Save for later', 'On your wishlist')}
                  {hint(wishlistHint)}
                </>
              ) : tradeOnly ? (
                <>
                  <PrimaryButton
                    ref={primaryRef}
                    onClick={() => {
                      onClose();
                      onGoToTrade?.();
                    }}
                  >
                    <Repeat className="h-5 w-5" strokeWidth={3} />
                    Trade for it
                  </PrimaryButton>
                  {!isGuest && (
                    <>
                      {wishlistButton('Add to wishlist', 'On your wishlist', slotsTrailing)}
                      {hint(
                        wishlistHint ??
                          (isPinned ? 'Trades now favour this one at its tier.' : null),
                      )}
                    </>
                  )}
                </>
              ) : owned && !repeatable ? (
                <PrimaryButton ref={primaryRef} onClick={handleEquip} busy={busy}>
                  {equipLabel}
                </PrimaryButton>
              ) : owned ? (
                <>
                  <PrimaryButton ref={primaryRef} onClick={handleEquip} busy={busy}>
                    {equipLabel}
                  </PrimaryButton>
                  <SecondaryButton
                    onClick={canAfford ? handleBuy : getFlies}
                    disabled={busy || (isGuest && !canAfford)}
                  >
                    {canAfford ? (
                      <>
                        Buy another
                        <FlyAmount amount={price} size={15} className="text-muted-foreground" />
                      </>
                    ) : isGuest ? (
                      'Not enough flies'
                    ) : (
                      <>
                        Get
                        <FlyAmount amount={shortBy} size={15} />
                        more
                      </>
                    )}
                  </SecondaryButton>
                </>
              ) : canAfford ? (
                <>
                  <div className={cn(pairActions && 'grid grid-cols-[1.35fr_1fr] gap-3')}>
                    <PrimaryButton ref={primaryRef} onClick={handleBuy} busy={busy}>
                      Buy <FlyPriceChip amount={price} size={16} className="px-2.5 py-1 shadow-none" />
                    </PrimaryButton>
                    {pairActions && giftAction}
                  </div>
                  {wishlistButton('Save for later', 'On your wishlist')}
                  {hint(wishlistHint)}
                </>
              ) : isGuest ? (
                <button
                  ref={primaryRef}
                  type="button"
                  disabled
                  className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[22px] bg-muted text-[16px] font-black text-muted-foreground"
                >
                  Sign in to buy
                  <FlyPriceChip
                    amount={price}
                    size={20}
                    className="py-[3px] pl-2 bg-background text-muted-foreground shadow-none"
                  />
                </button>
              ) : (
                <>
                  <PrimaryButton ref={primaryRef} onClick={getFlies}>
                    Get
                    <FlyAmount amount={shortBy} size={17} />
                    more
                  </PrimaryButton>
                  {wishlistButton('Track it instead', 'Tracking this', slotsTrailing)}
                  {wishlist &&
                    hint(
                      wishlistHint ??
                        (isPinned
                          ? 'Pinned to your wishlist — we’ll count it down as you earn.'
                          : 'Pin it and we’ll count it down as you earn.'),
                    )}
                </>
              )}
              {phase === 'confirm' && !comparing && giftable && target.giftKind && (
                <>
                  {!pairActions && giftAction}
                  {gifting && <SendGift friend={giftMode?.friend} target={{ id: target.id, kind: target.giftKind }}
                    onClose={() => setGifting(false)} onDone={() => { setGifting(false); onClose(); giftMode?.exit(); }} />}
                </>
              )}
            </div>
          </div>
        ) : null
      }
    </BaseSheet>
  );
}

function WishlistButton({
  isPinned,
  disabled,
  onClick,
  label,
  pinnedLabel,
  upsell,
  trailing,
}: {
  isPinned: boolean;
  disabled?: boolean;
  onClick: () => void;
  label: string;
  pinnedLabel: string;
  upsell?: boolean;
  trailing?: string;
}) {
  return (
    <SecondaryButton
      onClick={onClick}
      disabled={disabled}
      className={cn(
        isPinned && 'text-[#3d7a38] dark:text-emerald-400',
        upsell && 'text-amber-700 dark:text-amber-300',
      )}
    >
      {isPinned ? (
        <>
          <Heart fill="currentColor" className="h-5 w-5" strokeWidth={2.75} />
          {pinnedLabel}
        </>
      ) : upsell ? (
        <>
          <Icon name="frogPlus" label="Plus" className="h-6 w-6" />
          {label}
        </>
      ) : (
        <>
          <Heart className="h-5 w-5" strokeWidth={2.75} />
          {label}
        </>
      )}
      {trailing && (
        <span className="absolute right-3 rounded-full bg-foreground/[0.07] px-2 py-0.5 text-[11px] font-black tabular-nums text-muted-foreground">
          {trailing}
        </span>
      )}
    </SecondaryButton>
  );
}

const PrimaryButton = React.forwardRef<
  HTMLButtonElement,
  {
    onClick: () => void;
    busy?: boolean;
    disabled?: boolean;
    children: React.ReactNode;
  }
>(function PrimaryButton({ onClick, busy, disabled, children }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={busy || disabled}
      className="flex h-[52px] w-full min-w-0 touch-manipulation items-center justify-center gap-2.5 rounded-2xl bg-[#447d3f] px-3 text-[17px] font-black tracking-tight text-white shadow-[0_4px_0_#294e24] transition-[transform,box-shadow,filter] duration-150 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:translate-y-[3px] active:shadow-[0_1px_0_#294e24] disabled:pointer-events-none disabled:opacity-75 motion-reduce:transition-none short:h-12 narrow:gap-1.5 narrow:px-2 narrow:text-[15px]"
    >
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : children}
    </button>
  );
});

function SecondaryButton({
  onClick,
  disabled,
  className,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'relative flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-card text-[15px] font-black text-foreground shadow-[0_3px_0_0_rgba(15,23,42,0.08)] ring-1 ring-border/70 transition-[transform,box-shadow] duration-150 ease-out active:translate-y-[3px] active:shadow-none disabled:pointer-events-none disabled:opacity-60 short:h-11 short:text-[14px]',
        className,
      )}
    >
      {children}
    </button>
  );
}
