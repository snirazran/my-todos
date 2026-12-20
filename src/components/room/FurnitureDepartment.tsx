'use client';

import React, { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/Icon';
import { FlyAmount } from '@/components/ui/FlyAmount';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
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
import { useCountdown } from '@/components/ui/skins/DailyDealsShelf';
import { hapticSelect, hapticTick } from '@/lib/haptics';
import { useFurniture } from '@/hooks/useFurniture';
import { RefreshButton, type RefreshState } from '@/components/ui/shop/ShopWindow';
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
  groupFurnitureFamilies,
  isFreeFurniture,
  isFurnitureBuyable,
  isPlusFurnitureFamily,
  lookPieceItem,
  placeFurniture,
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
              'flex min-w-0 items-center justify-center gap-2 rounded-[12px] text-[14px] font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              active
                ? 'bg-card text-primary shadow-[0_2px_0_0_rgba(15,23,42,0.08)]'
                : 'text-muted-foreground',
            )}
          >
            <Icon
              name={option.icon}
              className={cn('h-7 w-7 shrink-0', !active && 'opacity-60')}
            />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function FurnitureArt({ item, faded = false }: { item: FurnitureItem; faded?: boolean }) {
  const src = furnitureImageUrl(item);
  const wide = FURNITURE_WIDE_SPOTS.has(item.spot);
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      draggable={false}
      loading="lazy"
      className={cn(
        'pointer-events-none absolute select-none transition-[filter,opacity] duration-300',
        wide
          ? 'inset-0 h-full w-full object-cover'
          : item.spot === 'doormat'
            ? 'inset-x-[12%] top-1/2 h-auto w-[76%] -translate-y-1/2 object-contain'
            : 'inset-[11%] h-[78%] w-[78%] object-contain drop-shadow-[0_3px_3px_rgba(15,23,42,0.18)]',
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
      className="pointer-events-none absolute bottom-1 right-1 flex items-center gap-[3px] rounded-full bg-white/90 px-[5px] py-[4px] shadow-[0_1px_3px_rgba(15,23,42,0.18)] dark:bg-black/55"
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
  plus = false,
  hidePrice = false,
  onTap,
}: {
  family: FurnitureFamily;
  owned: Set<string>;
  balance: number | undefined;
  index: number;
  plus?: boolean;
  hidePrice?: boolean;
  onTap: (item: FurnitureItem) => void;
}) {
  const buyable = family.items.filter((item) => !isFreeFurniture(item));
  const rep = buyable.find((item) => !owned.has(item.id)) ?? buyable[0] ?? family.items[0];
  const allOwned = buyable.every((item) => owned.has(item.id));
  const affordable = balance === undefined || balance >= rep.priceFlies;
  const name = familyName(family);
  return (
    <button
      type="button"
      onClick={() => onTap(rep)}
      aria-label={`${name}, ${RARITY_CONFIG[rep.rarity].label}${family.items.length > 1 ? `, ${family.items.length} colors` : ''}, ${allOwned ? 'owned' : hidePrice ? 'Plus pick' : plus ? `Plus pick, ${rep.priceFlies} flies` : `${rep.priceFlies} flies`}`}
      style={{ animationDelay: `${Math.min(index, 11) * 35}ms` }}
      className="shop-tile-rise group flex w-full min-w-0 flex-col items-stretch gap-1 text-left outline-none [-webkit-tap-highlight-color:transparent]"
    >
      <TileArt
        rarity={rep.rarity}
        tone="closet"
        className="transition-transform duration-150 group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-primary group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background"
      >
        <span className={cn('absolute inset-0', allOwned && 'opacity-45')}>
          <FurnitureArt item={rep} />
        </span>
        {plus && !allOwned && (
          <Icon name="frogPlus" className="absolute right-0.5 top-0.5 h-7 w-7" />
        )}
        <ColourDots items={family.items} />
      </TileArt>
      <span className="flex h-6 items-center justify-center gap-1 text-[12.5px] font-black tabular-nums leading-none">
        {allOwned ? (
          <span className="flex items-center gap-1 text-muted-foreground/70">
            <Check className="h-3.5 w-3.5" strokeWidth={4} />
            Owned
          </span>
        ) : hidePrice ? (
          <span className="text-[12px] text-[#7a5410] dark:text-[#fde68a]">Plus</span>
        ) : (
          <FlyAmount
            amount={rep.priceFlies}
            size={15}
            className={affordable ? 'text-foreground' : 'text-muted-foreground'}
          />
        )}
      </span>
    </button>
  );
}

const PICK_GRID = 'grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-2.5';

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
    owned,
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
          <div key={`${Array.from(specialFamilies).join(',')}`} className={PICK_GRID}>
            {special.map((family, index) => (
              <FurnitureShopTile
                key={family.key}
                family={family}
                owned={owned}
                balance={balance}
                index={index}
                onTap={onOpen}
              />
            ))}
            {plusPicks.map((family, index) => (
              <FurnitureShopTile
                key={family.key}
                family={family}
                owned={owned}
                balance={balance}
                index={special.length + index}
                plus
                hidePrice={!isPlus}
                onTap={onOpen}
              />
            ))}
          </div>
        )}
      </section>

      <section aria-label="Everyday furniture" className="mt-6 md:mt-8">
        <ShelfHeader
          label={
            <span className="flex flex-col items-start leading-tight">
              <span>Everyday</span>
              <span className="mt-0.5 text-sm font-semibold normal-case tracking-normal text-muted-foreground">
                The pieces below are always available!
              </span>
            </span>
          }
          icon={<Icon name="closetRoom" className="mr-1 h-10 w-10 shrink-0" />}
          className="mb-4"
        />
        {loading ? (
          <GridSkeleton gridClass={gridClass} count={cols * 2} />
        ) : (
          <div className={gridClass}>
            {everyday.map((family, index) => (
              <FurnitureShopTile
                key={family.key}
                family={family}
                owned={owned}
                balance={balance}
                index={index}
                onTap={onOpen}
              />
            ))}
          </div>
        )}
      </section>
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
  const { catalog, look } = furniture;
  const options = [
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
  return (
    <FilterBar
      active={active}
      onChange={(next: FurnitureFilter) => {
        hapticTick();
        onChange(next);
      }}
      compact
      options={options}
    />
  );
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
      (item) => owned.has(item.id) && (filter === 'all' || item.spot === filter),
    );
    return mine.sort(
      (a, b) =>
        FURNITURE_SPOTS.indexOf(a.spot) - FURNITURE_SPOTS.indexOf(b.spot) ||
        rarityRank[b.rarity] - rarityRank[a.rarity] ||
        Number(!isFreeFurniture(b)) - Number(!isFreeFurniture(a)) ||
        a.name.localeCompare(b.name),
    );
  }, [catalog, owned, filter]);

  if (isLoading && !data) {
    return <GridSkeleton gridClass={gridClass} count={8} />;
  }

  const boughtAny = items.some((item) => !isFreeFurniture(item));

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
      {!boughtAny && (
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
              price: item.priceFlies,
              slotLabel: FURNITURE_SPOT_LABEL[item.spot],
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
        if (item && previewLook) useUIStore.getState().setPremiumModalOpen(true, 'shop_plus_slot', {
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
