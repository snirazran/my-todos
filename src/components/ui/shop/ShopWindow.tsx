'use client';
import { GiftModeBanner, useGiftMode } from '@/components/ui/friends/GiftMode';

import { ShopTryOn, type ShopLook } from './ShopTryOn';
import { EverydayShelf, PlusHero, PlusShelf, ShopCard, topPlusPick } from './ShopShelves';
import { PICK_GRID } from './shopGrid';
import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import { itemArtSmall } from '@/components/ui/skins/ItemArt';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpToLine, Check, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/Icon';
import { AdPlayIcon } from '@/components/ui/AdPlayIcon';
import { rewardedAdsAvailable } from '@/lib/ads';
import { FlyCounter } from '@/components/ui/FlyCounter';
import { useReducedMotion } from 'framer-motion';
import { ShopStall, type SellerOffer } from '@/components/ui/shop/ShopStall';
import { useSheetStore } from '@/lib/sheetStore';
import type { MerchantContext } from '@/lib/skins/merchantLines';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { ShopGiftTile } from '@/components/ui/shop/ShopGiftPopup';
import { LilyPadCard } from '@/components/ui/streak/LilyPadCard';
import {
  BackgroundArt,
  ItemArt,
  ShelfHeader,
  shelfActionClass,
} from '@/components/ui/skins/DressingRoom';
import { ROUND_BUTTON } from '@/components/ui/skins/WardrobeMobileChrome';
import { VariantDots } from '@/components/ui/skins/VariantSwatch';
import { useCountdown } from '@/components/ui/skins/DailyDealsShelf';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import {
  isTradeOnlyRarity,
  type ItemDef,
  type Rarity,
} from '@/lib/skins/catalog';
import { DEFAULT_SHOP_SALES } from '@/lib/skins/shopSales';
import { itemTileKey } from '@/lib/skins/fittingRoom';
import { isEverydayItem, isShopBuyable, type DailyDeal } from '@/lib/skins/dailyDeal';
import type { BackgroundItem } from '@/hooks/useBackgrounds';
import type { ShopGiftStatus } from '@/lib/economy/shopGift';
import { warmFrogStamps, type FrogStampIndices } from '@/lib/frogStampEngine';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import { useBackgroundsHidden } from '@/hooks/useRoomConcept';

type ShopEntry =
  | { kind: 'item'; key: string; item: ItemDef; rarity: Rarity; price: number }
  | { kind: 'bg'; key: string; bg: BackgroundItem; rarity: Rarity; price: number };

const CLOTHES_CATEGORIES = [
  { id: 'all', label: 'All', icon: <Icon name="closetAll" /> },
  { id: 'skin', label: 'Skins', icon: <Icon name="closetSkins" /> },
  { id: 'hat', label: 'Hats', icon: <Icon name="closetHats" /> },
  { id: 'body', label: 'Outfits', icon: <Icon name="closetBody" /> },
  { id: 'hand_item', label: 'Held items', icon: <Icon name="closetHeld" /> },
  { id: 'container', label: 'Packs', icon: <Icon name="closetPacks" /> },
  { id: 'bg', label: 'Backgrounds', icon: <Icon name="closetBackgrounds" /> },
];

type PickRow = { deal: DailyDeal; item: ItemDef };

function entryTileKey(entry: ShopEntry) {
  return entry.kind === 'item' ? itemTileKey(entry.item) : entry.key;
}

function groupRows<T>(rows: T[], keyOf: (row: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return Array.from(groups.values());
}

function stableRank(id: string, seed = 0) {
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function ShopTile({ entry, variants, ...props }: {
  entry: ShopEntry;
  variants?: ItemDef[];
} & Omit<React.ComponentProps<typeof ShopCard>, 'name' | 'rarity' | 'price' | 'children'>) {
  return (
    <ShopCard {...props}
      name={entry.kind === 'item' ? entry.item.name : entry.bg.name}
      rarity={entry.rarity} price={entry.price} fullBleed={entry.kind === 'bg'}
      colors={variants?.length}
      swatches={variants && variants.length > 1 && <VariantDots items={variants} className="bottom-auto top-1.5" />}>
      {entry.kind === 'item' ? (
        <span className={cn('absolute inset-x-0', ITEM_ART[`${entry.item.slot}:${entry.item.riveIndex}`]
          ? 'top-0 bottom-[22%]' : '-top-[12%] bottom-[18%]')}>
          <ItemArt item={entry.item} />
        </span>
      ) : (
        <span className="absolute inset-0"><BackgroundArt bg={entry.bg} /></span>
      )}
    </ShopCard>
  );
}

function GridSkeleton({ gridClass, count }: { gridClass: string; count: number }) {
  return (
    <div className={gridClass}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="skeleton block aspect-[6/7] w-full rounded-2xl" />
      ))}
    </div>
  );
}

