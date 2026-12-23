'use client';

import { useState, type ReactNode } from 'react';
import { Check, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { rarityRank, type Rarity } from '@/lib/skins/catalog';
import { FlyAmount, FlyPriceChip } from '@/components/ui/FlyAmount';
import { Icon } from '@/components/ui/Icon';
import { Studio } from '@/components/ui/shop/purchase/Studio';
import studioStyles from '@/components/ui/shop/purchase/Studio.module.css';
import { PlusLockTag } from '@/components/ui/PlusLock';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { FilterBar, type FilterOption } from '@/components/ui/skins/FilterBar';
import { ShelfHeader } from '@/components/ui/skins/DressingRoom';

export const PICK_GRID = 'grid grid-cols-3 gap-2 gap-y-3 md:grid-cols-6 md:gap-2.5 md:gap-y-3.5';

const RARITY_LABEL: Partial<Record<Rarity, string>> = {
  rare: 'text-sky-700 dark:text-sky-300',
  epic: 'text-violet-700 dark:text-violet-300',
  legendary: 'text-amber-700 dark:text-amber-300',
};

export function topPlusPick<T>(picks: T[], rarity: (pick: T) => Rarity, owned: (pick: T) => boolean) {
  return picks
    .filter((pick) => !owned(pick))
    .reduce<T | undefined>((best, pick) => best && rarityRank[rarity(best)] >= rarityRank[rarity(pick)] ? best : pick, undefined);
}

export function PlusHero({ name, rarity, price, action, pad, trying, onTap, children }: {
  name: string;
  rarity: Rarity;
  price?: number;
  action: string;
  pad?: boolean;
  trying?: boolean;
  onTap: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={onTap} aria-pressed={trying}
      aria-label={`${name}, ${RARITY_CONFIG[rarity].label}, Plus pick${price === undefined ? '' : `, ${price} flies`}. ${action}`}
      className={cn('shop-tile-rise relative col-span-2 row-span-2 overflow-hidden rounded-[22px] text-left outline-none transition-transform duration-150 [container-type:size] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background min-h-[232px]',
        trying && 'ring-2 ring-primary ring-offset-1 ring-offset-background')}>
      <Studio rarity={rarity} plus pad={pad} className={cn(studioStyles.shine, studioStyles.hero)}>{children}</Studio>
      <span className="absolute left-2.5 top-2.5 flex h-8 items-center gap-1 rounded-full bg-[#3a2700] pl-1 pr-3 text-[13px] font-black text-[#ffe08a]">
        <Icon name="frogPlus" className="size-7" /> Plus pick
      </span>
      <span className="absolute inset-x-2.5 bottom-2.5 flex flex-col items-center gap-2">
        <span className="line-clamp-2 text-balance text-center text-[17px] font-black leading-tight text-[#3a2700] dark:text-[#ffe9ad]">{name}</span>
        <span className="flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-popover px-2 text-[14px] font-black text-foreground shadow-[0_3px_0_rgba(110,76,6,0.35)]">
          {action}{price !== undefined && <FlyAmount amount={price} size={15} />}
        </span>
      </span>
    </button>
  );
}

export function PlusShelf({ hero, children }: { hero?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label="Plus collection" className="mt-5">
      <div className="mb-2 flex items-center gap-2">
        <Icon name="frogPlus" className="size-8 shrink-0" />
        <h2 className="text-[13px] font-black uppercase tracking-wide text-[#855609] dark:text-amber-200">Plus collection</h2>
        <span className="h-px flex-1 bg-amber-400/50" />
      </div>
      <div className={cn(PICK_GRID, hero && 'md:grid-cols-5')}>{hero}{children}</div>
    </section>
  );
}

export function EverydayShelf<T>({ items, category, categories, render, icon, loading }: {
  items: T[];
  category: (item: T) => string;
  categories: FilterOption[];
  render: (item: T, index: number) => ReactNode;
  icon: ReactNode;
  loading?: ReactNode;
}) {
  const [filter, setFilter] = useState('all');
  const available = new Set(items.map(category));
  const active = available.has(filter) ? filter : 'all';
  const options = categories.filter(({ id }) => id === 'all' || available.has(id));
  const shown = active === 'all' ? items : items.filter((item) => category(item) === active);
  if (!items.length && !loading) return null;

  return (
    <section aria-label="Everyday collection" className="mt-6 md:mt-8">
      <ShelfHeader label="Everyday" icon={icon} />
      {options.length > 2 && (
        <FilterBar compact centerActiveOnMount={false} active={active} options={options} onChange={setFilter} />
      )}
      {loading || <div className={PICK_GRID}>{shown.map(render)}</div>}
    </section>
  );
}

export function ShopCard({
  name, rarity, price, owned, affordable, plus, hidePrice, discount, plusPrice,
  wished, colors, index, onTap, children, fullBleed, swatches, trying, tall,
}: {
  name: string;
  rarity: Rarity;
  price: number;
  owned: boolean;
  affordable: boolean;
  plus?: boolean;
  hidePrice?: boolean;
  discount?: number;
  plusPrice?: boolean;
  wished?: boolean;
  colors?: number;
  index?: number;
  onTap: () => void;
  children: ReactNode;
  fullBleed?: boolean;
  swatches?: ReactNode;
  trying?: boolean;
  tall?: boolean;
}) {
  const rarityLabel = RARITY_LABEL[rarity];
  const discounted = !owned && !!discount;
  const status = owned ? 'owned' : hidePrice ? 'Plus pick'
    : `${plus ? 'Plus pick, ' : ''}${discount ? `${discount}% off, ` : ''}${price} flies${plusPrice ? ' with Plus' : ''}`;
  return (
    <button type="button" onClick={onTap} aria-pressed={trying}
      aria-label={`${name}, ${RARITY_CONFIG[rarity].label}${colors && colors > 1 ? `, ${colors} colors` : ''}, ${status}`}
      style={index == null ? undefined : { animationDelay: `${Math.min(index, 11) * 35}ms` }}
      className={cn('group flex w-full min-w-0 flex-col text-left outline-none [-webkit-tap-highlight-color:transparent]', index != null && 'shop-tile-rise')}>
      <span
        className={cn('closet-tile relative block w-full overflow-hidden rounded-2xl bg-[#f3f6f1] dark:bg-white/[0.07] transition-transform duration-150 group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-primary group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background',
          tall ? 'aspect-[4/5]' : 'aspect-[6/7]',
          trying && 'ring-2 ring-primary ring-offset-1 ring-offset-background')}>
        {children}
        {trying ? (
          <span className="absolute left-1 top-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"><Check size={14} strokeWidth={4} /></span>
        ) : (discounted || rarityLabel) && (
          <span className={cn('absolute left-2.5 top-1.5 flex', swatches ? 'flex-col items-start gap-0.5' : 'items-center gap-1')}>
            {discounted && <span className="rounded-md bg-[#447d3f] px-1 text-[10px] font-black leading-[16px] text-white">−{discount}%</span>}
            {rarityLabel && (
              <span className={cn('text-[11px] font-black leading-[16px]', rarityLabel, fullBleed && 'rounded-md bg-white/90 px-1 dark:bg-black/60')}>
                {RARITY_CONFIG[rarity].label}
              </span>
            )}
          </span>
        )}
        {swatches}
        {wished && !owned && (
          <span className={cn('absolute grid size-5 place-items-center rounded-full bg-white text-[#447d3f] shadow-sm',
            !swatches ? 'right-1 top-1' : discounted && rarityLabel ? 'left-1 top-11' : discounted || rarityLabel || trying ? 'left-1 top-7' : 'left-1 top-1')}>
            <Heart size={12} strokeWidth={3} fill="currentColor" />
          </span>
        )}
        <span className="absolute inset-x-1 bottom-[5%] flex h-7 items-center justify-center">
          {owned ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-card/90 px-2 py-1 text-[11px] font-bold leading-none text-primary">
              <Check size={13} strokeWidth={3.5} /> Owned
            </span>
          ) : hidePrice ? <PlusLockTag /> : (
            <FlyPriceChip size={price >= 1000 ? 13 : 15}
              amount={<>{price.toLocaleString()}{plusPrice && <Icon name="frogPlus" className="absolute -right-3.5 -top-[9px] size-11 rotate-6" />}</>}
              className={cn(plusPrice && 'relative mr-2 pr-[30px]', !affordable ? 'text-[#66736a]' : discount && !plusPrice && 'text-emerald-700')} />
          )}
        </span>
      </span>
    </button>
  );
}
