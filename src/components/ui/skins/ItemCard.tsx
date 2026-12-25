'use client';

import React, { memo, useMemo, useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Check, Info, Loader2, Repeat } from 'lucide-react';
import { FlyAmount } from '@/components/ui/FlyAmount';
import { cn } from '@/lib/utils';
import { isTradeOnlyRarity } from '@/lib/skins/catalog';
import type { ItemDef, Rarity } from '@/lib/skins/catalog';
import { RarityCornerBadge } from './RarityCornerBadge';
import { StackBadge } from './StackBadge';
import Frog from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { ItemArt, hasItemArt } from '@/components/ui/skins/ItemArt';
import { motion, AnimatePresence } from 'framer-motion';
import { PackArt } from '@/components/ui/packs/PackArt';
import { packTierForColor } from '@/lib/packs/tiers';
import { GiftOddsSheet } from '@/components/ui/skins/GiftOddsSheet';

/* ---------------- Visual Helpers ---------------- */
// (Keep RARITY_CONFIG exactly as you had it - it was good)
const RARITY_CONFIG: Record<
  ItemDef['rarity'],
  {
    border: string;
    bg: string;
    text: string;
    glow: string;
    label: string;
    gradient: string;
    shadow: string;
    hoverGlow: string;
  }
> = {
  common: {
    border: 'border-border',
    bg: 'bg-card',
    text: 'text-muted-foreground',
    glow: 'shadow-none',
    label: 'Common',
    gradient: 'from-muted/50 to-muted/20',
    shadow: 'shadow-sm',
    hoverGlow: 'hover:shadow-[0_0_20px_rgba(148,163,184,0.1)]',
  },
  uncommon: {
    border: 'border-emerald-500',
    bg: 'bg-emerald-50 dark:bg-emerald-950/30',
    text: 'text-emerald-700 dark:text-emerald-400',
    glow: 'shadow-emerald-500/10',
    label: 'Uncommon',
    gradient:
      'from-emerald-100 to-emerald-50 dark:from-emerald-900/40 dark:to-emerald-950/40',
    shadow: 'shadow-emerald-500/15',
    hoverGlow: 'hover:shadow-[0_0_20px_rgba(16,185,129,0.5)]',
  },
  rare: {
    border: 'border-sky-500',
    bg: 'bg-sky-50 dark:bg-sky-950/30',
    text: 'text-sky-700 dark:text-sky-400',
    glow: 'shadow-sky-500/10',
    label: 'Rare',
    gradient: 'from-sky-100 to-sky-50 dark:from-sky-900/40 dark:to-sky-950/40',
    shadow: 'shadow-sky-500/15',
    hoverGlow: 'hover:shadow-[0_0_20px_rgba(14,165,233,0.5)]',
  },
  epic: {
    border: 'border-violet-500',
    bg: 'bg-violet-50 dark:bg-violet-950/30',
    text: 'text-violet-700 dark:text-violet-400',
    glow: 'shadow-violet-500/15',
    label: 'Epic',
    gradient:
      'from-violet-100 to-violet-50 dark:from-violet-900/40 dark:to-violet-950/40',
    shadow: 'shadow-violet-500/20',
    hoverGlow: 'hover:shadow-[0_0_20px_rgba(139,92,246,0.5)]',
  },
  legendary: {
    border: 'border-amber-500',
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    text: 'text-amber-700 dark:text-amber-400',
    glow: 'shadow-amber-500/20',
    label: 'Legendary',
    gradient:
      'from-amber-100 to-amber-50 dark:from-amber-900/40 dark:to-amber-950/40',
    shadow: 'shadow-amber-500/25',
    hoverGlow: 'hover:shadow-[0_0_20px_rgba(245,158,11,0.5)]',
  },
};

const MotionButton = motion(Button);

