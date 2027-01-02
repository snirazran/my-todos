'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Heart, Loader2 } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { CloseButton } from '@/components/ui/CloseButton';
import { FlyAmount } from '@/components/ui/FlyAmount';
import Frog from '@/components/ui/frog';
import { Icon } from '@/components/ui/Icon';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/quick-add/kit';
import { BAR_TONE, CLOSET_TONE } from '@/components/ui/skins/DressingRoom';
import { PurchaseSheet, type PurchaseTarget } from '@/components/ui/skins/PurchaseSheet';
import { FurniturePurchaseSheet } from '@/components/room/FurnitureDepartment';
import { RoomPreview } from '@/components/room/RoomPreview';
import { isRoomNight } from '@/lib/room/roomStore';
import { useFurniture } from '@/hooks/useFurniture';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { mutateInventoryCaches, useInventory } from '@/hooks/useInventory';
import { useWishlist } from '@/hooks/useWishlist';
import type { FriendEquippedItem, FriendSummary } from '@/lib/friends/indices';
import {
  FURNITURE_SPOT_LABEL, isFurnitureBuyable, isPlusFurnitureFamily, placeFurniture, type FurnitureItem,
} from '@/lib/room/furniture';
import { isTradeOnlyRarity, type Rarity, type WardrobeSlot } from '@/lib/skins/catalog';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';
import type { LookStatus } from './FriendLook';
import { timezone } from './GiftKit';

export type LookTarget =
  | { kind: 'item'; item: FriendEquippedItem }
  | { kind: 'furniture'; item: FurnitureItem };

type FrogIndices = FriendSummary['indices'];
type FurnitureState = ReturnType<typeof useFurniture>;

const SLOT_LABEL: Record<WardrobeSlot, string> = {
  skin: 'Skin', hat: 'Hat', body: 'Body', hand_item: 'Held', container: 'Pack',
};

export function useFriendItemStatus(enabled: boolean) {
  const inventory = useInventory(enabled);
  const furniture = useFurniture(enabled);
  const wishlist = useWishlist(enabled);
  const { data } = inventory;
  const { owned, shelf, isPlus } = furniture;
  const itemStatus = (item: FriendEquippedItem): LookStatus => {
    const deal = data?.dailyDeals?.find((entry) => entry.itemId === item.id);
    const inShop = !!deal || !!data?.everydayItemIds?.includes(item.id);
    return {
      owned: (data?.wardrobe?.inventory?.[item.id] ?? 0) > 0,
      price: inShop ? (deal?.onSale ? deal.dealPrice : item.priceFlies) : null,
      wished: wishlist.has(item.id, 'item'),
    };
  };
  const furnitureStatus = (item: FurnitureItem): LookStatus => {
    const sale = isPlus ? furniture.data?.saleById?.[item.id] : undefined;
    const inShop = isFurnitureBuyable(item, shelf, isPlus) || isPlusFurnitureFamily(item, shelf);
    return { owned: owned.has(item.id), price: inShop ? sale?.price ?? item.priceFlies : null };
  };
  return { data, furniture, wishlist, itemStatus, furnitureStatus };
}

