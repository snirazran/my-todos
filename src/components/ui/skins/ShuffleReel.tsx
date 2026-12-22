'use client';

import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Lock, LockOpen } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import type { ItemDef } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { TileArt } from './DressingRoom';
import { ItemArt, hasItemArt } from './ItemArt';
import styles from './ShuffleReel.module.css';

const STRIP_LENGTH = 5;

export function ShuffleReel({
  label,
  icon,
  bare,
  item,
  owned,
  spinning,
  locked,
  usable,
  disabled,
  onToggle,
}: {
  label: string;
  icon: Parameters<typeof Icon>[0]['name'];
  bare?: { slot: string; riveIndex: number };
  item: ItemDef | null;
  owned: ItemDef[];
  spinning: boolean;
  locked: boolean;
  usable: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const strip = useMemo(() => {
    const pool = owned.filter(hasItemArt).slice(0, STRIP_LENGTH);
    if (!pool.length) return [];
    return Array.from({ length: STRIP_LENGTH }, (_, index) => pool[index % pool.length]);
  }, [owned]);
  const rolling = spinning && strip.length > 0;

  return (
    <button
      type="button"
      aria-pressed={locked}
      aria-label={`${label}: ${item?.name ?? 'nothing on'}`}
      aria-description={usable ? (locked ? 'Stays on when you shuffle' : 'Tap to keep it on') : undefined}
      disabled={!usable || disabled}
      onClick={onToggle}
      className="group flex min-w-0 flex-col items-center gap-1.5 focus-visible:outline-none"
    >
      <span
        className={cn(
          'relative block w-full rounded-2xl transition-[transform,box-shadow] duration-150 group-enabled:group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-primary group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-card',
          locked && 'shadow-[0_0_0_3px_hsl(var(--primary))]',
        )}
      >
        <TileArt
          rarity={rolling ? 'common' : (item?.rarity ?? 'common')}
          tone="closet"
        >
          {rolling ? (
            <span className={cn('absolute inset-x-0 top-0 block', styles.strip)}>
              {[...strip, ...strip].map((piece, index) => (
                <span key={index}>
                  <ItemArt item={piece} />
                </span>
              ))}
            </span>
          ) : (
            <motion.span
              key={item?.id ?? 'empty'}
              className="absolute inset-0"
              initial={reduceMotion ? { opacity: 0 } : { y: '-70%' }}
              animate={reduceMotion ? { opacity: 1 } : { y: 0 }}
              transition={
                reduceMotion
                  ? { duration: 0.15 }
                  : { type: 'spring', stiffness: 520, damping: 22 }
              }
            >
              {item || bare ? (
                <ItemArt item={(item ?? bare)!} />
              ) : (
                <span className="absolute inset-0 grid place-items-center">
                  <Icon name={icon} className="h-[46%] w-[46%] opacity-40 grayscale" />
                </span>
              )}
            </motion.span>
          )}
        </TileArt>
        {usable && (
          <span
            aria-hidden
            className={cn(
              'absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full shadow-sm ring-2 ring-card transition-colors',
              locked
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground',
            )}
          >
            {locked ? (
              <Lock className="h-3 w-3" strokeWidth={3} />
            ) : (
              <LockOpen className="h-3 w-3" strokeWidth={3} />
            )}
          </span>
        )}
      </span>
      <span
        className={cn(
          'max-w-full truncate text-[12px] font-bold leading-none',
          locked ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        {label}
      </span>
    </button>
  );
}
