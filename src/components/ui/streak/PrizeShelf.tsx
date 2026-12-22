'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import Fly from '@/components/ui/fly';
import { Icon } from '@/components/ui/Icon';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { cn } from '@/lib/utils';
import type { Prize, ShelfSlot } from './prizes';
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
  [{ x: 0, y: 2, size: 96 }],
  [
    { x: -17, y: -16, size: 66 },
    { x: 15, y: 12, size: 74 },
  ],
  [
    { x: -23, y: 7, size: 62 },
    { x: 4, y: -20, size: 60 },
    { x: 22, y: 14, size: 66 },
  ],
];

function FlySwarm({ count, still }: { count: number; still: boolean }) {
  const spots = FLY_SPOTS[count < 5 ? 0 : count < 10 ? 1 : 2];
  return (
    <span className="relative size-[88px]">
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
    return <Icon name="lilyPad" className="-mb-1 size-[82px]" />;
  }
  if (prize.kind === 'gift') {
    return (
      <GiftRive
        width={128}
        height={128}
        color={prize.item?.riveIndex ?? 0}
        ambient="jump"
        paused={still}
        className="-mb-1.5 shrink-0"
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
  onPickDays,
  hideLocked = false,
  moment = 'show',
  className,
}: {
  slots: ShelfSlot[];
  catalog: Catalog;
  onPickDays?: (days: number) => void;
  hideLocked?: boolean;
  moment?: 'show' | 'cheer' | 'won';
  className?: string;
}) {
  const reduceMotion = !!useReducedMotion();

  return (
    <div className={cn('relative flex min-h-0 flex-1 flex-col justify-end', className)}>
      <span
        aria-hidden
        className="absolute inset-x-1 bottom-[58px] h-[11px] rounded-[6px] bg-[#f3cd97] shadow-[0_5px_0_0_#d59f5f,0_12px_8px_-6px_rgba(84,48,14,0.42)]"
      />
      <ul
        className="relative grid items-end justify-center gap-1.5"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, slots.length)}, minmax(0, 7rem))` }}
      >
        {slots.map((slot, index) => {
          const locked = slot.fromDays !== null;
          const delay = { '--delay': `${(moment === 'cheer' ? 220 : 0) + index * (moment === 'won' ? 170 : 70)}ms` } as React.CSSProperties;
          const body = (
            <>
              <span className="flex h-[96px] items-end justify-center overflow-visible [@media(max-height:700px)]:h-[78px] [@media(max-height:700px)]:origin-bottom [@media(max-height:700px)]:scale-[0.82]">
                <span
                  key={`${slot.prize.artKey}:${locked}:${moment}`}
                  className={cn(
                    'flex items-end justify-center',
                    locked ? 'opacity-50 grayscale-[0.3]' : moment === 'show' ? styles.drop : styles.hop,
                  )}
                  style={delay}
                >
                  <PrizeArt prize={slot.prize} catalog={catalog} still={locked || reduceMotion} />
                </span>
              </span>
              <span
                className={cn(
                  'mt-[17px] flex h-[52px] w-full flex-col items-center justify-center rounded-xl px-0.5 text-center leading-[1.15]',
                  locked
                    ? 'border-2 border-dashed border-[#7d4c1d] text-[#402205]'
                    : 'bg-[#fffaf0] text-[#1f3d1c] shadow-[0_2px_0_0_#e9dcbc]',
                )}
              >
                <span
                  key={`${slot.prize.name}:${slot.fromDays}`}
                  className={cn('flex flex-col items-center', styles.tag)}
                >
                  {locked ? (
                    <>
                      <span className="whitespace-nowrap text-[13px] font-black tabular-nums tracking-[-0.01em]">{slot.prize.name}</span>
                      <span className="mt-0.5 text-[11.5px] font-bold tabular-nums">from {slot.fromDays} days</span>
                    </>
                  ) : (
                    <>
                      <span className="whitespace-nowrap text-[13px] font-black tabular-nums tracking-[-0.01em]">{slot.prize.name}</span>
                      <span className="mt-0.5 text-balance text-[11.5px] font-bold text-[#6d5b2c]">
                        {slot.prize.note}
                      </span>
                    </>
                  )}
                </span>
              </span>
            </>
          );
          return (
            <li
              key={slot.kind}
              aria-hidden={(locked && hideLocked) || undefined}
              className={cn(
                'min-w-0 transition-opacity duration-200',
                locked && hideLocked && 'opacity-0',
              )}
            >
              {locked && onPickDays ? (
                <button
                  type="button"
                  onClick={() => onPickDays(slot.fromDays!)}
                  aria-label={`${slot.prize.name}. Choose ${slot.fromDays} days to add it`}
                  className="block w-full rounded-xl transition-transform duration-150 ease-out focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1f3d1c] active:scale-95"
                >
                  {body}
                </button>
              ) : (
                <div>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
