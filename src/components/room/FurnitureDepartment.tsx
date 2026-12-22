'use client';

import React, { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/Icon';
import { EverydayShelf, PICK_GRID, PlusShelf, ShopCard } from '@/components/ui/shop/ShopShelves';
import {
  ClosetEmptyPrompt,
  ShelfHeader,
  TileArt,
  useShelfGrid,
} from '@/components/ui/skins/DressingRoom';
import { FilterBar } from '@/components/ui/skins/FilterBar';
import { RoomPreview } from '@/components/room/RoomPreview';
import { isRoomNight } from '@/lib/room/roomStore';
import { PurchaseSheet } from '@/components/ui/skins/PurchaseSheet';
import { useGiftMode } from '@/components/ui/friends/GiftMode';
import { useCountdown } from '@/components/ui/skins/DailyDealsShelf';
import { hapticSelect, hapticTick } from '@/lib/haptics';
import { useFurniture } from '@/hooks/useFurniture';
import { RefreshButton, type RefreshState, type SellerOffer } from '@/components/ui/shop/ShopWindow';
import { rewardedAdsAvailable } from '@/lib/ads';
import { useUIStore } from '@/lib/uiStore';
import type { ItemDef, Rarity, WardrobeSlot } from '@/lib/skins/catalog';
import { rarityRank } from '@/lib/skins/catalog';
import {
  FURNITURE_SPOTS,
  FURNITURE_SPOT_LABEL,
  FURNITURE_WIDE_SPOTS,
  furnitureColourHex,
  furnitureFamilyKey,
  furnitureImageUrl,
  furnitureShopArtUrl,
  groupFurnitureFamilies,
  isFreeFurniture,
  isFurnitureBuyable,
  isPlusFurnitureFamily,
  lookPieceItem,
  placeFurniture,
  type FurnitureDiscount,
  type FurnitureFamily,
  type FurnitureItem,
  type FurnitureSpot,
} from '@/lib/room/furniture';

export type Department = 'clothes' | 'furniture';

const ORIGINAL_SWATCH = '#efe4d2';

export function DepartmentSwitch({
  value,
  onChange,
  className,
}: {
  value: Department;
  onChange: (next: Department) => void;
  className?: string;
}) {
  const options: { id: Department; label: string; icon: 'wardrobe' | 'closetRoom' }[] = [
    { id: 'clothes', label: 'Clothes', icon: 'wardrobe' },
    { id: 'furniture', label: 'Furniture', icon: 'closetRoom' },
  ];
  return (
    <div
      role="tablist"
      aria-label="Department"
      className={cn('grid h-12 grid-cols-2 gap-1 rounded-[16px] bg-muted p-1', className)}
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (active) return;
              hapticSelect();
              onChange(option.id);
            }}
            className={cn(
              'flex min-w-0 items-center justify-center gap-2 rounded-[12px] text-[14px] font-black [@container(max-width:280px)]:gap-1 [@container(max-width:280px)]:text-xs [@container(max-width:225px)]:flex-col [@container(max-width:225px)]:gap-0 [@container(max-width:225px)]:text-[11px] [@container(max-width:225px)]:leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              active
                ? 'bg-card text-primary shadow-[0_2px_0_0_rgba(15,23,42,0.08)]'
                : 'text-muted-foreground',
            )}
          >
            <Icon
              name={option.icon}
              className={cn('size-7 shrink-0 [@container(max-width:280px)]:size-6', !active && 'opacity-80')}
            />
            <span className="[@container(max-width:156px)]:sr-only">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function FurnitureArt({ item, faded = false }: { item: FurnitureItem; faded?: boolean }) {
  const original = furnitureImageUrl(item);
  const wide = FURNITURE_WIDE_SPOTS.has(item.spot);
  const shadowed = wide || item.spot === 'doormat' ? null : furnitureShopArtUrl(item);
  const [failed, setFailed] = useState<string | null>(null);
  if (!original) return null;
  const baked = shadowed && shadowed !== failed ? shadowed : null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={baked ?? original}
      alt=""
      draggable={false}
      loading="lazy"
      onError={baked ? () => setFailed(baked) : undefined}
      className={cn(
        'pointer-events-none absolute select-none transition-[filter,opacity] duration-300',
        wide
          ? 'inset-0 h-full w-full object-cover'
          : item.spot === 'doormat'
            ? 'inset-x-[12%] top-1/2 h-auto w-[76%] -translate-y-1/2 object-contain'
            : baked
              ? 'inset-0 h-full w-full object-contain'
              : 'inset-[11%] h-[78%] w-[78%] object-contain',
        faded && 'opacity-50 grayscale',
      )}
    />
  );
}

