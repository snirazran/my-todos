'use client';

import { useState } from 'react';
import {
  FURNITURE_WIDE_SPOTS,
  furnitureImageUrl,
  furnitureShopArtUrl,
  type FurnitureItem,
} from '@/lib/room/furniture';
import { cn } from '@/lib/utils';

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
