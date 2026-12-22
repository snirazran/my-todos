'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Lock } from 'lucide-react';
import Fly from '@/components/ui/fly';
import { Icon } from '@/components/ui/Icon';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { cn } from '@/lib/utils';
import type { Prize, PrizeKind, ShelfSlot } from './prizes';
import styles from './PrizeShelf.module.css';

const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const OUTFIT_SAMPLE = 6;
const OUTFIT_TURN_MS = 1400;

type Catalog = Record<string, QuestRewardCatalogItem>;

function outfitSample(catalog: Catalog, minRarity: string) {
  const floor = Math.max(0, RARITIES.indexOf(minRarity));
  const items = Object.values(catalog).filter(
    (item) => item.slot !== 'container' && RARITIES.indexOf(item.rarity) >= floor,
  );
  const step = Math.max(1, Math.ceil(items.length / OUTFIT_SAMPLE));
  return items.filter((_, index) => index % step === 0).slice(0, OUTFIT_SAMPLE);
}

function OutfitArt({ catalog, minRarity }: { catalog: Catalog; minRarity: string }) {
  const reduceMotion = useReducedMotion();
  const items = useMemo(() => outfitSample(catalog, minRarity), [catalog, minRarity]);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (reduceMotion || items.length < 2) return;
    const timer = window.setInterval(() => setTurn((value) => value + 1), OUTFIT_TURN_MS);
    return () => window.clearInterval(timer);
  }, [reduceMotion, items.length]);
  const item = items[turn % Math.max(1, items.length)];
  return item ? (
    <span className="relative size-[84px]">
      <ItemArt key={item.id} item={item} />
    </span>
  ) : null;
}

const FLY_SPOTS = [
  [{ x: 0, y: 0, size: 92 }],
  [
    { x: 21, y: -21, size: 46 },
    { x: -7, y: 9, size: 80 },
  ],
  [
    { x: -23, y: -20, size: 42 },
    { x: 23, y: -25, size: 48 },
    { x: 0, y: 11, size: 80 },
  ],
];

function FlySwarm({ count, still }: { count: number; still: boolean }) {
  const spots = FLY_SPOTS[count < 5 ? 0 : count < 10 ? 1 : 2];
  return (
    <span className="relative mb-2 size-[84px]">
      {spots.map((spot) => (
        <span
          key={`${spot.x}:${spot.y}`}
          className="absolute left-1/2 top-1/2"
          style={{ transform: `translate(-50%, -50%) translate(${spot.x}px, ${spot.y}px)` }}
        >
          <Fly size={spot.size} interactive={false} oversample={1.5} paused={still} alwaysPlay />
        </span>
      ))}
    </span>
  );
}

function PrizeArt({
  prize,
  catalog,
  still,
}: {
  prize: Prize;
  catalog: Catalog;
  still: boolean;
}) {
  if (prize.kind === 'flies') return <FlySwarm count={prize.count} still={still} />;
  if (prize.kind === 'shield') {
    return <Icon name="lilyPad" className="mb-2 size-[78px]" />;
  }
  if (prize.kind === 'gift') {
    return (
      <GiftRive
        width={140}
        height={140}
        color={prize.item?.riveIndex ?? 0}
        ambient="jump"
        paused={still}
        className="-mx-4 -mb-1.5 shrink-0"
      />
    );
  }
  if (prize.kind === 'outfit') {
    return <OutfitArt catalog={catalog} minRarity={prize.minRarity ?? 'common'} />;
  }
  return prize.item ? (
    <span className="relative size-[84px]">
      <ItemArt item={prize.item} />
    </span>
  ) : null;
}

export function PrizeShelf({
  slots,
  catalog,
  onPick,
  picked = null,
  moment = 'show',
  className,
}: {
  slots: ShelfSlot[];
  catalog: Catalog;
  onPick: (slot: ShelfSlot) => void;
  picked?: PrizeKind | null;
  moment?: 'show' | 'cheer' | 'won';
  className?: string;
}) {
  const reduceMotion = !!useReducedMotion();

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col justify-end pt-3.5', className)}>
      <ul
        className={cn(
          'grid min-h-0 flex-1 gap-[7px] rounded-[20px] bg-[#efc48b] px-[7px] pt-[7px] shadow-[0_4px_0_0_#d59f5f,0_12px_10px_-6px_rgba(84,48,14,0.45)]',
          slots.length < 3 && 'mx-auto w-fit',
        )}
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, slots.length)}, ${slots.length < 3 ? '7.5rem' : 'minmax(0, 1fr)'})`,
        }}
      >
        {slots.map((slot, index) => {
          const locked = slot.fromDays !== null;
          return (
            <li key={slot.kind} className="flex min-h-0 min-w-0">
              <button
                type="button"
                onClick={() => onPick(slot)}
                aria-label={
                  locked
                    ? `${slot.prize.name}. Choose ${slot.fromDays} days to add it`
                    : `${slot.prize.name}. ${slot.prize.note}`
                }
                className="flex min-h-0 w-full flex-col rounded-2xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1f3d1c]"
              >
                <span className={cn(styles.niche, !locked && styles.lit)}>
                  {slot.kind === 'shield' && <span aria-hidden className={styles.water} />}
                  <span
                    key={`${slot.prize.artKey}:${locked}`}
                    className={cn('relative flex items-end justify-center', locked ? styles.silhouette : styles.drop)}
                    style={{ '--delay': `${index * (moment === 'won' ? 170 : 70)}ms` } as React.CSSProperties}
                  >
                    <span
                      className={cn(
                        'flex items-end justify-center [@media(max-height:700px)]:origin-bottom [@media(max-height:700px)]:scale-[0.8]',
                        slots.length > 3 && 'origin-bottom scale-[0.8] narrow:scale-[0.7]',
                      )}
                    >
                      <span
                        className={cn(
                          'flex items-end justify-center',
                          !locked && (moment === 'cheer' || picked === slot.kind) && styles.hop,
                        )}
                      >
                        <PrizeArt prize={slot.prize} catalog={catalog} still={locked || reduceMotion} />
                      </span>
                    </span>
                  </span>
                </span>
                <span className="flex h-[30px] w-full shrink-0 items-center justify-center gap-1 text-balance text-center text-[13px] font-black leading-[1.05] tabular-nums tracking-[-0.01em] text-[#402205] narrow:text-[12.5px]">
                  {locked && <Lock aria-hidden className="size-3" strokeWidth={3.4} />}
                  {locked ? `${slot.fromDays} days` : slot.prize.name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
