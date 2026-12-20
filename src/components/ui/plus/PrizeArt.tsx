'use client';

import { Icon } from '@/components/ui/Icon';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import type { Prize } from '@/lib/plus/rewards';
import { cn } from '@/lib/utils';

export function PrizeArt({ prize, className }: { prize: Prize; className: string }) {
  const { item, reward } = prize;
  return (
    <span aria-hidden className={cn('relative block shrink-0', className)}>
      {reward.type === 'FLIES' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/fly.svg" alt="" className="size-full object-contain" />
      ) : reward.type === 'SHIELD' ? (
        <Icon name="lilyPad" className="size-full" />
      ) : item?.slot === 'container' ? (
        <span className="absolute -inset-[10%] -translate-y-[13%]">
          <GiftRive color={item.riveIndex} className="size-full" paused />
        </span>
      ) : item?.slot === 'background' && item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.imageUrl} alt="" className="size-full rounded-xl object-cover" />
      ) : item && item.slot !== 'background' ? (
        <ItemArt item={item} frogScale="100%" />
      ) : (
        <Icon name={reward.type === 'ITEM' ? 'wardrobe' : 'closetGifts'} className="size-full" />
      )}
    </span>
  );
}
