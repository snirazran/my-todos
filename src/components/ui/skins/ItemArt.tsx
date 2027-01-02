'use client';

import { useState } from 'react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import type { Rarity, WardrobeSlot } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';

export const TILE_TONE: Record<Rarity, string> = {
  common: 'bg-slate-50 ring-slate-200 dark:bg-slate-500/10 dark:ring-slate-500/30',
  uncommon:
    'bg-emerald-50 ring-emerald-200 dark:bg-emerald-500/10 dark:ring-emerald-500/30',
  rare: 'bg-sky-50 ring-sky-200 dark:bg-sky-500/10 dark:ring-sky-500/30',
  epic: 'bg-gradient-to-b from-violet-50 to-violet-100 ring-violet-300 dark:from-violet-500/10 dark:to-violet-500/20 dark:ring-violet-400/40',
  legendary:
    'bg-gradient-to-b from-amber-50 via-amber-100 to-orange-100 ring-amber-300 shadow-[0_0_0_1px_rgba(251,191,36,0.35),0_6px_16px_-8px_rgba(245,158,11,0.65)] dark:from-amber-500/15 dark:via-amber-500/20 dark:to-orange-500/20 dark:ring-amber-400/50',
};

export function hasItemArt(item?: { slot: string; riveIndex: number } | null) {
  return !!item && !!ITEM_ART[`${item.slot}:${item.riveIndex}`];
}

export function itemArtSmall({ slot, riveIndex }: { slot: string; riveIndex: number }): string | undefined {
  return ITEM_ART[`${slot}:${riveIndex}`];
}

export function itemArtLarge(item: { slot: string; riveIndex: number }): string | undefined {
  return itemArtSmall(item)?.replace('.webp', '-large.webp');
}

export function ItemArt({
  item,
  faded = false,
  frogScale = '124%',
}: {
  item: { slot: string; riveIndex: number };
  faded?: boolean;
  frogScale?: string;
}) {
  const art = ITEM_ART[`${item.slot}:${item.riveIndex}`];
  const [artFailed, setArtFailed] = useState(false);
  if (art && !artFailed) {
    return (
      <span
        className={cn(
          'absolute inset-0 transition-[filter,opacity] duration-300',
          faded && 'opacity-50 grayscale dark:opacity-40',
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={art}
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          onError={() => setArtFailed(true)}
          className="pointer-events-none h-full w-full select-none object-contain"
        />
      </span>
    );
  }
  return (
    <span
      className={cn(
        'absolute inset-0 flex items-end justify-center drop-shadow-[1px_3px_0.5px_rgba(28,30,70,0.26)] transition-[filter,opacity] duration-300',
        faded && 'opacity-50 grayscale dark:opacity-40',
      )}
    >
      <FrogSnapshot
        className="pointer-events-none shrink-0"
        indices={{ [item.slot as WardrobeSlot]: item.riveIndex }}
        width={frogScale}
        height={frogScale}
      />
    </span>
  );
}