function ColourDots({ items }: { items: FurnitureItem[] }) {
  if (items.length < 2) return null;
  const shown = items.slice(0, 5);
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-1.5 right-1 flex items-center gap-[3px] rounded-full bg-white/90 px-[5px] py-[4px] shadow-[0_1px_3px_rgba(15,23,42,0.18)] dark:bg-black/55"
    >
      {shown.map((item) => (
        <span
          key={item.id}
          className="h-2 w-2 rounded-full ring-1 ring-inset ring-black/15"
          style={{ background: furnitureColourHex(item.colour) ?? ORIGINAL_SWATCH }}
        />
      ))}
      {items.length > shown.length && (
        <span className="pl-px text-[9px] font-black leading-none text-foreground/70">
          +{items.length - shown.length}
        </span>
      )}
    </span>
  );
}

function familyName(family: FurnitureFamily) {
  const base = family.items.find((item) => !item.colour) ?? family.items[0];
  return base.name.replace(/\s+-\s+[^-]+$/, '');
}

function FurnitureShopTile({
  family,
  owned,
  balance,
  index,
  saleById,
  isPlus = false,
  plus = false,
  hidePrice = false,
  onTap,
}: {
  family: FurnitureFamily;
  owned: Set<string>;
  balance: number | undefined;
  index: number;
  saleById?: Record<string, FurnitureDiscount>;
  isPlus?: boolean;
  plus?: boolean;
  hidePrice?: boolean;
  onTap: (item: FurnitureItem) => void;
}) {
  const buyable = family.items.filter((item) => !isFreeFurniture(item));
  const rep = buyable.find((item) => !owned.has(item.id)) ?? buyable[0] ?? family.items[0];
  const allOwned = buyable.every((item) => owned.has(item.id));
  const sale = !allOwned ? saleById?.[rep.id] : undefined;
  const price = sale?.price ?? rep.priceFlies;
  const affordable = balance === undefined || balance >= price;
  const wide = FURNITURE_WIDE_SPOTS.has(rep.spot);
  return (
    <ShopCard name={familyName(family)} rarity={rep.rarity} price={price}
      owned={allOwned} affordable={affordable} index={index} onTap={() => onTap(rep)}
      plus={plus} hidePrice={hidePrice} discount={sale?.percent} plusPrice={!!sale && !isPlus}
      fullBleed={wide} colors={family.items.length}
      swatches={family.items.length > 1 && <ColourDots items={family.items} />}>
      <span className={cn('absolute inset-0', !wide && 'bottom-[21%]')}>
        <FurnitureArt item={rep} />
      </span>
    </ShopCard>
  );
}

function GridSkeleton({ gridClass, count }: { gridClass: string; count: number }) {
  return (
    <div className={gridClass}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="flex flex-col gap-1">
          <span className="skeleton block aspect-square w-full rounded-2xl" />
          <span className="h-6" />
        </span>
      ))}
    </div>
  );
}

const sortFamilies = (families: FurnitureFamily[]) =>
  families.slice().sort((a, b) => {
    const ra = rarityRank[a.items[0].rarity];
    const rb = rarityRank[b.items[0].rarity];
    return (
      ra - rb ||
      FURNITURE_SPOTS.indexOf(a.spot) - FURNITURE_SPOTS.indexOf(b.spot) ||
      a.theme.localeCompare(b.theme)
    );
  });

type FurnitureState = ReturnType<typeof useFurniture>;

export function furnitureSellerOffer(
  { data, catalog, owned, isPlus }: FurnitureState,
  onOpen: (item: FurnitureItem) => void,
): SellerOffer | undefined {
  const sales = data?.saleById;
  if (!sales) return;
  const family = groupFurnitureFamilies(catalog.filter((piece) => sales[piece.id] && !piece.hidden))[0];
  const item = family?.items.find((piece) => !owned.has(piece.id));
  if (!item) return;
  return {
    name: familyName(family),
    art: (
      <span className="absolute inset-1 overflow-hidden rounded-full">
        <FurnitureArt item={item} />
      </span>
    ),
    rarity: item.rarity,
    price: sales[item.id].price,
    percent: sales[item.id].percent,
    isPremium: isPlus,
    action: 'See in room',
    onPreview: () => onOpen(item),
  };
}