export function FriendItemSheet({ target, friend, myIndices, status, onSelectFurniture, onClose }: {
  target: LookTarget | null;
  friend: FriendSummary;
  myIndices?: FrogIndices;
  status: ReturnType<typeof useFriendItemStatus>;
  onSelectFurniture: (item: FurnitureItem) => void;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const { data, furniture, itemStatus, furnitureStatus } = status;
  const item = target?.kind === 'item' ? target.item : null;
  const piece = target?.kind === 'furniture' ? target.item : null;
  const itemState = item && itemStatus(item);
  const pieceState = piece && furnitureStatus(piece);
  const itemOnSale = !!itemState && (itemState.owned || itemState.price != null);
  const pieceOnSale = !!pieceState && (pieceState.owned || pieceState.price != null);
  const deal = item && data?.dailyDeals?.find((entry) => entry.itemId === item.id);
  const isPremium = !!data?.isPremium;
  const balance = data?.wardrobe?.flies ?? 0;
  const wearing = !!item && data?.wardrobe?.equipped?.[item.slot] === item.id;
  const buyable = !!item && itemState?.price != null && (!deal?.plusOnly || isPremium);
  const close = () => {
    setError(null);
    onClose();
  };

  const purchase: PurchaseTarget | null = item && itemOnSale ? {
    id: item.id,
    name: item.name,
    rarity: item.rarity,
    price: itemState?.price ?? item.priceFlies,
    originalPrice: deal?.onSale ? item.priceFlies : undefined,
    slotLabel: SLOT_LABEL[item.slot],
    kind: 'item',
    inShopToday: buyable,
    giftKind: buyable ? 'item' : undefined,
    plusLocked: !isPremium && !!deal?.plusOnly,
    plusSale: !isPremium && deal?.sale && deal.dealPrice < deal.priceFlies
      ? { price: deal.dealPrice, percent: deal.discountPercent } : undefined,
  } : null;

  const buy = async () => {
    if (!item) return false;
    setError(null);
    const res = await fetch('/api/skins/shop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: item.id, timezone: timezone() }),
    }).catch(() => null);
    mutateInventoryCaches();
    if (res?.ok) return true;
    const body = await res?.json().catch(() => null);
    setError(body?.error ?? 'Could not buy this. Try again.');
    return false;
  };

  const equip = async () => {
    if (!item || wearing) return;
    const res = await fetch('/api/skins/inventory', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slot: item.slot, itemId: item.id }),
    }).catch(() => null);
    if (!res?.ok) return;
    mutateInventoryCaches();
    mutateFriendsCaches();
  };

  return (
    <>
      <PurchaseSheet
        open={!!purchase}
        onClose={close}
        target={purchase}
        preview={item && <WornPreview item={item} indices={myIndices} />}
        balance={balance}
        ownedCount={item ? (data?.wardrobe?.inventory?.[item.id] ?? 0) : 0}
        isGuest={!user}
        isPremium={isPremium}
        onBuy={buy}
        onEquip={equip}
        equipLabel={wearing ? 'You’re wearing it' : 'Wear it now'}
        repeatable={false}
        onUpgrade={() => useUIStore.getState().setPremiumModalOpen(true, 'wishlist')}
        onUnlockPlus={() => useUIStore.getState().setPremiumModalOpen(true, deal?.sale ? 'shop_plus_sale' : 'shop_plus_slot')}
        error={error}
      />
      <FurniturePurchaseSheet
        furniture={furniture}
        item={pieceOnSale ? piece : null}
        balance={balance}
        isGuest={!user}
        frogIndices={myIndices}
        onSelect={onSelectFurniture}
        onClose={close}
      />
      <AwaySheet
        target={target && !(item ? itemOnSale : pieceOnSale) ? target : null}
        friend={friend}
        myIndices={myIndices}
        furniture={furniture}
        wishlist={status.wishlist}
        onClose={close}
      />
    </>
  );
}

function WornPreview({ item, indices }: { item: FriendEquippedItem; indices?: FrogIndices }) {
  return (
    <Frog className="h-[146%] w-[146%] shrink-0 -translate-y-[16%] object-contain"
      indices={{ ...indices, [item.slot]: item.riveIndex }} width={240} height={240} arrive="pop" />
  );
}

