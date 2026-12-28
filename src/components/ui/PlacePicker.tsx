'use client';

import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { FurnitureArt } from '@/components/room/FurnitureArt';
import { ItemArt, hasItemArt } from '@/components/ui/skins/ItemArt';
import { useInventory } from '@/hooks/useInventory';
import { useRoomCounts } from '@/hooks/useFurniture';
import { useWardrobeBadges } from '@/hooks/useWardrobeBadges';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { hapticSelect } from '@/lib/haptics';
import { roomFloorUrl, roomWallpaperUrl } from '@/lib/room/catalog';
import {
  FURNITURE_WIDE_SPOTS,
  furnitureFamilyKey,
  furnitureImageUrl,
  lookPieceItem,
} from '@/lib/room/furniture';
import { PLACE_BY_HREF, departmentFrom, placeHref, type Department, type Place, type PlaceTarget } from '@/lib/places';
import { useRoomStore } from '@/lib/room/roomStore';
import { byId as staticById } from '@/lib/skins/catalog';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { cn } from '@/lib/utils';

const PLACE_TITLE: Record<Place, string> = {
  shop: 'Which shop?',
  closet: 'Which closet?',
};

const DEPARTMENTS: { id: Department; label: string }[] = [
  { id: 'clothes', label: 'Clothes' },
  { id: 'furniture', label: 'Furniture' },
];

const PANEL_WIDTH = 368;
const PANEL_MARGIN = 12;
const ANCHOR_GAP = 12;
const CARET_INSET = 34;

const FAN = [
  'left-1/2 top-0 w-[74%] -translate-x-1/2',
  '-left-[10%] top-[37%] w-[64%] -rotate-[8deg]',
  '-right-[10%] top-[37%] w-[64%] rotate-[8deg]',
];

function Fan({ children }: { children: ReactNode[] }) {
  return (
    <span className="absolute inset-y-0 left-1/2 aspect-square -translate-x-1/2">
      {children.slice(0, FAN.length).map((child, index) => (
        <span key={index} className={cn('absolute aspect-square', FAN[index])}>
          {child}
        </span>
      ))}
    </span>
  );
}

function ShopClothesArt() {
  const { data } = useInventory(true, true);
  const items = useMemo(() => {
    const catalog = new Map((data?.catalog ?? []).map((item) => [item.id, item]));
    const slots = new Set<string>();
    return (data?.dailyDeals ?? []).flatMap((deal) => {
      const item = catalog.get(deal.itemId) ?? staticById[deal.itemId];
      if (!item || slots.has(item.slot) || !hasItemArt(item)) return [];
      slots.add(item.slot);
      return [item];
    }).slice(0, FAN.length);
  }, [data?.catalog, data?.dailyDeals]);
  return <Fan>{items.map((item) => <ItemArt key={item.id} item={item} />)}</Fan>;
}

function ShopFurnitureArt() {
  const room = useRoomCounts();
  const items = useMemo(() => {
    const spots = new Set<string>();
    return (room?.specialFamilies ?? []).flatMap((key) => {
      const item = room?.catalog.find((entry) => !entry.hidden && furnitureFamilyKey(entry) === key);
      if (!item || spots.has(item.spot) || FURNITURE_WIDE_SPOTS.has(item.spot)) return [];
      spots.add(item.spot);
      return [item];
    }).slice(0, FAN.length);
  }, [room?.catalog, room?.specialFamilies]);
  return <Fan>{items.map((item) => <FurnitureArt key={item.id} item={item} />)}</Fan>;
}

function ClosetClothesArt() {
  const { ownedIndices } = useWardrobeIndices(true);
  return (
    <span className="absolute inset-y-0 left-1/2 flex aspect-square -translate-x-1/2 items-end justify-center">
      <FrogSnapshot indices={ownedIndices} width="104%" height="104%" visualOffsetY={0} className="shrink-0" />
    </span>
  );
}

function ClosetFurnitureArt() {
  const room = useRoomCounts();
  const look = useRoomStore((s) => s.look);
  const bed = room ? lookPieceItem(room.catalog, look, 'bed') : null;
  const bedUrl = bed && furnitureImageUrl(bed);
  return (
    <span className="absolute inset-0">
      <span
        className="absolute inset-x-0 top-0 h-[62%] bg-cover bg-center"
        style={{ backgroundImage: `url(${roomWallpaperUrl(look)})` }}
      />
      <span
        className="absolute inset-x-0 bottom-0 h-[38%] bg-cover bg-top"
        style={{ backgroundImage: `url(${roomFloorUrl(look)})` }}
      />
      {bedUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={bedUrl}
          alt=""
          draggable={false}
          className="absolute bottom-[8%] left-1/2 h-[62%] w-[82%] -translate-x-1/2 object-contain"
        />
      )}
    </span>
  );
}

const ART: Record<Place, Record<Department, () => ReactNode>> = {
  shop: { clothes: ShopClothesArt, furniture: ShopFurnitureArt },
  closet: { clothes: ClosetClothesArt, furniture: ClosetFurnitureArt },
};

type Spot = {
  left: number;
  width: number;
  caret: number;
  above: boolean;
  offset: number;
  scrim: { top: number; bottom: number };
};