export function FurnitureShopShelves({
  furniture,
  balance,
  onOpen,
  onNotice,
}: {
  furniture: FurnitureState;
  balance: number | undefined;
  onOpen: (item: FurnitureItem) => void;
  onNotice?: (message: string) => void;
}) {
  const {
    catalog,
    owned: myFurniture,
    specialFamilies,
    plusFamilies,
    endsAt,
    isLoading,
    data,
    isPlus,
    guest,
    rerollsLeft,
    rerollFree,
    rerolling,
    reroll,
  } = furniture;
  const owned = useGiftMode() ? new Set<string>() : myFurniture;
  const countdown = useCountdown(endsAt);
  const { cols, gridClass } = useShelfGrid();

  const { special, plusPicks, everyday } = useMemo(() => {
    const visible = catalog.filter((item) => !item.hidden && !isFreeFurniture(item));
    const families = groupFurnitureFamilies(visible);
    const inOrder = (keys: Set<string>) => {
      const order = Array.from(keys);
      return families
        .filter((family) => keys.has(family.key))
        .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    };
    return {
      special: inOrder(specialFamilies),
      plusPicks: inOrder(plusFamilies).filter((family) => !specialFamilies.has(family.key)),
      everyday: sortFamilies(families.filter((family) => family.items[0].collection === 'everyday')),
    };
  }, [catalog, specialFamilies, plusFamilies]);

  const loading = isLoading && !data;
  const refreshState: RefreshState | null =
    guest || !data || special.length + plusPicks.length === 0
      ? null
      : isPlus
        ? rerollsLeft > 0
          ? 'free'
          : 'spent'
        : rerollsLeft <= 0
          ? 'plus'
          : rerollFree
            ? 'free'
            : rewardedAdsAvailable()
              ? 'ad'
              : 'plus';
  const onRefresh = async () => {
    if (rerollsLeft <= 0) {
      useUIStore.getState().setPremiumModalOpen(true, 'shop_reroll');
      return;
    }
    const message = await reroll();
    if (message) onNotice?.(message);
  };

  return (
    <>
      <section aria-label="Special furniture">
        <ShelfHeader
          label={
            <span className="flex flex-col items-start leading-tight">
              <span>Special Collection</span>
              {countdown && (
                <span className="mt-0.5 text-[12px] font-bold normal-case tracking-normal text-muted-foreground">
                  New in {countdown}
                </span>
              )}
            </span>
          }
          icon={
            <Sparkles
              aria-hidden
              className="mr-1 h-8 w-8 shrink-0 fill-amber-400 text-amber-600 dark:fill-amber-300 dark:text-amber-400"
              strokeWidth={1.25}
              strokeLinejoin="round"
            />
          }
          action={
            refreshState ? (
              <RefreshButton state={refreshState} busy={rerolling} onClick={() => void onRefresh()} />
            ) : undefined
          }
        />
        {loading ? (
          <GridSkeleton gridClass={PICK_GRID} count={12} />
        ) : special.length + plusPicks.length === 0 ? (
          <p className="rounded-2xl bg-muted/50 px-4 py-6 text-center text-[14px] font-bold text-muted-foreground">
            Your room has every special piece. Nice!
          </p>
        ) : (
          <React.Fragment key={Array.from(specialFamilies).join(',')}>
            {special.length > 0 && (
              <div className={PICK_GRID}>
                {special.map((family, index) => (
                  <FurnitureShopTile key={family.key} family={family} owned={owned} balance={balance}
                    saleById={data?.saleById} isPlus={isPlus} index={index} onTap={onOpen} />
                ))}
              </div>
            )}
            {plusPicks.length > 0 && (
              <PlusShelf>
                {plusPicks.map((family, index) => (
                  <FurnitureShopTile key={family.key} family={family} owned={owned} balance={balance}
                    plus hidePrice={!isPlus} index={index} onTap={onOpen} />
                ))}
              </PlusShelf>
            )}
          </React.Fragment>
        )}
      </section>
      <EverydayShelf
        icon={<Icon name="closetRoom" className="mr-1 size-9 shrink-0" />}
        items={everyday} categories={furnitureCategories(furniture)} gridClass={gridClass}
        category={(family) => family.items[0].spot}
        loading={loading && <GridSkeleton gridClass={gridClass} count={cols * 2} />}
        render={(family, index) => (
          <FurnitureShopTile key={family.key} family={family} owned={owned} balance={balance}
            index={index} onTap={onOpen} />
        )}
      />
    </>
  );
}

