'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import Fly from '@/components/ui/fly';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { useSheetStore } from '@/lib/sheetStore';
import { isFlyEarnActive } from '@/lib/flyEarn';
import { afterFliesLand, isFlyCounterHeld, subscribeFlyCounterHold } from '@/lib/flyFlight';
import { hapticTick } from '@/lib/haptics';
import { useWishlist } from '@/hooks/useWishlist';
import { cn } from '@/lib/utils';

type Variant = 'mobile' | 'desktop';

interface Props {
  balance: number;
  variant?: Variant;
  onClick?: () => void;
  /**
   * Celebrate every increment regardless of the earn window. Used by toast
   * pills and demos that feed the counter a scripted balance; the default
   * only celebrates increments that follow a real earn action, so passive
   * cache revalidations update the number silently.
   */
  alwaysCelebrate?: boolean;
  /**
   * Fill the pill toward the pinned wishlist item. Off by default so demo and
   * toast counters stay presentational (and skip the summary subscription).
   */
  showGoal?: boolean;
  flyTarget?: boolean;
  rewardGain?: number;
}

export function FlyCounter({
  balance: liveBalance,
  variant = 'desktop',
  onClick,
  alwaysCelebrate = false,
  showGoal = false,
  flyTarget = false,
  rewardGain,
}: Props) {
  const { wishlist, progress } = useWishlist(showGoal);
  const goalReached = !!progress?.reached;
  const held =
    useSyncExternalStore(subscribeFlyCounterHold, isFlyCounterHeld, () => false) && flyTarget;
  const heldBalanceRef = useRef(liveBalance);
  if (!held) heldBalanceRef.current = liveBalance;
  const balance = held ? heldBalanceRef.current : liveBalance;
  // Held gains celebrate once the screen is clear again (read here, in the
  // leaf, rather than in the layout-level header — subscribing in the header
  // trips Next's dev HMR/PPR refresh loop).
  const anySheetOpen = useSheetStore((s) => s.count > 0);
  const prevRef = useRef(balance);
  // Skip the very first run so initial load / login doesn't trigger the
  // bump animation — only real increments after mount should fire it.
  const hasMountedRef = useRef(false);
  const [bump, setBump] = useState<{ delta: number } | null>(null);
  const bumpTimer = useRef<number | null>(null);
  const pendingDeltaRef = useRef(0);

  useEffect(
    () => () => {
      if (bumpTimer.current) window.clearTimeout(bumpTimer.current);
    },
    [],
  );

  const pillRef = useRef<HTMLDivElement>(null);
  const padRef = useRef<HTMLSpanElement>(null);
  const haloRef = useRef<HTMLSpanElement>(null);
  const sparkHostRef = useRef<HTMLSpanElement>(null);

  const celebrate = useCallback((delta: number) => {
    setBump((curr) => ({ delta: (curr?.delta ?? 0) + delta }));
    hapticTick();
    if (bumpTimer.current) window.clearTimeout(bumpTimer.current);
    bumpTimer.current = window.setTimeout(() => setBump(null), 1200);
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const easing = 'cubic-bezier(0.32, 0.72, 0, 1)';
    padRef.current?.animate(
      [
        { transform: 'scale(1) rotate(0deg)' },
        { transform: 'scale(1.24) rotate(-10deg)', offset: 0.28 },
        { transform: 'scale(0.94) rotate(5deg)', offset: 0.6 },
        { transform: 'scale(1) rotate(0deg)' },
      ],
      { duration: 640, easing },
    );
    pillRef.current?.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.07)', offset: 0.3 },
        { transform: 'scale(1)' },
      ],
      { duration: 520, easing },
    );
    haloRef.current?.animate(
      [
        { opacity: 0, transform: 'scale(0.85)' },
        { opacity: 1, transform: 'scale(1.08)', offset: 0.3 },
        { opacity: 0, transform: 'scale(1.3)' },
      ],
      { duration: 900, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    const host = sparkHostRef.current;
    if (host) {
      const burst = document.createElement('span');
      burst.setAttribute('aria-hidden', 'true');
      burst.className = 'task-enter-sparks';
      burst.style.left = '50%';
      burst.style.top = '50%';
      for (let i = 0; i < 8; i++) {
        const spark = document.createElement('span');
        spark.className = 'task-enter-spark';
        spark.style.setProperty('--spark-angle', `${i * 45 + 22}deg`);
        spark.style.animationDelay = `${80 + i * 14}ms`;
        spark.style.backgroundColor = i % 2 ? '#f59e0b' : '#447d3f';
        burst.appendChild(spark);
      }
      host.appendChild(burst);
      window.setTimeout(() => burst.remove(), 900);
    }
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      prevRef.current = balance;
      return;
    }
    const prev = prevRef.current;
    prevRef.current = balance;
    if (balance <= prev) return;
    if (!alwaysCelebrate && !isFlyEarnActive()) return;
    const delta = balance - prev;
    // Gains that land behind a sheet/overlay (e.g. a reward reveal) are held
    // and celebrated once the screen is clear again.
    if (!alwaysCelebrate && anySheetOpen) {
      pendingDeltaRef.current += delta;
      return;
    }
    afterFliesLand(() => celebrate(delta));
  }, [balance, alwaysCelebrate, anySheetOpen, celebrate]);

  useEffect(() => {
    if (anySheetOpen || pendingDeltaRef.current <= 0) return;
    const delta = pendingDeltaRef.current;
    pendingDeltaRef.current = 0;
    afterFliesLand(() => celebrate(delta));
  }, [anySheetOpen, celebrate]);

  const isMobile = variant === 'mobile';
  const ringRatio = showGoal && wishlist && progress ? progress.ratio : null;
  const RING = 2 * Math.PI * 15;
  const label = `${balance.toLocaleString()} flies` + (wishlist
    ? `, saving for ${wishlist.name}, ${progress?.remaining ?? 0} to go`
    : '');

  return (
    <div
      ref={pillRef}
      role={onClick ? undefined : 'img'}
      aria-label={onClick ? undefined : label}
      className={cn(
        'relative flex shrink-0 items-center border bg-[#ecf3eb] text-[#254622] dark:bg-[#25392e] dark:text-[#e1f9d6]',
        isMobile && onClick ? 'h-11 rounded-[14px]' : 'h-10 rounded-2xl',
        ringRatio !== null ? 'gap-1.5 pl-1' : 'gap-0.5 pl-0.5',
        goalReached ? 'border-amber-400' : 'border-transparent',
        onClick ? 'pr-10 motion-safe:transition-transform active:translate-y-px' : 'pr-3',
        rewardGain && 'h-12 gap-1.5 rounded-full border-2 border-white bg-[#fffdf3] pl-1.5 pr-1.5 text-[#21381e] shadow-[0_3px_0_#d8ad43,0_6px_16px_#17200e40] dark:bg-[#fffdf3] dark:text-[#21381e]',
      )}
    >
      <span
        ref={haloRef}
        aria-hidden
        className="pointer-events-none absolute -inset-2 rounded-full bg-[radial-gradient(closest-side,rgba(245,158,11,0.32),rgba(79,145,73,0.16)_60%,transparent)] opacity-0"
      />
      <span
        ref={sparkHostRef}
        aria-hidden
        className="relative grid size-8 shrink-0 place-items-center"
      >
        {ringRatio !== null && (
          <svg
            aria-hidden
            viewBox="0 0 32 32"
            className="absolute inset-0 -rotate-90"
          >
            <circle
              cx="16"
              cy="16"
              r="15"
              fill="none"
              strokeWidth="2"
              className="stroke-primary/15"
            />
            <circle
              cx="16"
              cy="16"
              r="15"
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={RING}
              strokeDashoffset={RING * (1 - Math.max(0.04, ringRatio))}
              className={goalReached ? 'stroke-amber-500' : 'stroke-primary'}
              style={{
                transition: 'stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          </svg>
        )}
        <span
          ref={padRef}
          data-fly-counter={flyTarget ? '' : undefined}
          className={cn(
            'fly-purse-pad relative grid place-items-center',
            ringRatio !== null ? 'size-[26px]' : 'size-8',
          )}
        >
          <Fly
            size={ringRatio !== null ? 26 : rewardGain ? 42 : isMobile ? 36 : 32}
            oversample={1.5}
            paused
            y={ringRatio !== null ? -3 : rewardGain ? -5 : -4}
            className="absolute"
            interactive={false}
          />
        </span>
      </span>

      <AnimatedNumber
        value={balance}
        haptics
        className={cn('relative text-[15px] font-black leading-none tabular-nums tracking-tight', rewardGain && 'text-[17px]')}
      />
      {!!rewardGain && (
        <span className="ml-1 rounded-full bg-[#41793a] px-2.5 py-1.5 text-sm font-black leading-tight tabular-nums text-white">
          +{rewardGain.toLocaleString()}
        </span>
      )}

      {onClick && (
        <button type="button" onClick={onClick} aria-label={`${label}. Get more flies`}
          className="group absolute -inset-y-px inset-x-0 flex items-center justify-end rounded-[inherit] pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
          <span className="pointer-events-none mb-0.5 grid size-6 place-items-center rounded-[9px] bg-[#447d3f] text-white shadow-[0_2px_0_#2c511a] group-hover:bg-[#366e31] group-active:shadow-none">
            <Plus aria-hidden className="size-4 stroke-[3.25]" />
          </span>
        </button>
      )}

      <AnimatePresence>
        {bump && !rewardGain && (
          <motion.span
            key="bump"
            initial={{ opacity: 0, x: '-50%', y: -10, scale: 0.3, rotate: -10 }}
            animate={{
              opacity: 1,
              x: '-50%',
              y: 8,
              scale: bump.delta >= 10 ? 1.14 : bump.delta >= 5 ? 1.07 : 1,
              rotate: 0,
            }}
            exit={{
              opacity: 0,
              x: '-50%',
              y: -8,
              scale: 0.4,
              transition: { duration: 0.18, ease: [0.5, 0, 0.9, 0.4] },
            }}
            transition={{
              type: 'spring',
              stiffness: 560,
              damping: 19,
              opacity: { duration: 0.12 },
            }}
            style={{ transformOrigin: '50% 0%' }}
            className="pointer-events-none absolute left-1/2 top-full z-20 mt-0.5 grid h-6 place-items-center rounded-full bg-[#447d3f] px-2.5 text-[12px] font-black leading-none text-white shadow-[0_2px_0_0_#2c511a]"
          >
            <motion.span
              key={bump.delta}
              initial={{ scale: 1.5 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 560, damping: 16 }}
              className="inline-block tabular-nums"
            >
              +{bump.delta}
            </motion.span>
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