function ShopBackToTop() {
  const [visible, setVisible] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const scroller = document.getElementById('main-scroll');
    const target = scroller ?? window;
    const update = () => setVisible((scroller?.scrollTop ?? window.scrollY) > Math.min(window.innerHeight * 0.75, 550));
    update();
    target.addEventListener('scroll', update, { passive: true });
    return () => target.removeEventListener('scroll', update);
  }, []);
  if (!visible) return null;
  return (
    <button type="button" aria-label="Back to top of shop"
      onClick={() => (document.getElementById('main-scroll') ?? window).scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' })}
      className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-20 grid size-11 place-items-center rounded-2xl border-2 border-white bg-[#447d3f] text-white shadow-[0_3px_0_#2c511a,0_5px_12px_#12290730] active:translate-y-0.5 active:shadow-none md:bottom-6 md:right-6">
      <ArrowUpToLine size={22} strokeWidth={2.75} />
    </button>
  );
}

export type RefreshState = 'free' | 'ad' | 'plus' | 'spent';

const REFRESH_LABEL: Record<RefreshState, string> = {
  free: "Refresh today's picks for free",
  ad: "Watch a short ad to refresh today's picks",
  plus: "Get more refreshes of today's picks with Plus",
  spent: 'No refreshes left today',
};

export function RefreshButton({
  state,
  busy,
  onClick,
}: {
  state: RefreshState;
  busy: boolean;
  onClick: () => void;
}) {
  const spent = state === 'spent';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || spent}
      aria-label={REFRESH_LABEL[state]}
      className={cn('group', shelfActionClass(spent ? 'quiet' : 'primary'), spent && 'opacity-60')}
    >
      <RefreshCw
        className={cn(
          'h-3.5 w-3.5 transition-transform duration-300 ease-out group-active:rotate-90',
          busy && 'animate-spin',
        )}
        strokeWidth={3}
      />
      {spent ? 'Refreshed' : 'Refresh'}
      {state === 'free' && (
        <span className="narrow:hidden text-[10px] uppercase tracking-[0.06em] opacity-70">Free</span>
      )}
      {state === 'ad' && <AdPlayIcon className="h-3.5 w-3.5" strokeWidth={2.75} />}
      {state === 'plus' && <Icon name="frogPlus" className="-my-1 -mr-1 h-5 w-5" />}
    </button>
  );
}