export type FurnitureFilter = 'all' | FurnitureSpot;

export function FurnitureClosetFilters({
  furniture,
  active,
  onChange,
}: {
  furniture: FurnitureState;
  active: FurnitureFilter;
  onChange: (next: FurnitureFilter) => void;
}) {
  return (
    <FilterBar
      active={active}
      onChange={(next: FurnitureFilter) => {
        hapticTick();
        onChange(next);
      }}
      compact
      options={furnitureCategories(furniture)}
    />
  );
}

function furnitureCategories({ catalog, look }: FurnitureState) {
  return [
    { id: 'all', label: 'All', icon: <Icon name="closetRoom" /> },
    ...FURNITURE_SPOTS.map((spot) => {
      const placed = lookPieceItem(catalog, look, spot);
      const src = placed ? furnitureImageUrl(placed) : null;
      const wide = FURNITURE_WIDE_SPOTS.has(spot);
      return {
        id: spot,
        label: FURNITURE_SPOT_LABEL[spot],
        icon: src ? (
          <span className="block h-6 w-6 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt=""
              draggable={false}
              className={cn(
                'h-6 w-6',
                wide ? 'rounded-full object-cover ring-1 ring-black/10' : 'object-contain',
              )}
            />
          </span>
        ) : (
          <Icon name="closetRoom" />
        ),
      };
    }),
  ];
}

function PlacedCheck() {
  return (
    <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm">
      <Check className="h-3 w-3" strokeWidth={4} />
    </span>
  );
}

export function FurnitureClosetGrid({
  furniture,
  filter,
  onVisitShop,
}: {
  furniture: FurnitureState;
  filter: FurnitureFilter;
  onVisitShop: () => void;
}) {
  const { catalog, owned, counts, isPlaced, place, isLoading, data } = furniture;
  const { gridClass } = useShelfGrid();

  const items = useMemo(() => {
    const mine = catalog.filter(
      (item) => !isFreeFurniture(item) && owned.has(item.id) && (filter === 'all' || item.spot === filter),
    );
    return mine.sort(
      (a, b) =>
        FURNITURE_SPOTS.indexOf(a.spot) - FURNITURE_SPOTS.indexOf(b.spot) ||
        rarityRank[b.rarity] - rarityRank[a.rarity] ||
        a.name.localeCompare(b.name),
    );
  }, [catalog, owned, filter]);

  if (isLoading && !data) {
    return <GridSkeleton gridClass={gridClass} count={8} />;
  }

  return (
    <div className="pb-4">
      <div className={gridClass}>
        {items.map((item) => {
          const placed = isPlaced(item);
          return (
            <button
              key={item.id}
              type="button"
              aria-label={`${item.name}${placed ? ', in your room' : ''}`}
              aria-pressed={placed}
              onClick={() => {
                if (placed) return;
                hapticSelect();
                void place(item);
              }}
              className="group block w-full"
            >
              <TileArt
                rarity={item.rarity}
                tone="closet"
                className={cn(
                  'transition-transform duration-150 group-active:scale-95',
                  placed && 'ring-2 ring-primary',
                )}
              >
                <FurnitureArt item={item} />
                {placed && <PlacedCheck />}
                {(counts[item.id] ?? 0) > 1 && (
                  <span className="absolute bottom-1 left-1 rounded-full bg-card/95 px-1.5 text-[11px] font-black leading-[18px] text-foreground shadow-sm">
                    ×{counts[item.id]}
                  </span>
                )}
              </TileArt>
            </button>
          );
        })}
      </div>
      {!items.length && (
        <ClosetEmptyPrompt
          icon={<Icon name="closetRoom" className="h-12 w-12" />}
          line={
            filter === 'all'
              ? 'Make the room yours with pieces from the furniture shop!'
              : `Find a new ${FURNITURE_SPOT_LABEL[filter].toLowerCase()} at the furniture shop!`
          }
          action={{ label: 'Visit shop', onClick: onVisitShop }}
        />
      )}
    </div>
  );
}

function swatchItem(item: FurnitureItem): ItemDef {
  return {
    id: item.id,
    name: item.colour ? item.name : `${item.name} - Original`,
    slot: 'body',
    rarity: item.rarity,
    riveIndex: 0,
    icon: '',
    priceFlies: item.priceFlies,
    color: furnitureColourHex(item.colour) ?? ORIGINAL_SWATCH,
  } as ItemDef;
}

type PreviewView = 'room' | 'item';

