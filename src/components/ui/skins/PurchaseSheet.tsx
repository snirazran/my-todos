'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRightLeft, Check, ChevronLeft, ChevronRight, Clock, Heart, Loader2, Plus, Repeat } from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { SendGift } from '@/components/ui/friends/SendGift';
import { giftButton } from '@/components/ui/friends/GiftKit';
import { useGiftMode } from '@/components/ui/friends/GiftMode';
import { CloseButton } from '@/components/ui/CloseButton';
import { DragScrollRow } from '@/components/ui/DragScrollRow';
import { FlyAmount, FlyBalance, FlyPriceChip } from '@/components/ui/FlyAmount';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Icon } from '@/components/ui/Icon';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { RoomPreview, roomFocusFor } from '@/components/room/RoomPreview';
import { BAR_TONE, CLOSET_TONE } from '@/components/ui/skins/DressingRoom';
import { useCountdown } from '@/components/ui/skins/DailyDealsShelf';
import { PurchaseBurst } from '@/components/ui/skins/PurchaseBurst';
import { VariantSwatchButton } from '@/components/ui/skins/VariantSwatch';
import { PrimaryButton, SecondaryButton } from '@/components/ui/shop/purchase/PurchaseButtons';
import { TopUpButton } from '@/components/ui/shop/purchase/TopUpButton';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { Studio } from '@/components/ui/shop/purchase/Studio';
import styles from '@/components/ui/shop/purchase/Studio.module.css';
import { useWishlistPin } from '@/components/ui/shop/purchase/useWishlistPin';
import { useRoomLook } from '@/hooks/useRoom';
import { preloadFrogFile } from '@/lib/riveLoader';
import { emitCampaignTrigger } from '@/lib/campaigns/orchestrator';
import { playEquip } from '@/lib/catchSounds';
import { EMOTE_MS, pickEmote, purchaseEmotes } from '@/lib/frogEmotes';
import { hapticSelect } from '@/lib/haptics';
import { celebratePurchase } from '@/lib/purchaseCelebration';
import type { RoomLook } from '@/lib/room/catalog';
import { placeFurniture, type FurnitureItem, type FurnitureSpot } from '@/lib/room/furniture';
import { isRoomNight } from '@/lib/room/roomStore';
import { isTradeOnlyRarity, type ItemDef, type Rarity, type WardrobeSlot } from '@/lib/skins/catalog';
import type { WishlistKind } from '@/lib/skins/wishlist';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';

