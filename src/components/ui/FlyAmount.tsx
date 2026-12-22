'use client';

import React from 'react';
import { useReducedMotion } from 'framer-motion';
import Fly from '@/components/ui/fly';
import { cn } from '@/lib/utils';

const COIN_TO_TEXT = 1.62;
const COIN_MIN = 17;
const FLY_TO_COIN = 1.3;
const ART_DROP = 1 / 9;
const GAP_EM = 0.3;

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

export function FlyCoin({
  size = 28,
  alwaysPlay = false,
  className,
}: {
  size?: number;
  alwaysPlay?: boolean;
  className?: string;
}) {
  const fly = Math.round(size * FLY_TO_COIN);
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none relative inline-block shrink-0 leading-none', className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 52 52" className="absolute inset-0 h-full w-full overflow-visible">
        <circle cx="26" cy="28.6" r="23.4" fill="#3c7431" />
        <circle cx="26" cy="24.6" r="22" fill="#c3ec84" stroke="#3c7431" strokeWidth="3.4" />
        <path d="M9.8 21.5A17 17 0 0 1 19 10.2" fill="none" stroke="#f2ffd0" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <span className="absolute" style={{ left: Math.round((size - fly) / 2), top: Math.round((size - fly) / 2 - fly * ART_DROP) }}>
        <Fly size={fly} className="block" paused={!alwaysPlay} alwaysPlay={alwaysPlay} interactive={false} oversample={1.5} />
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
  const size = Math.max(COIN_MIN, Math.round(textPx * COIN_TO_TEXT));
  return (
    <span
      aria-hidden
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
      style={{ height: textPx, marginInlineEnd: Math.round(textPx * GAP_EM) }}
    >
      <FlyCoin size={size} alwaysPlay={alwaysPlay} />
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
  className,
  iconClassName,
}: {
  amount: number | React.ReactNode;
  size?: number;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full bg-white py-[7px] pl-[5px] pr-2.5 font-black leading-none text-[#1d3319] shadow-[0_1.5px_0_rgba(20,40,60,0.14)]',
        className,
      )}
    >
      <FlyAmount amount={amount} size={size} iconClassName={iconClassName} />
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