function PreviewViewSwitch({
  value,
  onChange,
}: {
  value: PreviewView;
  onChange: (next: PreviewView) => void;
}) {
  const options: { id: PreviewView; label: string }[] = [
    { id: 'room', label: 'Room' },
    { id: 'item', label: 'Item' },
  ];
  return (
    <div
      role="tablist"
      aria-label="Preview"
      className="absolute left-2.5 top-2.5 z-10 grid grid-cols-2 gap-0.5 rounded-[12px] bg-card/85 p-0.5 shadow-[0_2px_6px_rgba(15,23,42,0.14)] backdrop-blur-sm"
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (active) return;
              hapticSelect();
              onChange(option.id);
            }}
            className={cn(
              'h-8 min-w-[3.75rem] rounded-[10px] px-3 text-[13px] font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function FurniturePurchaseSheet({
  furniture,
  item,
  balance,
  isGuest,
  frogIndices,
  onSelect,
  onClose,
}: {
  furniture: FurnitureState;
  item: FurnitureItem | null;
  balance: number;
  isGuest: boolean;
  frogIndices?: Partial<Record<WardrobeSlot, number>>;
  onSelect: (item: FurnitureItem) => void;
  onClose: () => void;
}) {
  const { catalog, owned, shelf, isPlus, buy, place, isPlaced, look } = furniture;
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<PreviewView>('room');
  const [night, setNight] = useState(() => isRoomNight());
  const previewLook = useMemo(
    () => (item ? placeFurniture(look, item) : null),
    [item, look],
  );

  const family = useMemo(() => {
    if (!item) return [];
    const key = furnitureFamilyKey(item);
    return groupFurnitureFamilies(
      catalog.filter(
        (entry) =>
          furnitureFamilyKey(entry) === key &&
          !entry.hidden &&
          (owned.has(entry.id) ||
            isFurnitureBuyable(entry, shelf, isPlus) ||
            isPlusFurnitureFamily(entry, shelf)),
      ),
    )[0]?.items ?? [];
  }, [item, catalog, owned, shelf, isPlus]);

  const sale = item ? furniture.data?.saleById?.[item.id] : undefined;
  const placed = item ? isPlaced(item) : false;
  const plusLocked = !!item && !isPlus && isPlusFurnitureFamily(item, shelf);

  return (
    <PurchaseSheet
      open={!!item}
      onClose={() => {
        setError(null);
        onClose();
      }}
      target={
        item
          ? {
              id: item.id,
              name: item.name,
              rarity: item.rarity as Rarity,
              price: isPlus && sale ? sale.price : item.priceFlies,
              originalPrice: isPlus && sale ? item.priceFlies : undefined,
              plusSale: !isPlus ? sale : undefined,
              slotLabel: FURNITURE_SPOT_LABEL[item.spot],
              giftKind: isFurnitureBuyable(item, shelf, isPlus) ? 'furniture' : undefined,
              plusLocked,
            }
          : null
      }
      preview={
        item ? (
          <span className="relative block h-full w-full">
            {view === 'room' && previewLook ? (
              <RoomPreview
                look={previewLook}
                spot={item.spot}
                frogIndices={frogIndices}
                night={night}
                onNightChange={setNight}
              />
            ) : (
              <FurnitureArt item={item} />
            )}
            <PreviewViewSwitch value={view} onChange={setView} />
          </span>
        ) : null
      }
      previewWide
      balance={balance}
      ownedCount={item && owned.has(item.id) ? 1 : 0}
      isGuest={isGuest}
      isPremium={isPlus}
      onUnlockPlus={() => {
        if (item && previewLook) useUIStore.getState().setPremiumModalOpen(true, sale ? 'shop_plus_sale' : 'shop_plus_slot', {
          kind: 'room', name: item.name, spot: item.spot, look: previewLook, frogIndices, night,
        });
      }}
      wishlist={false}
      repeatable={false}
      error={error}
      equipLabel={placed ? 'In your room' : 'Place in my room'}
      variants={family.map((entry) => ({ item: swatchItem(entry), owned: owned.has(entry.id) }))}
      onPickVariant={(id) => {
        const next = family.find((entry) => entry.id === id);
        if (next) {
          setError(null);
          onSelect(next);
        }
      }}
      onBuy={async () => {
        if (!item) return false;
        setError(null);
        const result = await buy(item);
        if (!result.ok) setError(result.error);
        return result.ok;
      }}
      onEquip={async () => {
        if (item && !placed) await place(item);
      }}
    />
  );
}
