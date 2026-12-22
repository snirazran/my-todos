'use client';

import React from 'react';
import { useReducedMotion } from 'framer-motion';
import Fly from '@/components/ui/fly';
import { cn } from '@/lib/utils';

const MARK_TO_TEXT = 1.8;
const MARK_MIN = 19;
const ART_WIDTH = 0.55;
const ART_CENTER_Y = 0.6225;
const ART_DROP = 1 / 9;
const GAP_EM = 0.24;
const INSET_MARK = 1.42;
const INSET_HEIGHT = 2;

/** The Rive artboard includes space for the wing movement around the fly. */
export function RewardFly({ className, size = 64, paused = false }: {
  className?: string;
  size?: number;
  paused?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <span aria-hidden className={cn('pointer-events-none flex size-10 shrink-0 items-center justify-center', className)}>
      <Fly className="shrink-0" size={size} y={-Math.round(size * ART_DROP)}
        interactive={false} oversample={1.5} paused={paused || !!reduceMotion} alwaysPlay />
    </span>
  );
}

export function FlyMark({
  size = 28,
  alwaysPlay = false,
  className,
}: {
  size?: number;
  alwaysPlay?: boolean;
  className?: string;
}) {
  const box = Math.round(size / ART_WIDTH);
  return (
    <span
      aria-hidden
      data-fly-mark
      className={cn(
        'pointer-events-none relative inline-block shrink-0 leading-none dark:brightness-[1.2]',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <span className="absolute" style={{ left: Math.round((size - box) / 2), top: Math.round(size / 2 - box * ART_CENTER_Y) }}>
        <Fly size={box} className="block" paused={!alwaysPlay} alwaysPlay={alwaysPlay} interactive={false} oversample={1.5} />
      </span>
    </span>
  );
}

export function FlyIcon({
  textPx = 14,
  alwaysPlay = false,
  className,
}: {
  textPx?: number;
  alwaysPlay?: boolean;
  className?: string;
}) {
  const size = Math.max(MARK_MIN, Math.round(textPx * MARK_TO_TEXT));
  return (
    <span
      aria-hidden
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
      style={{ height: textPx, marginInlineEnd: Math.round(textPx * GAP_EM) }}
    >
      <FlyMark size={size} alwaysPlay={alwaysPlay} className="-translate-y-px" />
    </span>
  );
}

export function FlyAmount({
  amount,
  size = 14,
  alwaysPlay,
  className,
  iconClassName,
}: {
  amount: number | React.ReactNode;
  size?: number;
  alwaysPlay?: boolean;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap tabular-nums',
        className,
      )}
      style={{ fontSize: size }}
    >
      <FlyIcon textPx={size} alwaysPlay={alwaysPlay} className={iconClassName} />
      {typeof amount === 'number' ? amount.toLocaleString() : amount}
    </span>
  );
}

export function FlyPriceChip({
  amount,
  size = 15,
  inset = false,
  className,
  iconClassName,
}: {
  amount: number | React.ReactNode;
  size?: number;
  inset?: boolean;
  className?: string;
  iconClassName?: string;
}) {
  const height = Math.round(size * INSET_HEIGHT);
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full bg-white font-black leading-none text-[#1d3319] shadow-[0_1.5px_0_rgba(20,40,60,0.14)] dark:[&_[data-fly-mark]]:brightness-100',
        !inset && 'py-[7px] pl-[7px] pr-2.5',
        className,
      )}
      style={inset ? { height, paddingInline: `${Math.round(height * 0.2)}px ${Math.round(height * 0.34)}px` } : undefined}
    >
      {inset ? (
        <span className="inline-flex items-center whitespace-nowrap tabular-nums" style={{ fontSize: size, gap: Math.round(size * 0.28) }}>
          <FlyMark size={Math.round(size * INSET_MARK)} />
          {typeof amount === 'number' ? amount.toLocaleString() : amount}
        </span>
      ) : <FlyAmount amount={amount} size={size} iconClassName={iconClassName} />}
    </span>
  );
}

export function FlyBalance({ amount, label = 'Fly balance', className }: {
  amount: number | React.ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex h-10 shrink-0 items-center rounded-2xl bg-[#ecf3eb] pl-2 pr-3 font-black leading-none text-[#254622] dark:bg-[#25392e] dark:text-[#e1f9d6]', className)}>
      <span className="sr-only">{label}</span>
      <FlyAmount amount={amount} size={16} />
    </span>
  );
}