function spotFor(anchor: HTMLElement): Spot {
  const rect = anchor.getBoundingClientRect();
  const bar = (anchor.closest('header') ?? anchor.closest('nav') ?? anchor).getBoundingClientRect();
  const above = rect.top > window.innerHeight / 2;
  const width = Math.min(PANEL_WIDTH, window.innerWidth - PANEL_MARGIN * 2);
  const center = rect.left + rect.width / 2;
  const left = Math.min(
    Math.max(PANEL_MARGIN, center - width / 2),
    window.innerWidth - width - PANEL_MARGIN,
  );
  return {
    left,
    width,
    above,
    caret: Math.min(Math.max(CARET_INSET, center - left), width - CARET_INSET),
    offset: above ? window.innerHeight - bar.top + ANCHOR_GAP : bar.bottom + ANCHOR_GAP,
    scrim: above
      ? { top: 0, bottom: window.innerHeight - bar.top }
      : { top: bar.bottom, bottom: 0 },
  };
}

export function PlacePicker({
  open,
  target,
  onClose,
  onPick,
}: {
  open: boolean;
  target: PlaceTarget | null;
  onClose: () => void;
  onPick: (href: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const { clothesBadge, furnitureBadge } = useWardrobeBadges();
  const [spot, setSpot] = useState<Spot | null>(null);
  const [here, setHere] = useState<string | null>(null);
  const shown = open ? target : null;
  useRegisterOpenSheet(!!shown);

  useLayoutEffect(() => {
    if (!shown) return;
    setSpot(spotFor(shown.anchor));
    const { pathname, search } = window.location;
    setHere(PLACE_BY_HREF[pathname] ? placeHref(PLACE_BY_HREF[pathname], departmentFrom(new URLSearchParams(search))) : null);
    window.addEventListener('resize', onClose);
    return () => window.removeEventListener('resize', onClose);
  }, [shown, onClose]);

  return (
    <Dialog.Root open={!!shown} modal={false} onOpenChange={(next) => { if (!next) onClose(); }}>
      <AnimatePresence>
        {shown && spot && (
          <Dialog.Portal forceMount key="place-picker">
            <motion.div
              aria-hidden
              onClick={onClose}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-x-0 z-[1090] bg-black/45"
              style={spot.scrim}
            />
            <Dialog.Content
              forceMount
              asChild
              aria-describedby={undefined}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                (event.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
              }}
              onCloseAutoFocus={(event) => event.preventDefault()}
              onInteractOutside={(event) => {
                if (shown.anchor.contains(event.target as Node)) event.preventDefault();
              }}
            >
              <motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.86 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                exit={{
                  opacity: 0,
                  ...(!reduceMotion && { scale: 0.94 }),
                  transition: { duration: 0.12, ease: 'easeIn' },
                }}
                transition={{ type: 'spring', stiffness: 560, damping: 34, mass: 0.7 }}
                className="fixed z-[1091] rounded-[28px] bg-background p-3 pt-3.5 shadow-[0_18px_50px_-12px_rgba(15,23,42,0.45)] outline-none dark:ring-1 dark:ring-border"
                style={{
                  left: spot.left,
                  width: spot.width,
                  transformOrigin: `${spot.caret}px ${spot.above ? 'calc(100% + 10px)' : '-10px'}`,
                  ...(spot.above ? { bottom: spot.offset } : { top: spot.offset }),
                }}
              >
                <span
                  aria-hidden
                  className={cn('absolute size-5 -translate-x-1/2 rotate-45 rounded-[5px] bg-background', spot.above ? '-bottom-2' : '-top-2')}
                  style={{ left: spot.caret }}
                />
                <Dialog.Title className="pb-3 text-center text-lg font-black tracking-tight">
                  {PLACE_TITLE[shown.place]}
                </Dialog.Title>
                <div className="relative grid grid-cols-2 gap-2.5">
                  {DEPARTMENTS.map(({ id, label }) => {
                    const Art = ART[shown.place][id];
                    const href = placeHref(shown.place, id);
                    const current = here === href;
                    const waiting =
                      shown.place === 'closet' ? (id === 'clothes' ? clothesBadge : furnitureBadge) : 0;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-place-option={id}
                        aria-current={current ? 'page' : undefined}
                        onClick={() => {
                          hapticSelect();
                          onPick(href);
                        }}
                        className={cn(
                          'group relative flex flex-col items-center rounded-[20px] border-2 bg-card p-1.5 transition-transform active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                          current ? 'border-primary' : 'border-border hover:border-primary/40',
                        )}
                      >
                        <span className="relative block aspect-[5/4] w-full overflow-hidden rounded-[14px] bg-primary/10">
                          <Art />
                        </span>
                        <span className="py-2 text-[16px] font-black leading-none">{label}</span>
                        {waiting > 0 && (
                          <span className="absolute -right-1 -top-2 rounded-full bg-rose-500 px-2 text-[12px] font-black leading-[22px] text-white ring-2 ring-background dark:bg-rose-400 dark:text-rose-950">
                            {waiting > 9 ? '9+' : waiting} new
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