function ItemCardComponent({
  item,
  ownedCount,
  isEquipped,
  canAfford,
  onAction,
  actionLabel,
  actionLoading,
  mode,
  selectedCount,
  isNew,
  customAction,
  customPreview,
  hidePrice,
  hideRarity,
  hideDropRates,
  staticPreview = false,
  deferPreview = false,
  pausePreview = false,
  previewDelayMs = 0,
  previewRootMargin = '520px',
  previewUnmountDelayMs = 2400,
  previewClassName,
  previewTopLeftBadge,
  centerFrogPreview = false,
  compact = false,
}: {
  item: ItemDef;
  ownedCount: number;
  isEquipped: boolean;
  canAfford: boolean;
  onAction?: (e: React.MouseEvent) => void;
  actionLabel?: React.ReactNode;
  actionLoading: boolean;
  mode: 'inventory' | 'shop' | 'trade';
  selectedCount?: number;
  isNew?: boolean;
  customAction?: React.ReactNode;
  customPreview?: React.ReactNode;
  hidePrice?: boolean;
  hideRarity?: boolean;
  hideDropRates?: boolean;
  staticPreview?: boolean;
  deferPreview?: boolean;
  pausePreview?: boolean;
  previewDelayMs?: number;
  previewRootMargin?: string;
  previewUnmountDelayMs?: number;
  previewClassName?: string;
  previewTopLeftBadge?: React.ReactNode;
  centerFrogPreview?: boolean;
  compact?: boolean;
}) {
  const config = RARITY_CONFIG[item.rarity];
  const isOwned = ownedCount > 0;
  const tradeOnly = isTradeOnlyRarity(item.rarity);
  const cardRef = useRef<HTMLDivElement>(null);
  const prevEquippedRef = useRef(isEquipped);
  const [equipPulse, setEquipPulse] = useState<'on' | 'off' | null>(null);

  useEffect(() => {
    if (prevEquippedRef.current === isEquipped) return;
    prevEquippedRef.current = isEquipped;
    setEquipPulse(isEquipped ? 'on' : 'off');
  }, [isEquipped]);
  const [nearViewport, setNearViewport] = useState(false);
  const [previewReady, setPreviewReady] = useState(!deferPreview);
  const [previewMounted, setPreviewMounted] = useState(!deferPreview);
  const shouldShowPlaceholder =
    staticPreview || (deferPreview && (!previewMounted || !previewReady));

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setNearViewport(entry.isIntersecting),
      { rootMargin: previewRootMargin, threshold: [0, 0.01] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [previewRootMargin]);

  useEffect(() => {
    if (!deferPreview) {
      setPreviewReady(true);
      return;
    }

    if (!nearViewport || previewReady) return;

    const timer = window.setTimeout(() => {
      setPreviewMounted(true);
      setPreviewReady(true);
    }, previewDelayMs);

    return () => window.clearTimeout(timer);
  }, [deferPreview, nearViewport, previewDelayMs, previewReady]);

  useEffect(() => {
    if (!deferPreview || !previewReady || nearViewport) return;

    const timer = window.setTimeout(() => {
      setPreviewMounted(false);
      setPreviewReady(false);
    }, previewUnmountDelayMs);

    return () => window.clearTimeout(timer);
  }, [deferPreview, nearViewport, previewReady, previewUnmountDelayMs]);

  const previewIndices = useMemo(
    () => ({
      skin: item.slot === 'skin' ? item.riveIndex : 0,
      mood: 0,
      hat: item.slot === 'hat' ? item.riveIndex : 0,
      body: item.slot === 'body' ? item.riveIndex : 0,
      hand_item: item.slot === 'hand_item' ? item.riveIndex : 0,
    }),
    [item.riveIndex, item.slot],
  );

  const handleAction = (e?: React.MouseEvent) => {
    if (!actionLoading && onAction && e) {
      onAction(e);
    }
  };

  const isSelected = (selectedCount || 0) > 0;
  const previewCanvasSize: number | string = compact ? '130%' : 180;
  const centerFrog =
    centerFrogPreview && item.slot !== 'container' && !customPreview;
  const frogPreviewClassName = cn(
    centerFrog
      ? compact
        ? 'shrink-0 object-contain -translate-y-2'
        : 'object-contain -translate-y-3'
      : 'w-[125%] h-[125%] object-contain translate-y-[10%] min-[375px]:translate-y-[2%] min-[425px]:-translate-y-[4%] md:-translate-y-[5%]',
    previewClassName,
  );

  return (
    <motion.div
      ref={cardRef}
      onClick={(e) => {
        if (mode === 'inventory' || mode === 'trade' || mode === 'shop')
          handleAction(e);
      }}
      whileTap={{ scale: 0.95 }}
      animate={
        equipPulse === 'on'
          ? { scale: [1, 1.05, 1] }
          : equipPulse === 'off'
            ? { scale: [1, 0.97, 1] }
            : { scale: 1 }
      }
      transition={
        equipPulse
          ? { duration: 0.4, ease: [0.34, 1.56, 0.64, 1] }
          : { type: 'spring', stiffness: 500, damping: 30 }
      }
      onAnimationComplete={() => setEquipPulse(null)}
      // UX TWEAK: Smaller padding on mobile (p-2.5) -> Normal on desktop (md:p-3.5)
      // Added min-h-[220px] to ensure card has presence even if image fails
      className={cn(
        'group relative flex flex-col transition-[color,background-color,border-color,box-shadow] duration-300 overflow-hidden cursor-pointer w-full max-w-[240px] lg:max-w-[360px] mx-auto',
        compact
          ? 'p-1.5 pb-0 md:p-2 md:pb-0.5 rounded-xl border-2'
          : 'p-2.5 pb-1 md:p-3.5 md:pb-1.5 rounded-2xl border-[3px]',
        compact &&
          (mode === 'trade' ||
            (mode === 'inventory' && item.slot !== 'container')) &&
          'pb-1.5 md:pb-2',
        config.border,
        config.bg,
        isEquipped
          ? cn(
              config.shadow,
              'ring-2 ring-green-500/80 ring-offset-2 ring-offset-background',
            )
          : isSelected
            ? 'bg-primary/10 border-primary shadow-[0_0_15px_rgba(34,197,94,0.4)]'
            : cn(config.shadow, config.hoverGlow),
      )}
    >
      {/* Selected Indicator */}
      <AnimatePresence>
        {isEquipped && !customAction && !compact && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 550, damping: 18 }}
            className="absolute z-30 p-1 text-white bg-[#447d3f] rounded-full shadow-md top-1.5 right-1.5"
          >
            <Check className="w-3 h-3 md:w-3.5 md:h-3.5 stroke-[4]" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Rarity Tag */}
      {!hideRarity && <RarityCornerBadge rarity={item.rarity} />}

      <div
        className={cn(
          compact
            ? 'mt-0 mb-0.5 aspect-square rounded-lg'
            : 'mt-4 mb-1 md:mt-5 md:mb-2 aspect-[1/0.75] md:aspect-[1.2/1] rounded-xl',
          'mx-auto w-full flex items-center justify-center relative overflow-hidden',
          'bg-gradient-to-br shadow-inner',
          config.gradient,
        )}
      >
        {/* NEW Badge */}
        {isNew && (
          <div className="absolute bottom-0 left-0 z-20 px-2 py-1 text-[9px] font-black text-white bg-red-500 dark:bg-destructive dark:text-destructive-foreground rounded-tr-xl shadow-sm animate-pulse">
            NEW
          </div>
        )}

        <div
          className={cn(
            'absolute inset-0 z-10 flex justify-center',
            centerFrog ? 'items-center' : 'items-end',
          )}
        >
          {shouldShowPlaceholder ? (
            <LightweightItemPreview
              item={item}
              toneClassName={config.text}
            />
          ) : customPreview ? (
            customPreview
          ) : item.slot === 'container' ? (
            <PackArt
              tier={packTierForColor(item.riveIndex)}
              lively={!pausePreview}
              className={cn('h-[88%] self-center drop-shadow-xl', previewClassName)}
            />
          ) : hasItemArt(item) ? (
            <span className={cn('relative block self-center', centerFrog ? 'h-[80%] w-[80%]' : 'h-[84%] w-[84%]')}>
              <ItemArt item={item} />
            </span>
          ) : pausePreview ? (
            <FrogSnapshot
              className={frogPreviewClassName}
              indices={previewIndices}
              width={previewCanvasSize}
              height={previewCanvasSize}
              visualOffsetY={centerFrog ? 0 : undefined}
            />
          ) : (
            <Frog
              className={frogPreviewClassName}
              indices={previewIndices}
              width={previewCanvasSize}
              height={previewCanvasSize}
              visualOffsetY={centerFrog ? 0 : undefined}
              paused={false}
            />
          )}
        </div>

        {equipPulse === 'on' && (
          <motion.div
            initial={{ opacity: 0.6, scale: 0.7 }}
            animate={{ opacity: 0, scale: 1.4 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="absolute inset-0 z-20 rounded-xl pointer-events-none bg-[radial-gradient(circle,rgba(74,222,128,0.55)_0%,transparent_70%)]"
          />
        )}

        {mode === 'shop' ? (
          isOwned && (
            <div className="absolute top-1 right-1 z-20 flex items-center gap-0.5 rounded-md bg-[#447d3f] px-1.5 py-0.5 text-[9px] font-black text-white shadow-sm md:top-1.5 md:right-1.5 md:text-[10px]">
              <Check className="h-2.5 w-2.5 stroke-[4]" />
              {ownedCount > 1 ? `x${ownedCount}` : 'Owned'}
            </div>
          )
        ) : (
          (ownedCount > 1 || (mode === 'trade' && isSelected)) && (
            <StackBadge
              owned={ownedCount}
              selected={mode === 'trade' ? selectedCount || 0 : 0}
            />
          )
        )}
        <AnimatePresence>
          {mode === 'trade' && isSelected && !customAction && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 550, damping: 18 }}
              className="absolute bottom-1 right-1 z-20 rounded-full bg-primary p-1 text-primary-foreground shadow-md"
            >
              <Check className="h-3 w-3 stroke-[4]" />
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {compact && isEquipped && !customAction && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 550, damping: 18 }}
              className="absolute bottom-1 right-1 z-20 p-1 text-white bg-[#447d3f] rounded-full shadow-md"
            >
              <Check className="w-3 h-3 stroke-[4]" />
            </motion.div>
          )}
        </AnimatePresence>
        {previewTopLeftBadge ? (
          <div className="absolute left-1 top-1 z-20 md:left-1.5 md:top-1.5">
            {previewTopLeftBadge}
          </div>
        ) : null}
      </div>

      {/* Actions */}
      <div className="w-full mx-auto mt-0 md:w-3/4">
        {/* Custom Action (e.g. Claim) */}
        {customAction && (
          <div className="w-full" onClick={(e) => e.stopPropagation()}>
            {customAction}
          </div>
        )}

        {/* Shop Button */}
        {mode === 'shop' && !customAction && (
          <button
            key="buy"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAction?.(e);
            }}
            disabled={actionLoading}
            className={cn(
              'group/buy w-full flex items-center justify-center gap-1 font-black tracking-tight transition-colors active:scale-95 bg-transparent border-0 shadow-none',
              compact ? 'h-7 text-xs md:text-sm' : 'h-8 text-sm md:text-base',
              tradeOnly
                ? cn(config.text, 'hover:brightness-110')
                : canAfford
                  ? compact
                    ? 'text-foreground hover:brightness-110'
                    : cn(config.text, 'hover:brightness-110')
                  : 'text-red-600 dark:text-red-400',
              actionLoading && 'opacity-60 cursor-wait',
            )}
          >
            {actionLoading ? (
              <span>...</span>
            ) : actionLabel ? (
              <span>{actionLabel}</span>
            ) : tradeOnly ? (
              <span className="inline-flex items-center gap-1 text-[12px] md:text-[13px]">
                <Repeat
                  className="h-3 w-3 md:h-3.5 md:w-3.5"
                  strokeWidth={3}
                />
                Trade only
              </span>
            ) : (
              <FlyAmount amount={item.priceFlies ?? 0} size={compact ? 13 : 15} />
            )}
          </button>
        )}

        {/* Equip Status Bar (Inventory Mode) */}
        {mode === 'inventory' &&
          !compact &&
          !customAction &&
          item.slot !== 'container' && (
          <div
            className={cn(
              'h-7 md:h-8 w-full flex items-center justify-center gap-1 rounded-lg text-[12px] md:text-[13px] font-black tracking-wide transition-colors duration-200',
              isEquipped
                ? 'bg-[#447d3f] text-white shadow-md'
                : 'bg-primary/15 text-primary border border-primary/30 group-hover:bg-primary/25',
            )}
          >
            {isEquipped ? (
              <>
                <Check className="w-3 h-3 md:w-3.5 md:h-3.5 stroke-[4]" />
                <span>Equipped</span>
              </>
            ) : (
              <span>Equip</span>
            )}
          </div>
        )}

        {/* Drop Rates Button (Containers only) */}
        {item.slot === 'container' && !hideDropRates && (
          <DropRatesButton giftId={item.id} name={item.name} color={item.riveIndex} />
        )}
      </div>
    </motion.div>
  );
}

