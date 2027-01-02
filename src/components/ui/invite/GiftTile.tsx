'use client';

import { Check, Gift } from 'lucide-react';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { ItemArt, TileArt } from '@/components/ui/skins/DressingRoom';
import { cn } from '@/lib/utils';
import { BoxArt } from './InviteScene';
import styles from './Invite.module.css';
import { giftName, isBox, type GiftOption } from './inviteTypes';

export function GiftTile({ gift, index, chosen, onPick }: { gift: GiftOption; index: number; chosen: boolean; onPick: () => void }) {
  const item = gift.item ?? null;
  return (
    <button type="button" aria-pressed={chosen} onClick={onPick}
      aria-label={`${giftName(gift)}${item ? `, ${RARITY_CONFIG[item.rarity].label}` : ''}`}
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
      className="shop-tile-rise group w-[86px] shrink-0 touch-manipulation rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 short:w-[72px]">
      <TileArt rarity={item?.rarity ?? 'common'} tone="plain"
        className={cn('bg-card shadow-[0_0_0_1px_rgba(15,23,42,0.07)] transition-[transform,box-shadow] duration-150 group-active:scale-95 dark:bg-card dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08)]', chosen && 'ring-[3px] ring-inset ring-primary')}>
        {!item ? <Gift aria-hidden className="absolute inset-0 m-auto size-7 text-muted-foreground" /> : isBox(item) ? <BoxArt item={item} paused /> : <ItemArt item={item} />}
        {chosen && (
          <span className={cn(styles.pop, 'absolute right-1 top-1 grid size-[22px] place-items-center rounded-full bg-primary text-primary-foreground')}>
            <Check size={14} strokeWidth={4} />
          </span>
        )}
      </TileArt>
    </button>
  );
}
