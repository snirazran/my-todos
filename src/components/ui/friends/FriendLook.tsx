'use client';

import type { ReactNode } from 'react';
import { Check, Heart } from 'lucide-react';
import { FlyAmount } from '@/components/ui/FlyAmount';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { ItemArt, TileArt } from '@/components/ui/skins/DressingRoom';
import { FurnitureArt } from '@/components/room/FurnitureDepartment';
import { DEFAULT_ROOM_LOOK, type RoomLook } from '@/lib/room/catalog';
import { FURNITURE_SPOTS, FURNITURE_WIDE_SPOTS, isFreeFurniture, lookPieceItem, type FurnitureItem } from '@/lib/room/furniture';
import type { FriendEquippedItem } from '@/lib/friends/indices';
import type { Rarity } from '@/lib/skins/catalog';
import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import { cn } from '@/lib/utils';
import { FriendSectionTitle } from './FriendStory';

export type LookStatus = { owned: boolean; price: number | null; wished?: boolean };

export function friendFurniture(catalog: FurnitureItem[], look?: RoomLook | null) {
  return FURNITURE_SPOTS.flatMap((spot) => {
    const item = lookPieceItem(catalog, look ?? DEFAULT_ROOM_LOOK, spot);
    return item && !isFreeFurniture(item) ? [item] : [];
  });
}

function LookTile({ name, rarity, status, index, cover, onTap, children }: {
  name: string; rarity: Rarity; status: LookStatus; index: number; cover?: boolean;
  onTap: () => void; children: ReactNode;
}) {
  const label = status.owned ? 'you own it' : status.price != null ? `${status.price} flies in the shop today` : 'not in the shop today';
  return (
    <button type="button" onClick={onTap} aria-label={`${name}, ${RARITY_CONFIG[rarity].label}, ${label}`}
      style={{ animationDelay: `${Math.min(index, 11) * 35}ms` }}
      className="shop-tile-rise group flex w-full min-w-0 flex-col text-left outline-none [-webkit-tap-highlight-color:transparent]">
      <TileArt rarity={rarity} tone="closet"
        className="aspect-[6/7] transition-transform duration-150 group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-primary group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background">
        {children}
        {status.wished && !status.owned && (
          <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-white text-[#447d3f] shadow-sm">
            <Heart size={12} strokeWidth={3} fill="currentColor" />
          </span>
        )}
        <span className="absolute inset-x-1 bottom-[5%] flex h-7 items-center justify-center">
          {status.owned ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-card/90 px-2 py-1 text-[11px] font-bold leading-none text-primary">
              <Check size={13} strokeWidth={3.5} /> Owned
            </span>
          ) : status.price != null ? (
            <FlyAmount amount={status.price} size={status.price >= 1000 ? 13 : 16}
              className={cn('font-black leading-none text-foreground', cover && 'rounded-full bg-card/95 px-2 py-1 shadow-sm')} />
          ) : null}
        </span>
      </TileArt>
      <span className="mt-1.5 line-clamp-2 px-0.5 text-center text-[12.5px] font-bold leading-tight text-foreground">{name}</span>
    </button>
  );
}

const gridFor = (count: number) =>
  cn('grid gap-2 gap-y-3 lg:gap-2.5', count === 4 ? 'grid-cols-4' : 'grid-cols-3 lg:grid-cols-5');

export function FriendLook({ name, items, furniture, itemStatus, furnitureStatus, onItem, onFurniture }: {
  name: string;
  items: FriendEquippedItem[];
  furniture: FurnitureItem[];
  itemStatus: (item: FriendEquippedItem) => LookStatus;
  furnitureStatus: (item: FurnitureItem) => LookStatus;
  onItem: (item: FriendEquippedItem) => void;
  onFurniture: (item: FurnitureItem) => void;
}) {
  if (!items.length && !furniture.length) return null;
  return (
    <>
      {items.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <FriendSectionTitle><bdi>{name}</bdi>’s look</FriendSectionTitle>
          <div className={gridFor(items.length)}>
            {items.map((item, index) => (
              <LookTile key={item.id} name={item.name} rarity={item.rarity} status={itemStatus(item)} index={index} onTap={() => onItem(item)}>
                <span className={cn('absolute inset-x-0',
                  ITEM_ART[`${item.slot}:${item.riveIndex}`] ? 'top-0 bottom-[22%]' : '-top-[12%] bottom-[18%]')}>
                  <ItemArt item={item} />
                </span>
              </LookTile>
            ))}
          </div>
        </section>
      )}
      {furniture.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <FriendSectionTitle><bdi>{name}</bdi>’s room</FriendSectionTitle>
          <div className={gridFor(furniture.length)}>
            {furniture.map((item, index) => {
              const cover = FURNITURE_WIDE_SPOTS.has(item.spot);
              return (
                <LookTile key={item.id} name={item.name} rarity={item.rarity as Rarity} status={furnitureStatus(item)}
                  index={index} cover={cover} onTap={() => onFurniture(item)}>
                  <span className={cn('absolute', cover ? 'inset-0' : 'inset-x-0 top-0 bottom-[20%]')}>
                    <FurnitureArt item={item} />
                  </span>
                </LookTile>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
