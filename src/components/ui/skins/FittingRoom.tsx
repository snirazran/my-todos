'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowRightLeft, Check, Sparkle } from 'lucide-react';
import { FlyAmount } from '@/components/ui/FlyAmount';
import { Icon } from '@/components/ui/Icon';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import type { ItemDef } from '@/lib/skins/catalog';
import type { FittingPick } from '@/lib/skins/fittingRoom';
import { cn } from '@/lib/utils';
import { CLOSET_TONE } from './DressingRoom';
import { ItemArt } from './ItemArt';

// One summary per shop visit, including repeat purchases across sheet opens.
export function useFittingMetrics(active: boolean, itemId?: string) {
  const visit = useRef({ tried: new Set<string>(), purchases: 0, pairPurchases: 0 });
  useEffect(() => {
    if (!active) return;
    const flush = () => {
      const { tried, purchases, pairPurchases } = visit.current;
      if (!tried.size) return;
      visit.current = { tried: new Set(), purchases: 0, pairPurchases: 0 };
      trackAnalyticsEvent('shop_fitting_summary', {
        distinct_items: tried.size,
        purchases,
        pair_purchases: pairPurchases,
      });
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [active]);
  useEffect(() => {
    if (active && itemId) visit.current.tried.add(itemId);
  }, [active, itemId]);
  return (fromPair: boolean) => {
    visit.current.purchases++;
    if (fromPair) visit.current.pairPurchases++;
  };
}

export type FittingRoom = {
  item: ItemDef;
  picks: FittingPick[];
  equipped: boolean;
  before: ReactNode;
  pairsWith?: string;
  onPick: (pick: FittingPick) => void;
  onBrowse: () => void;
};

type Controls = {
  room: FittingRoom;
  disabled: boolean;
  comparing: boolean;
};

export function FittingStage({
  room, disabled, comparing, onCompare, balance, children,
}: Controls & {
  balance?: number;
  onCompare: () => void;
  children: ReactNode;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className="absolute inset-0 touch-pan-y overflow-hidden rounded-[22px]"
      data-swipe-preview
      onPointerDown={(e) => {
        if (disabled || !e.isPrimary || e.button !== 0 || (e.target as Element).closest('button')) return;
        start.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerCancel={() => { start.current = null; }}
      onPointerUp={(e) => {
        if (!start.current || !e.isPrimary) return;
        const dx = e.clientX - start.current.x;
        const dy = e.clientY - start.current.y;
        start.current = null;
        if (disabled || Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        const { picks, item } = room;
        if (!picks.length) return;
        const index = picks.findIndex((p) => p.item.id === item.id);
        const next = index < 0 ? (dx < 0 ? 0 : picks.length - 1)
          : (index + (dx < 0 ? 1 : -1) + picks.length) % picks.length;
        if (picks[next] && next !== index) room.onPick(picks[next]);
      }}
    >
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/[0.035] to-white/10 dark:to-transparent">
        <div className="absolute bottom-[5%] left-[18%] h-[11%] w-[64%] rounded-[100%] bg-black/[0.085] ring-2 ring-white/60 ring-offset-4 ring-offset-white/20 dark:ring-white/20 dark:ring-offset-white/5" />
        <Sparkle className="absolute left-[16%] top-[32%] h-4 w-4 fill-white text-white/75" />
        <Sparkle className="absolute right-[13%] top-[43%] h-5 w-5 fill-white text-white/75" />
      </div>
      <div className="pointer-events-none absolute inset-0 flex -translate-y-[6%] items-center justify-center">
        <div className="relative aspect-square h-full shrink-0">
          <div className="absolute inset-0 flex items-center justify-center">{children}</div>
        </div>
      </div>
      {balance !== undefined && (
        <div className="absolute left-2.5 top-2.5 flex h-8 items-center rounded-full bg-popover px-3 font-black shadow-sm">
          <span className="sr-only">Fly balance</span>
          <FlyAmount size={14} amount={balance} />
        </div>
      )}
      {!room.equipped && (
        <button
          type="button"
          aria-pressed={comparing}
          aria-label={comparing ? 'Try on ' + room.item.name : 'Before'}
          disabled={disabled}
          onClick={onCompare}
          className={cn(
            'absolute right-2.5 top-2.5 flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-black shadow-sm before:absolute before:-inset-y-1.5 before:inset-x-0 active:scale-95 sm:right-12',
            comparing ? 'bg-foreground text-background' : 'bg-popover text-foreground',
          )}
        >
          <ArrowRightLeft className="h-4 w-4" strokeWidth={2.5} />
          {comparing ? 'Try on' : 'Before'}
        </button>
      )}
    </div>
  );
}

export function FittingRack({
  room, disabled, comparing, onTryCurrent,
}: Controls & { onTryCurrent: () => void }) {
  const { item, picks, pairsWith } = room;
  if (!picks.length || (!pairsWith && picks.length <= 1)) return null;
  return (
    <div className="mt-3.5 border-t border-border/70 pt-3">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-extrabold leading-tight tracking-tight">
          {pairsWith ? `Pairs with ${pairsWith}` : 'Try these on'}
        </h3>
        {pairsWith && (
          <button
            type="button"
            disabled={disabled}
            onClick={room.onBrowse}
            className="relative shrink-0 text-[13px] font-extrabold text-[#397736] before:absolute before:-inset-y-2 before:inset-x-0 dark:text-green-300"
          >
            All items
          </button>
        )}
      </div>
      <div role="group" aria-label="Try on items" className="grid auto-cols-fr grid-flow-col gap-1.5 min-[370px]:gap-2">
        {picks.map((pick) => {
          const piece = pick.item;
          const same = piece.id === item.id;
          const selected = !comparing && same;
          const price = pick.owned ? 'owned' : pick.locked ? 'Plus pick' : `${pick.price} flies`;
          return (
            <button
              key={pick.item.id}
              type="button"
              aria-label={`${piece.name}, ${price}`}
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => same ? onTryCurrent() : room.onPick(pick)}
              className={cn(
                'relative flex min-w-0 flex-col items-center rounded-[14px] px-0.5 pb-2 pt-1 font-black transition-transform active:scale-95',
                selected
                  ? 'bg-[#e7f6df] ring-2 ring-inset ring-[#397736] dark:bg-green-900/50 dark:ring-green-400'
                  : CLOSET_TONE[piece.rarity],
              )}
            >
              <span aria-hidden className="relative h-[clamp(40px,13vw,55px)] w-full">
                <ItemArt item={piece} />
              </span>
              {pairsWith && <span className="mb-1 line-clamp-2 text-[13px] leading-tight">{piece.name}</span>}
              <span aria-hidden className="mt-auto flex h-5 max-w-full items-center justify-center text-[11px]">
                {pick.owned ? 'Owned' : pick.locked ? (
                  <span className="flex items-center gap-0.5 text-[#775011] dark:text-amber-200">
                    <Icon name="frogPlus" className="h-[18px] w-[18px]" />Plus
                  </span>
                ) : (
                  <FlyAmount size={pick.price >= 1000 ? 10 : 12} amount={pick.price} />
                )}
              </span>
              {selected && (
                <span className="absolute -right-0.5 -top-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-[#397736] text-white dark:bg-green-400 dark:text-green-950">
                  <Check className="h-3 w-3" strokeWidth={4} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