export function ShopWindow({
  loading,
  balance,
  catalog,
  backgrounds,
  inventory,
  bgInventory,
  deals,
  everydayIds,
  isPremium,
  isGuest,
  rerollsLeft,
  rerollFree,
  rerolling,
  wishlistedIds,
  shopGift,
  departmentSwitch,
  furniture,
  furnitureOffer,
  look,
  onOpenItem,
  onOpenBackground,
  onReroll,
  onPlus,
  onClaimGift,
  onOpenCatalog,
  onGetFlies,
}: {
  loading: boolean;
  balance: number | undefined;
  catalog: ItemDef[];
  backgrounds: BackgroundItem[];
  inventory: Record<string, number>;
  bgInventory: Record<string, number>;
  deals: DailyDeal[];
  everydayIds?: string[];
  isPremium: boolean;
  isGuest: boolean;
  rerollsLeft: number;
  rerollFree: boolean;
  rerolling: boolean;
  wishlistedIds: ReadonlySet<string>;
  shopGift?: ShopGiftStatus;
  departmentSwitch?: React.ReactNode;
  furniture?: React.ReactNode;
  furnitureOffer?: SellerOffer;
  look: ShopLook;
  onOpenItem: (
    item: ItemDef,
    dealPrice: number | null,
    variants?: { item: ItemDef; dealPrice: number | null }[],
  ) => void;
  onOpenBackground: (bg: BackgroundItem) => void;
  onReroll: () => void;
  onPlus: (placement: string, item?: ItemDef) => void;
  onClaimGift: () => void;
  onOpenCatalog: () => void;
  onGetFlies: (lookTotal?: number) => void;
}) {
  const giftMode = useGiftMode();
  const trying = look.active && !furniture && !giftMode;
  const byId = useMemo(() => new Map(catalog.map((item) => [item.id, item])), [catalog]);
  const backgroundsHidden = useBackgroundsHidden();
  const isMd = useMediaQuery('(min-width: 768px)');
  const pickCols = isMd ? 6 : 3;

  const sale = deals.find((deal) => deal.sale);
  const saleItem = sale ? byId.get(sale.itemId) : undefined;
  const special = useMemo(
    () =>
      deals
        .map((deal) => ({ deal, item: byId.get(deal.itemId) }))
        .filter((row): row is { deal: DailyDeal; item: ItemDef } => !!row.item),
    [deals, byId],
  );
  const freePicks = useMemo(
    () => groupRows(special.filter(({ deal }) => !deal.plusOnly), ({ item }) => itemTileKey(item)),
    [special],
  );
  const plusPicks = useMemo(
    () => groupRows(special.filter(({ deal }) => deal.plusOnly), ({ item }) => itemTileKey(item)),
    [special],
  );
  const endsAt = deals[0]?.endsAt;
  const countdown = useCountdown(endsAt);
  const dealsKey = deals.map((deal) => deal.itemId).join(',');
  const covered = useSheetStore((state) => state.count > 0);
  const [saleWaiting, setSaleWaiting] = useState(false);
  const balanceBeforeSale = useRef(balance);
  if (!covered && !saleWaiting) balanceBeforeSale.current = balance;
  const shownBalance = saleWaiting ? balanceBeforeSale.current : balance;
  const refreshState: RefreshState | null =
    isGuest || special.length === 0
      ? null
      : isPremium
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

  const stripRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [stripShown, setStripShown] = useState(false);
  const docked = stripShown && !isMd && !isGuest && !trying;
  useEffect(() => {
    if (isMd || isGuest || trying) return;
    const scroller = document.getElementById('main-scroll');
    const target: HTMLElement | Window = scroller ?? window;
    let frame = 0;
    const update = () => {
      frame = 0;
      const strip = stripRef.current;
      const sheet = sheetRef.current;
      if (!strip || !sheet) return;
      const stripBottom = strip.getBoundingClientRect().bottom;
      setStripShown(sheet.getBoundingClientRect().top <= stripBottom + 4);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    const size = new ResizeObserver(() => {
      const strip = stripRef.current;
      if (strip) sheetRef.current?.style.setProperty('--balance-width', `${strip.offsetWidth}px`);
      update();
    });
    if (stripRef.current) size.observe(stripRef.current);
    target.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      target.removeEventListener('scroll', onScroll);
      size.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [isMd, isGuest, trying]);

  // Read the scroll position before removing the merchant. Once the page
  // shrinks the browser may already have clamped it to a lower maximum.
  const pinnedOffset = useRef<number | null>(null);
  const toggleFitting = () => {
    const sheet = sheetRef.current;
    const scroller = document.getElementById('main-scroll') ?? document.scrollingElement;
    if (sheet && scroller) {
      const collapsed = sheet.offsetTop;
      pinnedOffset.current = scroller.scrollTop > collapsed ? scroller.scrollTop - collapsed : 0;
    }
    look.change(trying ? null : []);
  };
  React.useLayoutEffect(() => {
    const scroller = document.getElementById('main-scroll') ?? document.scrollingElement;
    const sheet = sheetRef.current;
    const offset = pinnedOffset.current;
    if (!scroller || !sheet || offset === null) return;
    pinnedOffset.current = null;
    scroller.scrollTop = offset ? offset + sheet.offsetTop : 0;
  }, [trying, isMd, isGuest]);

  const frozenEveryday = useRef<Set<string> | null>(null);
  const [shuffleSeed] = useState(() => Math.floor(Math.random() * 0x7fffffff));
  const everyday = useMemo<ShopEntry[][]>(() => {
    if (loading) return [];
    const ids = everydayIds
      ? new Set(everydayIds)
      : new Set(
          catalog
            .filter((item) => isShopBuyable(item) && isEverydayItem(item, DEFAULT_SHOP_SALES))
            .map((item) => item.id),
        );
    const entries: ShopEntry[] = [];
    for (const item of catalog) {
      if (!ids.has(item.id) || item.rarity === 'legendary') continue;
      entries.push({
        kind: 'item',
        key: `item:${item.id}`,
        item,
        rarity: item.rarity,
        price: item.priceFlies ?? 0,
      });
    }
    for (const bg of backgroundsHidden || giftMode ? [] : backgrounds) {
      const rarity = bg.rarity as Rarity;
      if (rarity === 'legendary' || isTradeOnlyRarity(rarity) || !((bg.priceFlies ?? 0) > 0)) continue;
      entries.push({ kind: 'bg', key: `bg:${bg.id}`, bg, rarity, price: bg.priceFlies ?? 0 });
    }
    const tiles = groupRows(entries, entryTileKey);
    const unowned = (entry: ShopEntry) =>
      entry.kind === 'item'
        ? (inventory[entry.item.id] ?? 0) <= 0
        : (bgInventory[entry.bg.id] ?? 0) <= 0;
    if (!frozenEveryday.current) {
      frozenEveryday.current = new Set(
        tiles.filter((tile) => tile.some(unowned)).map((tile) => entryTileKey(tile[0])),
      );
    }
    const keep = frozenEveryday.current;
    return tiles
      .filter((tile) => giftMode || keep.has(entryTileKey(tile[0])))
      .sort(
        (a, b) =>
          stableRank(entryTileKey(a[0]), shuffleSeed) - stableRank(entryTileKey(b[0]), shuffleSeed),
      );
  }, [loading, everydayIds, catalog, backgrounds, backgroundsHidden, inventory, bgInventory, shuffleSeed, giftMode]);

  const pickWarmList = useMemo<FrogStampIndices[]>(
    () => special.map(({ item }) => ({ [item.slot]: item.riveIndex })),
    [special],
  );
  const everydayWarmList = useMemo(() => {
    const list: FrogStampIndices[] = [];
    for (const entry of everyday.flat()) {
      if (entry.kind === 'item') list.push({ [entry.item.slot]: entry.item.riveIndex });
    }
    return list;
  }, [everyday]);

  useEffect(() => {
    if (pickWarmList.length === 0 && everydayWarmList.length === 0) return;
    const cancels: (() => void)[] = [];
    const timer = window.setTimeout(() => {
      const width = Math.min(window.innerWidth, 768) - 48;
      const stampSize = (columns: number) =>
        Math.round(Math.min(150, width / columns) * 1.24 * riveDevicePixelRatio());
      cancels.push(warmFrogStamps(pickWarmList, stampSize(pickCols)));
      cancels.push(warmFrogStamps(everydayWarmList, stampSize(pickCols)));
    }, 250);
    return () => {
      window.clearTimeout(timer);
      cancels.forEach((cancel) => cancel());
    };
  }, [pickWarmList, everydayWarmList, pickCols]);

  const owns = (item: ItemDef) => !giftMode && (inventory[item.id] ?? 0) > 0;
  const canAfford = (price: number) => balance === undefined || balance >= price;
  const featured = !loading && !furniture && sale && saleItem && !owns(saleItem) && sale.discountPercent > 0
    ? { item: saleItem, deal: sale }
    : null;

  const gated = (deal: DailyDeal) => !isPremium && deal.plusOnly;
  const pickDealPrice = (deal: DailyDeal) => (deal.onSale ? deal.dealPrice : null);

  // The shelf and the keeper both open the same fitting room. Only the
  // explicit Plus action inside the preview opens the offer.
  const openPick = ({ item, deal }: PickRow, group: PickRow[]) => {
    const options = group.filter((row) => owns(row.item) || !gated(row.deal));
    const variants = options.length > 1 && (owns(item) || !gated(deal))
      ? options.map((row) => ({ item: row.item, dealPrice: pickDealPrice(row.deal) }))
      : undefined;
    onOpenItem(item, pickDealPrice(deal), variants);
  };

  const offer: SellerOffer | undefined = furniture ? furnitureOffer : featured ? {
    id: featured.item.id,
    name: featured.item.name,
    image: itemArtSmall(featured.item),
    art: <ItemArt item={featured.item} frogScale="124%" />,
    price: featured.deal.dealPrice,
    percent: featured.deal.discountPercent,
    isPremium,
    action: 'Try it on',
    onPreview: () => {
      const group = freePicks.find((rows) => rows.some(({ item }) => item.id === featured.item.id));
      openPick(featured, group ?? [featured]);
    },
  } : undefined;

  const merchantContext: MerchantContext = {
    furniture: !!furniture,
    giftMode: !!giftMode,
    isPremium,
    balance,
    wishlistInShop: special.some(({ item }) => wishlistedIds.has(item.id) && !owns(item)),
    endsAt,
    offer: giftMode ? undefined : offer,
  };

  const togglePreview = (item: ItemDef) => {
    const others = look.items.filter((piece) => piece.slot !== item.slot);
    look.change(look.items.some((piece) => piece.id === item.id) ? others : [...others, item]);
  };

  const viewPreviewItem = (item: ItemDef) => {
    const group = [...freePicks, ...plusPicks].find((rows) => rows.some((row) => row.item.id === item.id));
    const row = group?.find((pick) => pick.item.id === item.id);
    if (row && group) {
      openPick(row, group);
      return;
    }
    const variants = everyday.find((entries) => entries.some((entry) => entry.kind === 'item' && entry.item.id === item.id))
      ?.flatMap((entry) => entry.kind === 'item' ? [{ item: entry.item, dealPrice: null }] : []);
    onOpenItem(item, null, variants);
  };

  const pickTile = (group: PickRow[], index: number) => {
    const rep = group.find(({ item }) => !owns(item)) ?? group[0];
    const { deal, item } = rep;
    const price = deal.sale ? deal.dealPrice : deal.priceFlies;
    const multi = group.length > 1;
    return (
      <ShopTile
        key={itemTileKey(group[0].item)}
        index={index}
        entry={{ kind: 'item', key: item.id, item, rarity: item.rarity, price }}
        owned={group.every((row) => owns(row.item))}
        plus={deal.plusOnly}
        discount={deal.sale ? deal.discountPercent : undefined}
        plusPrice={deal.sale && !isPremium}
        hidePrice={deal.plusOnly && !isPremium}
        wished={group.some((row) => wishlistedIds.has(row.item.id) || row.deal.wishlistSlot)}
        affordable={canAfford(price)}
        variants={multi ? group.map((row) => row.item) : undefined}
        trying={trying && item.slot !== 'container' ? look.items.some((piece) => piece.id === item.id) : undefined}
        onTap={() => trying && item.slot !== 'container' ? togglePreview(item) : openPick(rep, group)}
      />
    );
  };

  const plusHero = topPlusPick(plusPicks, ([row]) => row.item.rarity, (group) => group.every((row) => owns(row.item)));
  const plusHeroTile = () => {
    if (!plusHero) return;
    const row = plusHero.find(({ item }) => !owns(item)) ?? plusHero[0];
    const { item, deal } = row;
    const worn = look.items.some((piece) => piece.id === item.id);
    return (
      <PlusHero name={item.name} rarity={item.rarity} pad action={trying && worn ? 'Take it off' : 'Try it on'}
        price={isPremium ? (deal.onSale ? deal.dealPrice : deal.priceFlies) : undefined}
        trying={trying ? worn : undefined}
        onTap={() => trying ? togglePreview(item) : openPick(row, plusHero)}>
        <FrogSnapshot indices={{ ...look.indices, [item.slot]: item.riveIndex }} width="100%" height="100%" visualOffsetY={0} />
      </PlusHero>
    );
  };

  const everydayTile = (group: ShopEntry[]) => {
    const isOwned = (entry: ShopEntry) =>
      entry.kind === 'item' ? owns(entry.item) : (bgInventory[entry.bg.id] ?? 0) > 0;
    const entry = group.find((member) => !isOwned(member)) ?? group[0];
    const items = group.flatMap((member) => (member.kind === 'item' ? [member.item] : []));
    const multi = items.length > 1;
    return (
      <ShopTile
        key={entryTileKey(group[0])}
        entry={entry}
        owned={group.every(isOwned)}
        wished={items.some((item) => wishlistedIds.has(item.id))}
        affordable={canAfford(entry.price)}
        variants={multi ? items : undefined}
        trying={trying && entry.kind === 'item' && entry.item.slot !== 'container'
          ? look.items.some((piece) => piece.id === entry.item.id) : undefined}
        onTap={() => {
          if (entry.kind === 'bg') return onOpenBackground(entry.bg);
          if (trying && entry.item.slot !== 'container') return togglePreview(entry.item);
          onOpenItem(entry.item, null, multi ? items.map((item) => ({ item, dealPrice: null })) : undefined);
        }}
      />
    );
  };

  return (
    <div role="region" aria-label="Shop" className="relative flex flex-1 flex-col [overflow-anchor:none]">
      <h1 className="sr-only">Shop</h1>
      {!isGuest && (
        <div className="sticky top-0 z-30 h-0 md:hidden">
          <div ref={stripRef} className={cn('absolute left-0 top-[calc(env(safe-area-inset-top)+10px)]', trying && '-mt-1')}>
            <FlyCounter
              key={balance === undefined ? 'pending' : 'ready'}
              balance={shownBalance ?? 0}
              variant="mobile"
              onClick={() => onGetFlies()}
              flyTarget
            />
          </div>
        </div>
      )}
      {!trying && (
        <ShopStall
          offer={giftMode ? undefined : offer}
          context={merchantContext}
          dealsKey={dealsKey}
          loading={loading}
          onSale={setSaleWaiting}
        />
      )}

      <div className={cn('pointer-events-none relative z-[1] shrink-0', trying
        ? 'h-0 md:h-16' : 'h-[var(--sheet-line)]')}>
        {!trying && (
            <button
              type="button"
              onClick={onOpenCatalog}
              className="group pointer-events-auto absolute right-0 top-[calc(env(safe-area-inset-top)+0.5rem)] z-20 flex flex-col items-center gap-0.5 focus-visible:outline-none md:top-[5.5rem]"
            >
              <span
                className={cn(
                  'group-focus-visible:ring-2 group-focus-visible:ring-primary group-focus-visible:ring-offset-2',
                  ROUND_BUTTON,
                )}
              >
                <Icon name="closetAlbum" className="h-7 w-7" />
              </span>
              <span className="text-[11px] font-black leading-none text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.55)]">
                Catalog
              </span>
            </button>
        )}
      </div>

      {/* Keep the toolbar's safe-area fill inside the sheet while it sticks to the page scroller. */}
      <div ref={sheetRef} className={cn('relative z-10 -mx-4 flex-1 bg-background px-4 pb-10 md:-mx-6 md:px-6 md:pb-16',
        trying ? 'lg:mx-[max(calc(50%-46vw),calc(50%-560px))] lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 lg:pt-6'
          : 'overflow-clip rounded-t-[24px] pt-5 md:overflow-visible md:pt-6')}>
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-px left-1/2 top-0 -z-10 hidden w-screen -translate-x-1/2 rounded-t-[32px] bg-background shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] md:block"
        />
        <div className={cn('sticky z-20 -mx-4 mb-2 bg-background px-4 md:-mx-6 md:px-6 md:top-0',
          trying ? 'top-0 border-b border-border/60 pb-3 pt-[env(safe-area-inset-top)] md:pt-0 lg:col-start-2 lg:row-start-1 lg:mx-0 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:rounded-[24px] lg:border lg:px-4 lg:pb-5 lg:top-4'
            : '-mt-3 top-[env(safe-area-inset-top)] py-2 before:absolute before:inset-x-0 before:bottom-full before:h-[env(safe-area-inset-top)] before:bg-background',
          !trying && !docked && 'rounded-t-[24px] before:hidden md:rounded-none')}>
          <div className={cn('flex items-center gap-2', trying && 'h-14 justify-end')}>
            {docked && <div aria-hidden className="w-[var(--balance-width,118px)] shrink-0" />}
            {!trying ? (
              <div className="min-w-0 flex-1 [container-type:inline-size]">
                {departmentSwitch ?? <h2 className="text-xl font-black">Clothes</h2>}
              </div>
            ) : (
              <>
                <h2 className={cn('mr-auto text-lg font-black', !isGuest && 'hidden md:block')}>Try on</h2>
                <button type="button" aria-label="Reset outfit preview" disabled={!look.items.length} onClick={() => look.change([])}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-bold text-primary hover:bg-primary/10 disabled:opacity-40 narrow:w-10 narrow:px-0">
                  <RotateCcw size={17} strokeWidth={2.75} /><span className="narrow:hidden">Reset</span>
                </button>
              </>
            )}
            {!furniture && !giftMode && (
              <button type="button" aria-label={trying ? 'Done trying on clothes' : 'Try on clothes'}
                onClick={toggleFitting}
                className={cn('flex shrink-0 items-center justify-center gap-1 rounded-[14px] px-3 text-sm font-black active:scale-95 narrow:px-2 narrow:text-[13px]',
                  trying ? 'h-10 bg-primary text-primary-foreground shadow-[0_2px_0_#2c511a] active:shadow-none' : 'h-11 bg-primary/10 text-primary hover:bg-primary/15')}>
                {trying ? <Check size={16} strokeWidth={3} /> : <Icon name="closetAll" className="size-6 narrow:size-5" />}
                {trying ? 'Done' : <span className={cn(docked && '[@media(max-width:419px)]:sr-only')}>Try on</span>}
              </button>
            )}
          </div>
          <GiftModeBanner />
          {trying && <ShopTryOn look={look} onView={viewPreviewItem} inventory={inventory}
            deals={deals} isPremium={isPremium} balance={balance} isGuest={isGuest}
            onGetFlies={onGetFlies} onPlus={(item) => onPlus('shop_plus_slot', item)} />}
        </div>
        <div className={trying ? 'min-w-0 lg:col-start-1 lg:row-start-1' : undefined}>
        {!giftMode && !isGuest && shopGift?.available && (
          <div className="mb-5">
            <ShopGiftTile gift={shopGift} onClaim={onClaimGift} />
          </div>
        )}

        {!giftMode && !isGuest && !trying && !furniture && <LilyPadCard source="shop" />}
        {furniture ? furniture : (<>
        <section aria-label="Special Collection" data-hint="shop-deals">
          <ShelfHeader
            label={<span className="flex flex-col items-start leading-tight"><span>Special Collection</span>{countdown && <span className="mt-0.5 text-[12px] font-bold normal-case tracking-normal text-muted-foreground">New in {countdown}</span>}</span>}
            icon={<Sparkles aria-hidden className="mr-1 h-8 w-8 shrink-0 fill-amber-400 text-amber-600 dark:fill-amber-300 dark:text-amber-400" strokeWidth={1.25} strokeLinejoin="round" />}
            action={
              refreshState ? (
                <RefreshButton
                  state={refreshState}
                  busy={rerolling}
                  onClick={rerollsLeft > 0 ? onReroll : () => onPlus('shop_reroll')}
                />
              ) : undefined
            }
          />
          {loading ? (
            <GridSkeleton gridClass={PICK_GRID} count={pickCols} />
          ) : special.length === 0 ? (
            <p className="rounded-2xl bg-muted/50 px-4 py-6 text-center text-[14px] font-bold text-muted-foreground">
              {isGuest
                ? 'Sign in to see today’s picks.'
                : 'You own everything that could show up here. Nice!'}
            </p>
          ) : (
            <React.Fragment key={dealsKey}>
              {freePicks.length > 0 && <div className={PICK_GRID}>{freePicks.map(pickTile)}</div>}
              {plusPicks.length > 0 && <PlusShelf hero={plusHeroTile()}>{plusPicks.filter((group) => group !== plusHero).map(pickTile)}</PlusShelf>}
            </React.Fragment>
          )}
        </section>
        <EverydayShelf
          icon={<Icon name="store" className="mr-1 size-9 shrink-0" />}
          items={everyday} categories={CLOTHES_CATEGORIES}
          category={([entry]) => entry.kind === 'item' ? entry.item.slot : 'bg'}
          loading={loading && <GridSkeleton gridClass={PICK_GRID} count={pickCols * 2} />}
          render={everydayTile}
        />
        </>)}
        </div>
      </div>
      <ShopBackToTop />
    </div>
  );
}
