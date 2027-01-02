'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/Icon';
import { FurnitureArt } from '@/components/room/FurnitureArt';
import type { Department, Place } from '@/lib/places';
import { EverydayShelf, PlusHero, PlusShelf, ShopCard, topPlusPick } from '@/components/ui/shop/ShopShelves';
import { PICK_GRID } from '@/components/ui/shop/shopGrid';
import {
  ClosetEmptyPrompt,
  NewTag,
  ShelfHeader,
  TileArt,
  TileCount,
  useShelfGrid,
} from '@/components/ui/skins/DressingRoom';
import { FilterBar } from '@/components/ui/skins/FilterBar';
import { isRoomNight } from '@/lib/room/roomStore';
import { PurchaseSheet, type LookOffer, type PurchaseNeighbor } from '@/components/ui/skins/PurchaseSheet';
import { useGiftMode } from '@/components/ui/friends/GiftMode';
import { useCountdown } from '@/components/ui/skins/DailyDealsShelf';
import { hapticSelect, hapticTick } from '@/lib/haptics';
import { useFurniture, type useFurnitureArrivals } from '@/hooks/useFurniture';
import type { SellerOffer } from '@/components/ui/shop/ShopStall';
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
  furnitureThemeName,
  type FurnitureDiscount,
  type FurnitureFamily,
  type FurnitureItem,
  type FurnitureSpot,
} from '@/lib/room/furniture';

export { FurnitureArt };

