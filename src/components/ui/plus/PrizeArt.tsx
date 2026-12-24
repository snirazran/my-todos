'use client';

import { Firefly } from '@/components/ui/companion/Firefly';
import { useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import Fly from '@/components/ui/fly';
import { Icon } from '@/components/ui/Icon';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { PackArt } from '@/components/ui/packs/PackArt';
import { packTierForColor } from '@/lib/packs/tiers';
import type { Prize } from '@/lib/plus/rewards';
import { cn } from '@/lib/utils';

export function FlyArt({ live = false, fill = 1.28 }: { live?: boolean; fill?: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState(0);
  const still = !!useReducedMotion() || !live;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize(Math.round(Math.min(el.clientWidth, el.clientHeight) * fill));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fill]);
  return (
    <span ref={box} aria-hidden className="absolute inset-0 flex items-center justify-center">
      {size > 0 && (
        <Fly className="shrink-0" size={size} y={-Math.round(size / 11)} oversample={1.5}
          interactive={false} paused={still} alwaysPlay={!still} />
      )}
    </span>
  );
}

export function BuddyIcon({ size }: { size: number }) {
  return <Firefly size={size} flapping={false} paused />;
}

export function PrizeArt({ prize, className, live }: { prize: Prize; className: string; live?: boolean }) {
  const { item, reward } = prize;
  return (
    <span aria-hidden className={cn('relative block shrink-0', className)}>
      {reward.type === 'FLIES' ? (
        <FlyArt live={live} />
      ) : reward.type === 'SHIELD' ? (
        <Icon name="lilyPad" className="size-full" />
      ) : item?.slot === 'container' ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <PackArt tier={packTierForColor(item.riveIndex)} lively={live} className="h-full" />
        </span>
      ) : item?.slot === 'background' && item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.imageUrl} alt="" className="size-full rounded-xl object-cover" />
      ) : item && item.slot !== 'background' ? (
        <ItemArt item={item} frogScale="100%" />
      ) : (
        <Icon name={reward.type === 'ITEM' ? 'wardrobe' : 'closetPacks'} className="size-full" />
      )}
    </span>
  );
}