function AwaySheet({ target, friend, myIndices, furniture, wishlist, onClose }: {
  target: LookTarget | null;
  friend: FriendSummary;
  myIndices?: FrogIndices;
  furniture: FurnitureState;
  wishlist: ReturnType<typeof useWishlist>;
  onClose: () => void;
}) {
  const router = useRouter();
  const [night, setNight] = useState(() => isRoomNight());
  const { look } = furniture;
  const piece = target?.kind === 'furniture' ? target.item : null;
  const previewLook = useMemo(() => (piece ? placeFurniture(look, piece) : null), [piece, look]);
  const name = friend.name || friend.frogName;
  const rarity = (target?.item.rarity ?? 'common') as Rarity;
  const saved = target?.kind === 'item' && wishlist.has(target.item.id, 'item');
  const full = wishlist.isFull && !saved;
  const tradeOnly = target?.kind === 'item' && isTradeOnlyRarity(rarity);
  const visit = () => router.push(piece ? '/shop?dept=furniture' : '/shop');
  const chip = 'inline-flex h-6 items-center rounded-full px-2.5 text-[12.5px]';

  const preview: ReactNode = target?.kind === 'item' ? (
    <span className="relative flex aspect-square h-full items-center justify-center">
      <WornPreview item={target.item} indices={myIndices} />
    </span>
  ) : piece && previewLook ? (
    <RoomPreview look={previewLook} spot={piece.spot} frogIndices={myIndices} night={night} onNightChange={setNight} />
  ) : null;

  return (
    <BaseSheet open={!!target} onOpenChange={(open) => { if (!open) onClose(); }}
      className="max-h-[92dvh] select-none !border-0 !bg-transparent !shadow-none sm:max-w-[420px]"
      zIndex={1200} hideHandle showClose={false} closeAriaLabel="Close item">
      {({ entered, bindScroll, dragControls }) => target && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-1 sm:px-1.5 sm:pb-3">
          <div className="relative flex min-h-0 flex-col overflow-hidden rounded-[28px] bg-popover shadow-[0_3px_0_0_rgba(0,0,0,0.18)] ring-1 ring-border/80">
            <div onPointerDown={(event) => dragControls.start(event)}
              className="flex h-7 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing sm:hidden">
              <div className="h-1.5 w-10 rounded-full bg-muted-foreground/25" />
            </div>
            <CloseButton onClick={onClose} ariaLabel="Close item" className="z-20 hidden sm:flex" />
            <div ref={bindScroll} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 pb-4 pt-px sm:pt-3">
              <div className={cn('closet-tile relative flex w-full items-center justify-center overflow-hidden rounded-[22px]',
                piece ? 'aspect-[16/10]' : 'h-[min(232px,27dvh)]', CLOSET_TONE[rarity],
                (rarity === 'epic' || rarity === 'legendary') && 'closet-foil', rarity === 'legendary' && 'closet-foil-gold')}>
                {entered && preview}
              </div>
              <div className="px-1.5 pt-3.5">
                <h2 className="text-balance text-[22px] font-black leading-tight tracking-tight text-foreground">{target.item.name}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className={cn(chip, 'gap-1.5 bg-muted font-black', RARITY_CONFIG[rarity].text)}>
                    <span aria-hidden className={cn('size-2 rounded-full', BAR_TONE[rarity])} />
                    {RARITY_CONFIG[rarity].label}
                  </span>
                  <span className={cn(chip, 'bg-muted font-bold text-muted-foreground')}>
                    {target.kind === 'item' ? SLOT_LABEL[target.item.slot] : FURNITURE_SPOT_LABEL[target.item.spot]}
                  </span>
                </div>
                <div className="mt-3.5 flex items-center gap-3 rounded-[18px] bg-muted/60 p-3">
                  <BuddyFrogFace indices={friend.indices} size={42} className="shrink-0" />
                  <p className="min-w-0 text-[14px] font-bold leading-snug text-foreground">
                    <bdi className="break-words">{name}</bdi> already has it. It isn’t in the shop today, but it comes back now and then
                    {tradeOnly ? '.' : <> for <FlyAmount amount={target.item.priceFlies} size={14} className="inline-flex align-text-bottom font-black" />.</>}
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-2.5">
            {target.kind === 'item' && (
              <button type="button" disabled={wishlist.busy || full}
                onClick={() => void (saved ? wishlist.remove(target.item.id, 'item') : wishlist.add(target.item.id, 'item'))}
                className={saved ? cn(SECONDARY_BUTTON, 'bg-popover') : PRIMARY_BUTTON}>
                {wishlist.busy ? <Loader2 size={19} className="animate-spin" />
                  : saved ? <Check size={19} strokeWidth={3.5} className="text-primary" />
                    : <Heart size={19} strokeWidth={3} />}
                {saved ? 'Saved for later' : full ? 'Your wishlist is full' : 'Save for later'}
              </button>
            )}
            {wishlist.error && target.kind === 'item' && (
              <p role="alert" className="text-center text-[13px] font-bold text-white">{wishlist.error}</p>
            )}
            <button type="button" onClick={visit}
              className={target.kind === 'item' ? cn(SECONDARY_BUTTON, 'bg-popover shadow-[0_3px_0_0_rgba(0,0,0,0.18)] active:bg-popover [@media(hover:hover)]:hover:bg-popover') : PRIMARY_BUTTON}>
              <Icon name="store" className="size-8" />
              See today’s shop
            </button>
          </div>
        </div>
      )}
    </BaseSheet>
  );
}
