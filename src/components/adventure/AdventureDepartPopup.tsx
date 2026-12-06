'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import Frog, { type WardrobeSlot } from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { hapticCelebrate } from '@/lib/haptics';
import {
  ADVENTURE_TASK_BOOST_MS,
  formatTripLeft,
} from '@/lib/adventure/adventure';

export function AdventureDepartPopup({
  frogName,
  reward,
  tripLeftMs,
  indices,
  onGo,
}: {
  frogName: string | null;
  reward: number;
  tripLeftMs: number;
  indices?: Partial<Record<WardrobeSlot, number>>;
  onGo: () => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { entered, markEntered } = useEntrance(true);
  useRegisterOpenSheet(true);

  useEffect(() => {
    hapticCelebrate();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    confetti({
      particleCount: 80,
      spread: 75,
      startVelocity: 40,
      origin: { y: 0.42 },
      zIndex: 99999,
      colors: ['#fbbf24', '#38bdf8', '#8fc36d', '#ffffff'],
    });
  }, []);

  useEffect(() => {
    if (entered) buttonRef.current?.focus({ preventScroll: true });
  }, [entered]);

  if (typeof document === 'undefined') return null;

  const who = frogName ?? 'Your frog';
  const boostMinutes = Math.round(ADVENTURE_TASK_BOOST_MS / 60_000);

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="adventure-depart-title"
      className="fixed inset-0 z-[10002] flex items-end justify-center bg-sky-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-5"
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        onAnimationComplete={markEntered}
        className="relative w-full overflow-hidden rounded-t-[28px] bg-background px-6 pb-[calc(env(safe-area-inset-bottom)+1.75rem)] pt-7 text-center sm:max-w-md sm:rounded-[28px]"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-sky-200/70 to-transparent dark:from-sky-500/20"
        />
        <SheetEnteredContext.Provider value={entered}>
          <div className="relative mx-auto flex h-[120px] w-[210px] items-end justify-center">
            <Frog width={210} height={188} indices={indices} arrive="pop" greet="celebrate" />
          </div>
        </SheetEnteredContext.Provider>

        <p className="relative mt-1 text-[13px] font-black uppercase tracking-[0.08em] text-amber-600 dark:text-amber-300">
          Energy full
        </p>
        <h2
          id="adventure-depart-title"
          className="relative mt-1 text-[22px] font-black leading-tight tracking-tight text-foreground"
        >
          {who} is off on an adventure!
        </h2>
        <p className="relative mx-auto mt-2 max-w-[19rem] text-[15px] font-medium leading-snug text-muted-foreground">
          Back in {formatTripLeft(tripLeftMs)}. Each task you finish brings {frogName ?? 'your frog'} home {boostMinutes} minutes sooner.
        </p>

        <div className="relative mx-auto mt-4 flex w-fit items-center gap-2 rounded-2xl bg-amber-400/15 py-2 pl-2 pr-4">
          <span className="grid h-9 w-9 place-items-center">
            <Fly size={34} y={-2} paused />
          </span>
          <span className="text-[17px] font-black tabular-nums text-foreground">
            +{reward} flies
          </span>
        </div>

        <button
          ref={buttonRef}
          type="button"
          onClick={onGo}
          className="relative mt-6 flex w-full items-center justify-center rounded-2xl bg-[#447d3f] py-3.5 text-base font-black tracking-tight text-white shadow-[0_4px_0_#2c511a] transition-all active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#447d3f] focus-visible:ring-offset-2"
        >
          Let&apos;s go
        </button>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