const RARITY: Record<Rarity, { label: string; chip: string }> = {
  common: { label: 'Common', chip: 'bg-muted text-muted-foreground' },
  uncommon: { label: 'Uncommon', chip: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  rare: { label: 'Rare', chip: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  epic: { label: 'Epic', chip: 'bg-violet-500/15 text-violet-700 dark:text-violet-300' },
  legendary: { label: 'Legendary', chip: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
};

const BACKDROP_KEY = 'frogress.shopBackdrop';
const SWIPE_PX = 36;
const FROG_PRELOAD_MS = 1500;

type FrogIndices = Partial<Record<WardrobeSlot, number>>;
type Phase = 'confirm' | 'success' | 'using';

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
  plus?: boolean;
  plusLocked?: boolean;
  plusSale?: { price: number; percent: number };
  leavesAt?: string;
  notInShop?: boolean;
};

export type PurchaseScene =
  | { kind: 'wear'; indices: FrogIndices; before?: FrogIndices; art?: React.ReactNode }
  | { kind: 'room'; look: RoomLook; spot: FurnitureSpot; frogIndices?: FrogIndices; art: React.ReactNode };

export type LookPiece = {
  id: string;
  name: string;
  rarity: Rarity;
  price: number;
  art: React.ReactNode;
  locked?: boolean;
  wear?: { slot: WardrobeSlot; riveIndex: number };
  furniture?: FurnitureItem;
};

export type LookOffer = {
  title: string;
  mode: 'add' | 'browse';
  pieces: LookPiece[];
  set?: { owned: number; total: number } | null;
  onOpen: (piece: LookPiece) => void;
};

export type PurchaseNeighbor = {
  id: string;
  name: string;
  rarity: Rarity;
  plus?: boolean;
  art: React.ReactNode;
  open: () => void;
};

function storedBackdrop() {
  try {
    const value = window.localStorage.getItem(BACKDROP_KEY);
    return value === 'room' || value === 'plain' ? value : null;
  } catch {
    return null;
  }
}

export function PurchaseSheet({
  open,
  onClose,
  target,
  preview,
  scene,
  look,
  neighbors,
  balance: liveBalance,
  ownedCount,
  equipped = false,
  isGuest,
  isPremium = false,
  onBuy,
  onEquip,
  onGoToTrade,
  onUpgrade,
  onUnlockPlus,
  onVisitShop,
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
  preview?: React.ReactNode;
  scene?: PurchaseScene;
  look?: LookOffer;
  neighbors?: { prev?: PurchaseNeighbor; next?: PurchaseNeighbor };
  balance: number;
  ownedCount: number;
  equipped?: boolean;
  isGuest: boolean;
  isPremium?: boolean;
  onBuy: (extras: LookPiece[]) => Promise<boolean>;
  onEquip: (extras: LookPiece[]) => Promise<void>;
  onGoToTrade?: () => void;
  onUpgrade?: () => void;
  onUnlockPlus?: () => void;
  onVisitShop?: () => void;
  equipLabel?: string;
  previewWide?: boolean;
  variants?: { item: ItemDef; owned: boolean }[];
  onPickVariant?: (id: string) => void;
  wishlist?: boolean;
  repeatable?: boolean;
  error?: string | null;
}) {
  const [phase, setPhase] = useState<Phase>('confirm');
  const [busy, setBusy] = useState(false);
  const [gifting, setGifting] = useState(false);
  const [buying, setBuying] = useState<{ balance: number; ownedCount: number } | null>(null);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [won, setWon] = useState<LookPiece[]>([]);
  const [before, setBefore] = useState(false);
  const [backdrop, setBackdrop] = useState<'room' | 'plain' | null>(null);
  const [itemView, setItemView] = useState(false);
  const [night, setNight] = useState(false);
  const [frogIn, setFrogIn] = useState(false);
  const giftMode = useGiftMode();
  const roomLook = useRoomLook();
  const openFlyShop = useUIStore((s) => s.openFlyShop);
  const frogRef = useRef<FrogHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cheerTimer = useRef(0);
  const pin = useWishlistPin({
    target, open: open && !isGuest, enabled: wishlist, isPremium, onUpgrade,
  });

  useEffect(() => {
    if (!open) return;
    setPhase('confirm');
    setGifting(false);
    setBusy(false);
    setBuying(null);
    setBefore(false);
    setExtraIds([]);
    setWon([]);
    setItemView(false);
    return () => window.clearTimeout(cheerTimer.current);
  }, [open, target?.id]);
  useEffect(() => {
    if (!open) return;
    setBackdrop(storedBackdrop());
    setNight(isRoomNight());
  }, [open]);

  const extras = phase === 'confirm'
    ? look?.mode === 'add' ? look.pieces.filter((piece) => extraIds.includes(piece.id)) : []
    : won;
  const price = target?.price ?? 0;
  const balance = buying ? buying.balance : liveBalance;
  const owned = !giftMode && (buying ? buying.ownedCount : ownedCount) > 0;
  const total = (owned ? 0 : price) + extras.reduce((sum, piece) => sum + piece.price, 0);
  const due = extras.length ? total : price;
  const canAfford = !isGuest && balance >= due;
  const shortBy = Math.max(0, due - balance);
  const plusLocked = !!target?.plusLocked && !isPremium && !owned && !!onUnlockPlus;
  const notInShop = !!target?.notInShop && !plusLocked;
  const giftable = !isGuest && !notInShop && !!target?.giftKind && !target.plusLocked && price > 0;
  const tradeOnly = !!target && isTradeOnlyRarity(target.rarity) && !target.inShopToday;
  const plusSale = !owned && !isGuest && !isPremium && onUnlockPlus ? target?.plusSale : undefined;
  const gilded = !!target?.plus || !!target?.plusLocked;
  const onDeal = !!target?.originalPrice && target.originalPrice > price;
  const savedPercent = onDeal ? Math.round((1 - price / (target?.originalPrice ?? price)) * 100) : 0;
  const showGoal = phase === 'confirm' && !notInShop && !owned && !tradeOnly && !canAfford && !isGuest && !plusLocked && !giftMode;
  const showLook = !!look?.pieces.length && !giftMode && !(notInShop && !owned) && !isGuest && !(owned && !equipped && phase === 'confirm');
  const lookComplete = phase !== 'confirm' && !!look?.set && look.set.owned === look.set.total;
  const inRoom = scene?.kind === 'room' ? !itemView : (backdrop ?? (gilded ? 'plain' : 'room')) === 'room';
  useEffect(() => {
    if (open) {
      void preloadFrogFile();
      return;
    }
    const timer = window.setTimeout(() => void preloadFrogFile(), FROG_PRELOAD_MS);
    return () => window.clearTimeout(timer);
  }, [open]);
  useEffect(() => {
    if (!open) setFrogIn(false);
  }, [open]);

  const countdown = useCountdown(open ? target?.leavesAt : undefined);
  const leaves = target?.leavesAt && phase === 'confirm' && !owned ? countdown.split(':') : [];

  useEffect(() => {
    if (!open || !target || isGuest || canAfford || owned || tradeOnly || notInShop || plusLocked || plusSale) return;
    emitCampaignTrigger('insufficient_flies', { gap: shortBy });
  }, [open, target?.id, isGuest, canAfford, owned, shortBy, tradeOnly, notInShop, plusLocked, plusSale]);

  const wornKey = `${target?.id}|${extraIds.join()}`;
  useEffect(() => {
    if (open && phase === 'confirm') frogRef.current?.fireEmote(pickEmote('tryOn'), { soft: true });
  }, [open, phase, wornKey]);

  const shortFor = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!open || phase !== 'confirm') {
      shortFor.current = undefined;
      return;
    }
    if (canAfford && shortFor.current === wornKey) frogRef.current?.fireEmote(pickEmote('equip'));
    shortFor.current = canAfford ? undefined : wornKey;
  }, [open, phase, canAfford, wornKey]);

  const dressed = useMemo(() => {
    if (scene?.kind !== 'wear') return undefined;
    if (before) return scene.before ?? scene.indices;
    return {
      ...scene.indices,
      ...Object.fromEntries(extras.flatMap(({ wear }) => (wear ? [[wear.slot, wear.riveIndex]] : []))),
    };
  }, [scene, before, extras]);
  const furnished = useMemo(
    () => scene?.kind === 'room'
      ? extras.reduce((next, { furniture }) => (furniture ? placeFurniture(next, furniture) : next), scene.look)
      : roomLook,
    [scene, extras, roomLook],
  );

  const stageSpot = useMemo(
    () => scene?.kind === 'room'
      ? roomFocusFor(scene.spot, look?.pieces.flatMap(({ furniture }) => furniture?.spot ?? []) ?? [])
      : 'frog',
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, target?.id],
  );

  const cheer = (rarity: Rarity, complete: boolean) => {
    const [first, encore] = purchaseEmotes(rarity, complete);
    frogRef.current?.fireEmote(first);
    window.clearTimeout(cheerTimer.current);
    cheerTimer.current = window.setTimeout(() => frogRef.current?.fireEmote(encore), EMOTE_MS[first] + 200);
  };

  const handleBuy = async () => {
    if (busy || !target) return;
    const added = extras;
    const finishes = !!look?.set && look.mode === 'add'
      && look.set.owned + (owned ? 0 : 1) + added.length >= look.set.total;
    setBusy(true);
    setBefore(false);
    setBuying({ balance: liveBalance, ownedCount });
    const ok = await onBuy(added);
    setBusy(false);
    setBuying(null);
    if (!ok) return;
    setWon(added);
    setExtraIds([]);
    setPhase('success');
    celebratePurchase({ id: target.id, name: target.name, rarity: target.rarity }, stageRef.current);
    cheer(target.rarity, finishes);
  };

  const handleEquip = async () => {
    if (busy) return;
    setBusy(true);
    await onEquip(phase === 'confirm' ? [] : won);
    setBusy(false);
    if (!scene) {
      onClose();
      return;
    }
    frogRef.current?.fireEmote(pickEmote('equip'));
    setPhase('using');
  };

  const getFlies = () => target && openFlyShop(shortBy, undefined, { name: target.name, price: due });

  const tapPiece = (piece: LookPiece) => {
    if (!look || busy) return;
    if (look.mode === 'browse' || phase !== 'confirm') {
      look.onOpen(piece);
      return;
    }
    setBefore(false);
    hapticSelect();
    if (extraIds.includes(piece.id)) {
      setExtraIds(extraIds.filter((id) => id !== piece.id));
      return;
    }
    playEquip();
    setExtraIds([...extraIds, piece.id]);
  };

  const chooseBackdrop = (next: 'room' | 'plain') => {
    hapticSelect();
    if (scene?.kind === 'room') {
      setItemView(next === 'plain');
      return;
    }
    setBackdrop(next);
    try {
      window.localStorage.setItem(BACKDROP_KEY, next);
    } catch {}
  };

  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
      if (busy || !event.isPrimary || event.button !== 0 || (event.target as Element).closest('button')) return;
      swipeStart.current = { x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerCancel: () => { swipeStart.current = null; },
    onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => {
      const start = swipeStart.current;
      swipeStart.current = null;
      if (!start || busy) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      (dx < 0 ? neighbors?.next : neighbors?.prev)?.open();
    },
  };

  const burst = phase === 'success' && target && <PurchaseBurst rarity={target.rarity} size={520} />;
  const behindFrog = (
    <>
      {burst}
      {scene?.kind === 'wear' && scene.art && !frogIn && <span aria-hidden className={styles.standIn}>{scene.art}</span>}
    </>
  );
  const giftAction = phase === 'confirm' && !giftMode && giftable && !owned && !extras.length && (
    <button type="button" className={cn(giftButton, 'w-full')} disabled={busy}
      aria-label="Buy as a gift" onClick={() => setGifting(true)}>
      <Icon name="closetGifts" className="size-9 shrink-0 rotate-6" />
      Gift
    </button>
  );

  const actions = !target ? null : giftMode && !plusLocked ? (
    <PrimaryButton onClick={() => setGifting(true)} busy={busy} disabled={!giftMode.friend || !giftable}>
      <Icon name="closetGifts" className="size-8 shrink-0" />
      <span className="truncate">
        {!giftable ? 'Unavailable as a gift' : !giftMode.friend ? 'Friend unavailable'
          : `Gift to ${giftMode.friend.name || giftMode.friend.frogName}`}
      </span>
      <FlyPriceChip inset amount={price} />
    </PrimaryButton>
  ) : phase === 'success' ? (
    <>
      <PrimaryButton onClick={handleEquip} busy={busy}>{equipLabel}</PrimaryButton>
      <SecondaryButton onClick={onClose} disabled={busy}>Keep shopping</SecondaryButton>
    </>
  ) : phase === 'using' ? (
    <PrimaryButton onClick={onClose}>{look || neighbors ? 'Keep shopping' : 'Done'}</PrimaryButton>
  ) : plusLocked || plusSale ? (
    <>
      <PlusButton disabled={busy}
        onClick={() => {
          onClose();
          onUnlockPlus?.();
        }}
        aria-label={plusSale
          ? `Explore Plus for ${plusSale.percent}% off ${target.name}, ${plusSale.price} flies instead of ${price}`
          : `Explore Plus to buy ${target.name} for ${price} flies`}
        title={plusSale
          ? <span className="flex items-center justify-center gap-1.5"><FlyPriceChip inset amount={plusSale.price} size={14} className="-my-1 shadow-none" /> with Plus</span>
          : 'Get it with Plus'}
        sub={plusSale ? `Upgrade to save ${plusSale.percent}%` : `${price.toLocaleString()} flies for members`} />
      {plusSale && (canAfford ? (
        <SecondaryButton onClick={handleBuy} disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" />
            : <>{extras.length ? 'Buy look for' : 'Buy for'} <FlyAmount amount={due} size={16} /></>}
        </SecondaryButton>
      ) : <TopUpButton variant="quiet" amount={shortBy} onClick={getFlies} />)}
    </>
  ) : notInShop && !owned ? (
    <>
      {wishlist && !isGuest && (
        <PrimaryButton onClick={pin.toggle} busy={pin.busy} disabled={pin.disabled}>
          <Heart className="h-5 w-5" strokeWidth={3} fill={pin.pinned ? 'currentColor' : 'none'} />
          {pin.label(pin.pinned ? 'Saved for later' : 'Save for later')}
        </PrimaryButton>
      )}
      {onVisitShop && (wishlist && !isGuest
        ? <SecondaryButton onClick={onVisitShop}>Visit the shop</SecondaryButton>
        : <PrimaryButton onClick={onVisitShop}>Visit the shop</PrimaryButton>)}
    </>
  ) : tradeOnly && !owned ? (
    <PrimaryButton onClick={() => {
      onClose();
      onGoToTrade?.();
    }}>
      <Repeat className="h-5 w-5" strokeWidth={3} /> Trade for it
    </PrimaryButton>
  ) : extras.length && canAfford ? (
    <PrimaryButton onClick={handleBuy} busy={busy}>
      {owned ? 'Add to look' : extras.length > 1 ? `Buy all ${extras.length + 1}` : 'Buy both'} <FlyPriceChip inset amount={due} size={17} className="shadow-none" />
    </PrimaryButton>
  ) : extras.length ? (
    <TopUpButton amount={shortBy} price={due} reward="to bring the look home" onClick={getFlies} />
  ) : owned ? (
    <>
      {equipped
        ? <PrimaryButton onClick={onClose}>Keep shopping</PrimaryButton>
        : <PrimaryButton onClick={handleEquip} busy={busy}>{equipLabel}</PrimaryButton>}
      {repeatable && !tradeOnly && !notInShop && (canAfford || isGuest ? (
        <SecondaryButton onClick={handleBuy} disabled={busy || !canAfford}>
          {canAfford
            ? <>Buy another <FlyAmount amount={price} size={15} className="text-muted-foreground" /></>
            : 'Not enough flies'}
        </SecondaryButton>
      ) : <TopUpButton variant="quiet" amount={shortBy} onClick={getFlies} />)}
    </>
  ) : canAfford ? (
    <div className={cn(giftAction && 'grid grid-cols-[1.7fr_1fr] gap-3')}>
      <PrimaryButton onClick={handleBuy} busy={busy}>
        Buy <FlyPriceChip inset amount={price} size={17} className="shadow-none" />
      </PrimaryButton>
      {giftAction}
    </div>
  ) : isGuest ? (
    <button type="button" disabled
      className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[22px] bg-muted text-[16px] font-black text-muted-foreground">
      Sign in to buy
      <FlyPriceChip inset amount={price} size={17} className="bg-background text-muted-foreground shadow-none" />
    </button>
  ) : (
    <TopUpButton amount={shortBy} price={due} reward="to bring it home" onClick={getFlies} />
  );

  return (
    <BaseSheet
      open={open && !!target}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      className="h-[100dvh] select-none !rounded-none !border-0 !bg-popover !shadow-none sm:h-[min(680px,92dvh)] sm:max-w-[900px] sm:!rounded-[28px] sm:!shadow-2xl"
      zIndex={1200}
      hideHandle
      showClose={false}
      closeAriaLabel="Close purchase"
    >
      {({ entered, bindScroll, dragControls }) => target ? (
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <div ref={stageRef} data-swipe-preview {...swipe}
            className="relative min-h-[212px] flex-1 touch-pan-y overflow-hidden [container-type:size]">
            {scene?.kind === 'room' ? (
              itemView
                ? <Studio rarity={target.rarity} plus={gilded}>{burst}<span className="relative block h-full w-full">{scene.art}</span></Studio>
                : <RoomPreview look={furnished} spot={stageSpot} frogIndices={scene.frogIndices}
                    frogRef={frogRef} fidget frogFirst night={night} onNightChange={setNight} behindFrog={burst}
                    nightButtonClassName="bottom-9 right-4 h-10 w-10 sm:bottom-4" />
            ) : scene && inRoom ? (
              <RoomPreview look={roomLook} spot="frog" frogIndices={dressed} frogRef={frogRef} fidget frogFirst night={night} behindFrog={behindFrog} onFrogReady={() => setFrogIn(true)} />
            ) : scene ? (
              <Studio rarity={target.rarity} plus={gilded} pad>
                {behindFrog}
                <Frog onDressed={() => setFrogIn(true)} ref={frogRef} fidget indices={dressed} width="100%" height="100%" visualOffsetY={0}
                  placeholder={<div className="absolute inset-0"><FrogSnapshot indices={dressed} width="100%" height="100%" visualOffsetY={0} onPainted={() => setFrogIn(true)} /></div>} />
              </Studio>
            ) : previewWide ? (
              <div className="absolute inset-0">{entered && preview}</div>
            ) : (
              <Studio rarity={target.rarity} plus={gilded}>{burst}{entered && preview}</Studio>
            )}

            <div onPointerDown={(event) => {
              event.stopPropagation();
              dragControls.start(event);
            }}
              className="absolute inset-x-0 top-0 z-10 flex h-[calc(env(safe-area-inset-top)+22px)] touch-none items-end justify-center pb-2 sm:hidden">
              <span className="h-1.5 w-11 rounded-full bg-black/25" />
            </div>
            <div className="pointer-events-none absolute inset-x-4 top-[calc(env(safe-area-inset-top)+26px)] z-10 flex items-start justify-between sm:top-4">
              {!isGuest ? (
                <FlyBalance amount={<AnimatedNumber value={balance} haptics />} className="shadow-[0_2px_0_rgba(15,23,42,0.12)]" />
              ) : <span />}
              <CloseButton onClick={onClose} ariaLabel="Close purchase"
                className="pointer-events-auto static h-10 w-10 bg-popover text-foreground shadow-[0_2px_0_rgba(15,23,42,0.12)] sm:hidden" />
            </div>

            {phase === 'confirm' && neighbors?.prev && <NeighborButton side="left" neighbor={neighbors.prev} disabled={busy} />}
            {phase === 'confirm' && neighbors?.next && <NeighborButton side="right" neighbor={neighbors.next} disabled={busy} />}

            {scene && (
              <div className="pointer-events-none absolute inset-x-4 bottom-9 z-10 flex items-end justify-between sm:bottom-4">
                <BackdropSwitch room={inRoom} plainLabel={scene.kind === 'room' ? 'Item' : 'Plain'} onChange={chooseBackdrop} />
                {scene.kind === 'wear' && scene.before && !equipped && phase === 'confirm' && (
                  <button type="button" aria-pressed={before} disabled={busy}
                    onClick={() => {
                      hapticSelect();
                      setBefore(!before);
                    }}
                    className={cn('pointer-events-auto flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-black shadow-[0_2px_0_rgba(15,23,42,0.12)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      before ? 'bg-foreground text-background' : 'bg-popover text-foreground')}>
                    <ArrowRightLeft className="h-4 w-4" strokeWidth={2.75} />
                    {before ? 'After' : 'Before'}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="relative z-10 -mt-6 flex max-h-[62dvh] shrink-0 flex-col rounded-t-[28px] bg-popover sm:mt-0 sm:max-h-none sm:w-[380px] sm:rounded-none">
            <CloseButton onClick={onClose} ariaLabel="Close purchase" className="hidden sm:flex" />
            <div ref={bindScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-none px-5 pb-4 pt-5 narrow:px-4 sm:pt-14">
              <div key={target.id + phase} className={styles.rise}>
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1" aria-live="polite" aria-atomic>
                    {phase !== 'confirm' && (
                      <p className={cn(styles.stamp, 'mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#447d3f] py-1 pl-2 pr-3 text-[14px] font-black text-white')}>
                        <Check className="h-4 w-4" strokeWidth={4} />
                        {lookComplete ? 'Look complete!' : phase === 'using' ? 'Looking good!' : won.length > 1 ? `All ${won.length + 1} are yours!` : won.length ? 'Both are yours!' : 'It’s yours!'}
                      </p>
                    )}
                    <h2 className="text-balance text-[24px] font-black leading-[1.1] tracking-tight text-foreground narrow:text-[21px]">{target.name}</h2>
                  </div>
                  {!giftMode && wishlist && !owned && !isGuest && !notInShop && phase === 'confirm' && (
                    <button type="button" aria-pressed={pin.pinned} disabled={busy || pin.disabled} onClick={pin.toggle}
                      aria-label={pin.label(pin.pinned ? 'Remove from wishlist' : 'Save for later')}
                      className={cn('-my-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-2xl border-2 border-border/80 shadow-[0_2px_0_hsl(var(--border))] transition-transform active:scale-95 disabled:opacity-60',
                        pin.pinned && 'text-rose-500')}>
                      {pin.busy ? <Loader2 className="h-5 w-5 animate-spin" />
                        : <Heart className="h-[22px] w-[22px]" strokeWidth={2.6} fill={pin.pinned ? 'currentColor' : 'none'} />}
                    </button>
                  )}
                </div>

                {phase === 'confirm' && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {gilded && (
                      <span className="inline-flex h-7 items-center gap-1 rounded-full bg-[#f5c84c] pl-1 pr-2.5 text-[12.5px] font-black text-[#3a2700]">
                        <Icon name="frogPlus" className="size-6" /> Plus pick
                      </span>
                    )}
                    <span className={cn('inline-flex h-7 items-center gap-1.5 rounded-full pl-2 pr-2.5 text-[12.5px] font-black', RARITY[target.rarity].chip)}>
                      <span aria-hidden className={cn('h-2 w-2 shrink-0 rounded-full', BAR_TONE[target.rarity])} />
                      {RARITY[target.rarity].label}
                    </span>
                    {target.slotLabel && !(leaves.length === 3 && gilded) && (
                      <span className="inline-flex h-7 items-center rounded-full bg-muted px-2.5 text-[12.5px] font-bold text-muted-foreground">{target.slotLabel}</span>
                    )}
                    {owned && (
                      <span className="inline-flex h-7 items-center gap-1 rounded-full bg-[#447d3f]/10 px-2.5 text-[12.5px] font-black text-[#3d7a38] dark:text-emerald-400">
                        <Check className="h-3 w-3" strokeWidth={4} />
                        {equipped ? 'In use' : 'Owned'}{ownedCount > 1 ? ` ×${ownedCount}` : ''}
                      </span>
                    )}
                    {!owned && onDeal && (
                      <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 text-[12.5px] font-black text-amber-700 dark:text-amber-300">
                        −{savedPercent}%
                        <span className="font-bold tabular-nums line-through decoration-2 opacity-70">{target.originalPrice?.toLocaleString()}</span>
                      </span>
                    )}
                    {leaves.length === 3 && (
                      <span className="inline-flex h-7 items-center gap-1 rounded-full bg-muted px-2.5 text-[12.5px] font-bold tabular-nums text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" strokeWidth={2.75} />
                        {Number(leaves[0]) > 0 ? `${leaves[0]}h ${Number(leaves[1])}m left` : `${Number(leaves[1])}m left`}
                      </span>
                    )}
                  </div>
                )}

                {phase === 'confirm' && variants && variants.length > 1 && (
                  <div role="group" aria-label="Colors" className="mt-3.5 flex flex-wrap gap-2.5">
                    {variants.map((variant) => (
                      <VariantSwatchButton key={variant.item.id} item={variant.item}
                        selected={variant.item.id === target.id} marked={!giftMode && variant.owned}
                        onSelect={() => {
                          if (busy || variant.item.id === target.id) return;
                          hapticSelect();
                          onPickVariant?.(variant.item.id);
                        }} />
                    ))}
                  </div>
                )}
                {phase === 'confirm' && pin.hint && wishlist && !isGuest && !owned && !giftMode && (
                  <p className="mt-2 text-xs font-bold text-muted-foreground">{pin.hint}</p>
                )}
              </div>

              {notInShop && !owned && phase === 'confirm' && (
                <p className="mt-3.5 text-[15px] font-bold leading-snug text-muted-foreground">
                  Not in the shop today. It comes back now and then{wishlist && !isGuest ? ', and saving it brings it back sooner.' : '.'}
                </p>
              )}

              {showLook && look && (
                <LookRow look={look} phase={phase} added={extraIds} busy={busy} onTap={tapPiece} />
              )}

              {showGoal && (
                <div className="pt-4">
                  <div className="relative h-3 overflow-hidden rounded-full bg-foreground/[0.07]">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(5, Math.min(100, (balance / due) * 100))}%` }}
                      transition={{ duration: 0.75, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-b from-[#c3ec84] to-[#8fce5a]" />
                  </div>
                  <p className="mt-1.5 text-[13px] font-bold tabular-nums text-muted-foreground">
                    {balance.toLocaleString()} of {due.toLocaleString()} flies
                  </p>
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-col gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+18px)] pt-1.5 narrow:px-4 sm:pb-5">
              {error && <p role="alert" className="text-center text-[13px] font-bold text-destructive">{error}</p>}
              {actions}
            </div>
            {gifting && target.giftKind && (
              <SendGift friend={giftMode?.friend} target={{ id: target.id, kind: target.giftKind }}
                onClose={() => setGifting(false)}
                onDone={() => {
                  setGifting(false);
                  onClose();
                  giftMode?.exit();
                }} />
            )}
          </div>
        </div>
      ) : null}
    </BaseSheet>
  );
}

function BackdropSwitch({ room, plainLabel, onChange }: {
  room: boolean;
  plainLabel: string;
  onChange: (next: 'room' | 'plain') => void;
}) {
  return (
    <div role="group" aria-label="Background" className="pointer-events-auto grid grid-cols-2 rounded-full bg-popover p-1 shadow-[0_2px_0_rgba(15,23,42,0.12)]">
      {([['room', 'My room'], ['plain', plainLabel]] as const).map(([id, label]) => {
        const active = (id === 'room') === room;
        return (
          <button key={id} type="button" aria-pressed={active} onClick={() => !active && onChange(id)}
            className={cn('h-8 rounded-full px-3.5 text-[13px] font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

function NeighborButton({ side, neighbor, disabled }: {
  side: 'left' | 'right';
  neighbor: PurchaseNeighbor;
  disabled: boolean;
}) {
  const Chevron = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button type="button" disabled={disabled} onClick={neighbor.open}
      aria-label={`${side === 'left' ? 'Previous' : 'Next'}: ${neighbor.name}${neighbor.plus ? ', Plus pick' : ''}`}
      className={cn('absolute top-[42%] z-10 flex h-14 w-[62px] -translate-y-1/2 touch-manipulation items-center bg-popover shadow-[0_2px_0_rgba(15,23,42,0.12)] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        side === 'left' ? 'left-0 flex-row rounded-r-[20px] pr-1' : 'right-0 flex-row-reverse rounded-l-[20px] pl-1',
        neighbor.plus && 'bg-[#ffe08a]')}>
      <Chevron aria-hidden className="size-4 shrink-0 text-foreground/60" strokeWidth={3.5} />
      <span className={cn('relative size-11 shrink-0 overflow-hidden rounded-[14px]', CLOSET_TONE[neighbor.rarity])}>{neighbor.art}</span>
    </button>
  );
}

function LookRow({ look, phase, added, busy, onTap }: {
  look: LookOffer;
  phase: Phase;
  added: string[];
  busy: boolean;
  onTap: (piece: LookPiece) => void;
}) {
  const adding = look.mode === 'add' && phase === 'confirm';
  return (
    <section aria-label={look.title} className="mt-4 border-t border-border/60 pt-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="text-[16px] font-black leading-tight tracking-tight">{look.title}</h3>
        {look.set && look.set.owned < look.set.total && (
          <span className="flex shrink-0 items-center gap-1.5 text-[13px] font-black tabular-nums text-muted-foreground">
            {look.set.total <= 5 && (
              <span aria-hidden className="flex gap-1">
                {Array.from({ length: look.set.total }, (_, index) => (
                  <span key={index} className={cn('h-2 w-4 rounded-full', index < look.set!.owned ? 'bg-[#447d3f]' : 'bg-foreground/15')} />
                ))}
              </span>
            )}
            {look.set.owned}/{look.set.total}
          </span>
        )}
      </div>
      <DragScrollRow wheel className="-mx-5 px-5 pt-1 narrow:-mx-4 narrow:px-4">
        {look.pieces.map((piece) => {
          const on = adding && added.includes(piece.id);
          return (
            <button key={piece.id} type="button" disabled={busy} aria-pressed={adding ? on : undefined} onClick={() => onTap(piece)}
              aria-label={`${adding ? (on ? 'Remove' : 'Add') : 'View'} ${piece.name}, ${piece.locked ? 'Plus pick' : `${piece.price} flies`}`}
              className={cn('relative flex w-[92px] shrink-0 touch-manipulation flex-col items-center rounded-[18px] pb-2 pt-1.5 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary short:w-[80px]',
                CLOSET_TONE[piece.rarity], on && 'ring-[2.5px] ring-inset ring-[#447d3f] dark:ring-green-400')}>
              <span aria-hidden className="relative h-[58px] w-full overflow-hidden rounded-[14px] short:h-[46px]">{piece.art}</span>
              <span aria-hidden className="mt-1 flex h-[23px] items-center text-[13px] font-black">
                {piece.locked ? <><Icon name="frogPlus" className="mr-0.5 size-5" />Plus</> : <FlyPriceChip size={12} amount={piece.price} className="py-[5.5px] pl-1 pr-2" />}
              </span>
              {adding && (
                <span aria-hidden className={cn('absolute -right-1 -top-1 grid size-6 place-items-center rounded-full border-2 border-popover text-white', on ? 'bg-[#447d3f]' : 'bg-foreground/45')}>
                  {on ? <Check className="size-3.5" strokeWidth={4} /> : <Plus className="size-3.5" strokeWidth={4} />}
                </span>
              )}
            </button>
          );
        })}
      </DragScrollRow>
    </section>
  );
}