const DEPARTMENTS: { id: Department; label: string; icon: 'wardrobe' | 'closetRoom' }[] = [
  { id: 'clothes', label: 'Clothes', icon: 'wardrobe' },
  { id: 'furniture', label: 'Furniture', icon: 'closetRoom' },
];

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
  return (
    <div
      role="tablist"
      aria-label="Department"
      className={cn('grid h-12 grid-cols-2 grid-rows-1 gap-1 rounded-[16px] bg-muted p-1', className)}
    >
      {DEPARTMENTS.map((option) => {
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
              'flex min-w-0 items-center justify-center gap-2 rounded-[12px] text-[14px] font-black [@container(min-width:226px)_and_(max-width:280px)]:gap-1 [@container(min-width:226px)_and_(max-width:280px)]:text-xs [@container(max-width:225px)]:flex-col [@container(max-width:225px)]:gap-0.5 [@container(max-width:225px)]:text-[11px] [@container(max-width:225px)]:leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              active
                ? 'bg-card text-primary shadow-[0_0_4px_rgba(15,23,42,0.12)]'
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

export function DepartmentHeader({
  value,
  place,
  waiting = 0,
  onChange,
}: {
  value: Department;
  place: Place;
  waiting?: number;
  onChange: (next: Department) => void;
}) {
  const here = DEPARTMENTS.find((entry) => entry.id === value)!;
  const other = DEPARTMENTS.find((entry) => entry.id !== value)!;
  return (
    <div className="flex h-12 items-center justify-between gap-2">
      <h2 className="min-w-0 truncate text-xl font-black tracking-tight [@container(max-width:168px)]:sr-only">{here.label}</h2>
      <button
        type="button"
        aria-label={`Go to ${other.label.toLowerCase()} ${place}${waiting > 0 ? `, ${waiting} new` : ''}`}
        onClick={() => {
          hapticSelect();
          onChange(other.id);
        }}
        className="relative ml-auto flex h-11 shrink-0 items-center gap-1.5 rounded-[14px] border border-border bg-card pl-2.5 pr-1.5 text-sm font-black text-foreground shadow-[0_2px_0_hsl(var(--border))] transition-transform active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Icon name={other.icon} className="size-7 shrink-0 [@container(min-width:186px)_and_(max-width:232px)]:hidden" />
        <span className="[@container(max-width:185px)]:sr-only">{other.label}</span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" strokeWidth={3} />
        {waiting > 0 && (
          <span aria-hidden className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-black text-white ring-2 ring-background dark:bg-rose-400 dark:text-rose-950">
            {waiting > 9 ? '9+' : waiting}
          </span>
        )}
      </button>
    </div>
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
      tall fullBleed={wide} colors={family.items.length}
      swatches={family.items.length > 1 && <ColourDots items={family.items} />}>
      <span className={cn('absolute inset-0', !wide && 'top-3.5 bottom-[calc(5%+2rem)]')}>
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
type FurnitureArrivals = ReturnType<typeof useFurnitureArrivals>;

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
    id: item.id,
    name: familyName(family),
    image: furnitureImageUrl(item) ?? undefined,
    swatch: FURNITURE_WIDE_SPOTS.has(item.spot),
    art: <FurnitureArt item={item} />,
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

  const plusHero = topPlusPick(
    plusPicks,
    (family) => family.items[0].rarity,
    (family) => family.items.every((item) => owned.has(item.id)),
  );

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
              <PlusShelf hero={plusHero && (
                <PlusHero name={familyName(plusHero)} rarity={plusHero.items[0].rarity} action="See it in my room"
                  price={isPlus ? plusHero.items[0].priceFlies : undefined}
                  onTap={() => onOpen(plusHero.items.find((item) => !owned.has(item.id)) ?? plusHero.items[0])}>
                  <span className="relative block h-[74%] w-full self-start"><FurnitureArt item={plusHero.items[0]} /></span>
                </PlusHero>
              )}>
                {plusPicks.filter((family) => family !== plusHero).map((family, index) => (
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
        items={everyday} categories={furnitureCategories(furniture)}
        category={(family) => family.items[0].spot}
        loading={loading && <GridSkeleton gridClass={PICK_GRID} count={12} />}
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
  arrivals,
  active,
  onChange,
}: {
  furniture: FurnitureState;
  arrivals: FurnitureArrivals;
  active: FurnitureFilter;
  onChange: (next: FurnitureFilter) => void;
}) {
  const badges: Partial<Record<FurnitureFilter, number>> = {};
  furniture.catalog.forEach((item) => {
    if (item.spot === active || !arrivals.isNew(item.id) || furniture.isPlaced(item)) return;
    badges[item.spot] = (badges[item.spot] ?? 0) + 1;
  });
  return (
    <FilterBar
      badges={badges}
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
  arrivals,
  filter,
  onVisitShop,
  onPlaced,
}: {
  furniture: FurnitureState;
  arrivals: FurnitureArrivals;
  filter: FurnitureFilter;
  onVisitShop: () => void;
  onPlaced: (item: FurnitureItem) => void;
}) {
  const { catalog, owned, counts, isPlaced, place, isLoading, data } = furniture;
  const { gridClass } = useShelfGrid();

  const items = useMemo(() => {
    const available = catalog.filter((item) => owned.has(item.id));
    const collectedSpots = new Set(
      available.filter((item) => !isFreeFurniture(item)).map((item) => item.spot),
    );
    const mine = available.filter(
      (item) =>
        (filter === 'all' || item.spot === filter) &&
        (collectedSpots.has(item.spot) || !isPlaced(item)),
    );
    return mine.sort(
      (a, b) =>
        Number(arrivals.arrived.has(b.id)) - Number(arrivals.arrived.has(a.id)) ||
        FURNITURE_SPOTS.indexOf(a.spot) - FURNITURE_SPOTS.indexOf(b.spot) ||
        rarityRank[b.rarity] - rarityRank[a.rarity] ||
        a.name.localeCompare(b.name),
    );
  }, [catalog, owned, filter, isPlaced, arrivals.arrived]);

  if (isLoading && !data) {
    return <GridSkeleton gridClass={gridClass} count={8} />;
  }

  return (
    <div className="pb-4">
      <div className={gridClass}>
        {items.map((item) => {
          const placed = isPlaced(item);
          const isNew = !placed && arrivals.isNew(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-label={`${item.name}${placed ? ', in your room' : isNew ? ', new' : ''}`}
              aria-pressed={placed}
              onClick={() => {
                if (placed) return;
                hapticSelect();
                arrivals.markTried(item.id);
                onPlaced(item);
                void place(item);
              }}
              className="group block w-full"
            >
              <TileArt
                rarity={item.rarity}
                tone="plain"
                className={cn(
                  'transition-transform duration-150 group-active:scale-95',
                  placed && 'ring-2 ring-primary',
                )}
              >
                <FurnitureArt item={item} />
                {placed ? <PlacedCheck /> : isNew && <NewTag />}
                <TileCount count={counts[item.id] ?? 0} onPicture />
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

const LOOK_PIECES = 4;
const FREE_BETWEEN_PLUS = 3;

function furnitureShelf({ catalog, owned, shelf, isPlus }: FurnitureState) {
  const families = groupFurnitureFamilies(
    catalog.filter((item) => !item.hidden && !isFreeFurniture(item)),
  );
  const rows = families.flatMap((family) => {
    const item = family.items.find((entry) => !owned.has(entry.id));
    if (!item) return [];
    const plus = isPlusFurnitureFamily(item, shelf);
    if (!plus && !isFurnitureBuyable(item, shelf, isPlus)) return [];
    const started = family.items.some((entry) => owned.has(entry.id));
    return [{ key: family.key, item, items: family.items.filter((entry) => !owned.has(entry.id)), started, plus, locked: plus && !isPlus }];
  });
  const rank = new Map([...shelf.free, ...shelf.plus].map((key, index) => [key, index]));
  return rows.sort((a, b) =>
    (rank.get(a.key) ?? rank.size) - (rank.get(b.key) ?? rank.size) ||
    rarityRank[a.item.rarity] - rarityRank[b.item.rarity] ||
    FURNITURE_SPOTS.indexOf(a.item.spot) - FURNITURE_SPOTS.indexOf(b.item.spot) ||
    a.item.theme.localeCompare(b.item.theme));
}

type FurnitureRow = ReturnType<typeof furnitureShelf>[number];

function weavePlus(rows: FurnitureRow[]) {
  const plus = rows.filter((row) => row.plus);
  const woven: FurnitureRow[] = [];
  rows.filter((row) => !row.plus).forEach((row, index) => {
    woven.push(row);
    if ((index + 1) % FREE_BETWEEN_PLUS === 0) woven.push(...plus.splice(0, 1));
  });
  return [...woven, ...plus];
}

function matchingFurniture(rows: FurnitureRow[], item: FurnitureItem, balance: number) {
  const others = rows
    .filter((row) => !row.locked && !row.started && row.item.spot !== item.spot)
    .map((row) => ({ ...row, item: row.items.find((entry) => entry.colour === item.colour) ?? row.item }));
  const themed = others.filter((row) => row.item.theme === item.theme);
  const near = (row: FurnitureRow) => Math.abs(row.item.priceFlies - item.priceFlies);
  const choices = themed.length ? themed : others.slice().sort((a, b) =>
    Number(b.item.priceFlies <= balance) - Number(a.item.priceFlies <= balance) || near(a) - near(b));
  const spots = new Set<FurnitureSpot>();
  const picks = choices.filter((row) => !spots.has(row.item.spot) && spots.add(row.item.spot));
  return { picks: picks.slice(0, LOOK_PIECES), themed: themed.length > 0 };
}

export function FurniturePurchaseSheet({
  furniture,
  item,
  balance,
  isGuest,
  frogIndices,
  onSelect,
  onClose,
  onVisitShop,
}: {
  furniture: FurnitureState;
  item: FurnitureItem | null;
  balance: number;
  isGuest: boolean;
  frogIndices?: Partial<Record<WardrobeSlot, number>>;
  onSelect: (item: FurnitureItem) => void;
  onClose: () => void;
  onVisitShop?: () => void;
}) {
  const { catalog, owned, shelf, isPlus, buy, place, isPlaced, look } = furniture;
  const [error, setError] = useState<string | null>(null);
  const [route, setRoute] = useState<FurnitureRow[]>([]);
  const previewLook = useMemo(
    () => (item ? placeFurniture(look, item) : null),
    [item, look],
  );
  const rows = useMemo(() => furnitureShelf(furniture), [furniture]);
  const itemKey = item && furnitureFamilyKey(item);
  const isOpen = !!item;
  useEffect(() => {
    setRoute((current) => {
      if (!isOpen) return [];
      return current.length ? current : weavePlus(rows);
    });
  }, [isOpen, rows]);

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
  const plusPick = !!item && isPlusFurnitureFamily(item, shelf);
  const plusLocked = plusPick && !isPlus;

  const priceOf = (entry: FurnitureItem) =>
    isPlus ? furniture.data?.saleById?.[entry.id]?.price ?? entry.priceFlies : entry.priceFlies;
  const open = (next: FurnitureItem) => {
    hapticSelect();
    setError(null);
    onSelect(next);
  };
  const describeLook = (): LookOffer | undefined => {
    if (!item) return;
    const match = matchingFurniture(rows, item, balance);
    const themeName = furnitureThemeName(item.theme);
    const browsing = (plusLocked && !owned.has(item.id)) || !match.picks.length;
    const picks = browsing
      ? rows.filter((row) => row.plus && row.key !== itemKey)
      : match.picks;
    if (!picks.length) return;
    const theme = groupFurnitureFamilies(
      catalog.filter((entry) => !entry.hidden && !isFreeFurniture(entry) && entry.theme === item.theme),
    );
    const collected = theme.filter(({ items }) => items.some((entry) => owned.has(entry.id))).length;
    const counted = !!themeName && !plusLocked && (match.themed || collected === theme.length);
    return {
      title: browsing ? 'More with Plus'
        : match.themed && themeName ? `Complete ${themeName}` : 'More for your room',
      mode: browsing ? 'browse' : 'add',
      set: counted ? { owned: collected, total: theme.length } : null,
      pieces: picks.map((row) => ({
        id: row.item.id,
        name: row.item.name,
        rarity: row.item.rarity,
        price: priceOf(row.item),
        locked: row.locked,
        art: <FurnitureArt item={row.item} />,
        furniture: row.item,
      })),
      onOpen: ({ furniture: next }) => next && open(next),
    };
  };
  const walk = route.filter((row) => row.key === itemKey || !owned.has(row.item.id));
  const at = walk.findIndex((row) => row.key === itemKey);
  const neighbor = (step: number): PurchaseNeighbor | undefined => {
    if (at < 0 || walk.length < 3) return;
    const row = walk[(at + step + walk.length) % walk.length];
    return {
      id: row.item.id,
      name: row.item.name,
      rarity: row.item.rarity,
      plus: row.plus,
      art: <FurnitureArt item={row.item} />,
      open: () => open(row.item),
    };
  };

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
              plus: plusPick,
              plusLocked,
              leavesAt: plusPick || furniture.specialFamilies.has(furnitureFamilyKey(item)) ? furniture.endsAt : undefined,
              notInShop: !!furniture.data && !owned.has(item.id) && !plusPick && !isFurnitureBuyable(item, shelf, isPlus),
            }
          : null
      }
      scene={item && previewLook ? {
        kind: 'room',
        look: previewLook,
        spot: item.spot,
        frogIndices,
        art: <FurnitureArt item={item} />,
      } : undefined}
      look={describeLook()}
      neighbors={{ prev: neighbor(-1), next: neighbor(1) }}
      equipped={placed}
      onVisitShop={onVisitShop}
      balance={balance}
      ownedCount={item && owned.has(item.id) ? 1 : 0}
      isGuest={isGuest}
      isPremium={isPlus}
      onUnlockPlus={() => {
        if (item && previewLook) useUIStore.getState().setPremiumModalOpen(true, sale ? 'shop_plus_sale' : 'shop_plus_slot', {
          kind: 'room', name: item.name, spot: item.spot, look: previewLook, frogIndices, night: isRoomNight(),
        });
      }}
      wishlist={false}
      repeatable={false}
      error={error}
      equipLabel="Place in my room"
      variants={family.map((entry) => ({ item: swatchItem(entry), owned: owned.has(entry.id) }))}
      onPickVariant={(id) => {
        const next = family.find((entry) => entry.id === id);
        if (next) {
          setError(null);
          onSelect(next);
        }
      }}
      onBuy={async (extras) => {
        if (!item) return false;
        setError(null);
        const pieces = extras.flatMap((piece) => piece.furniture ?? []);
        const result = await buy(owned.has(item.id) ? pieces : [item, ...pieces]);
        if (!result.ok) setError(result.error);
        return result.ok;
      }}
      onEquip={async (extras) => {
        if (item) await place(item, ...extras.flatMap((piece) => piece.furniture ?? []));
      }}
    />
  );
}