export const ItemCard = memo(ItemCardComponent);

function LightweightItemPreview({
  item,
  toneClassName,
}: {
  item: ItemDef;
  toneClassName: string;
}) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <PreviewSkeleton toneClassName={toneClassName} />
    </div>
  );
}

function PreviewSkeleton({
  toneClassName,
}: {
  toneClassName: string;
}) {
  return (
    <div
      className={cn(
        'absolute inset-0 overflow-hidden rounded-xl',
        toneClassName,
      )}
    >
      <div className="absolute inset-y-[-24%] left-0 w-1/3 bg-gradient-to-r from-transparent via-white/65 to-transparent opacity-90 animate-[shine_1.35s_ease-in-out_8_both] dark:via-current dark:opacity-20" />
    </div>
  );
}

function DropRatesButton({ giftId, name, color }: { giftId: string; name: string; color: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        className="mt-1.5 flex min-h-8 w-full items-center justify-center gap-1 rounded-lg py-1 text-[12px] font-bold text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
      >
        <Info className="h-3.5 w-3.5" />
        Chances
      </button>
      <GiftOddsSheet open={open} giftId={giftId} name={name} color={color} onClose={() => setOpen(false)} />
    </>
  );
}

export function GiftOddsButton({
  giftId,
  name,
  color,
  className,
}: {
  giftId: string;
  name: string;
  color: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`See the chances for ${name}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className={cn(
          'group/odds grid size-11 touch-manipulation place-items-center rounded-full outline-none',
          className,
        )}
      >
        <span className="grid size-5 place-items-center rounded-full bg-primary/10 text-[12px] font-black leading-none text-primary dark:bg-primary/15 transition-transform group-active/odds:scale-90 group-focus-visible/odds:ring-2 group-focus-visible/odds:ring-primary">
          ?
        </span>
      </button>
      <GiftOddsSheet open={open} giftId={giftId} name={name} color={color} onClose={() => setOpen(false)} />
    </>
  );
}
