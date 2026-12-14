'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { X } from 'lucide-react';
import Frog, { type WardrobeSlot } from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { FrogSpeechBubble } from '@/components/ui/FrogSpeechBubble';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { hapticCelebrate } from '@/lib/haptics';
import { playCelebrate } from '@/lib/catchSounds';
import { useWideStage } from '@/hooks/useWideStage';
import { TRAIN_FROG_ART_BOTTOM, roomFrogBox } from '@/lib/room/geometry';
import { cn } from '@/lib/utils';
import { ADVENTURE_TASK_BOOST_MS, formatTripLeft } from '@/lib/adventure/adventure';
import { JourneyScene } from './JourneyScene';

const CROP_TOP = 330;
const CROP_BOTTOM = 1180;
const LAND_FALLBACK_MS = 2600;
const FROG_LINE = 'Window seat claimed!';
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

function TrainSeat({
  indices,
  onLanded,
  landed,
  wide,
}: {
  indices?: Partial<Record<WardrobeSlot, number>>;
  onLanded: () => void;
  landed: boolean;
  wide: boolean;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(0);
  const [trainShown, setTrainShown] = useState(false);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => setHeight(frame.clientHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const scale = height / (CROP_BOTTOM - CROP_TOP);
  const top = -CROP_TOP * scale;
  const frog = roomFrogBox(scale, top, TRAIN_FROG_ART_BOTTOM);

  return (
    <div ref={frameRef} className="absolute inset-0 overflow-hidden bg-[#fbe3c8]">
      {height > 0 && (
        <>
          <JourneyScene
            metrics={{ scale, top }}
            mode="ride"
            active
            onShown={() => setTrainShown(true)}
            className="absolute inset-0"
          />
          <div
            className="pointer-events-none absolute"
            style={{
              top: frog.frogTop,
              left: `calc(50% - ${frog.frogWidth / 2}px)`,
              width: frog.frogWidth,
              height: frog.frogHeight,
            }}
          >
            <Frog
              width={frog.frogWidth}
              height={frog.frogHeight}
              visualOffsetY={0}
              indices={indices}
              placeholder
              arrive="drop"
              holdArrival={!trainShown}
              onArrived={onLanded}
              greet="celebrate"
              stage
            />
          </div>
          {landed && (
            <div
              className="pointer-events-none absolute"
              style={{
                left: `calc(50% + ${Math.round(frog.frogWidth * 0.3)}px)`,
                top: frog.frogArtTop + Math.round(frog.frogHeight * 0.1),
              }}
            >
              <FrogSpeechBubble
                side
                rate={0}
                done={0}
                total={0}
                fixedMessage={FROG_LINE}
                messageClassName={wide ? '!text-[15px]' : '!text-[14px]'}
                className="!left-0 !top-0 [--bubble-max:9.5rem]"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Ticket({
  tripLeftMs,
  reward,
  frogName,
  landed,
}: {
  tripLeftMs: number;
  reward: number;
  frogName: string | null;
  landed: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const boostMinutes = Math.round(ADVENTURE_TASK_BOOST_MS / 60_000);

  return (
    <div className="relative flex w-full rounded-[22px] bg-[hsl(var(--card-raised))] text-left shadow-[0_0_0_1px_rgba(15,23,42,0.04),0_2px_0_0_rgba(15,23,42,0.07)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_2px_0_0_rgba(0,0,0,0.35)]">
      <div className="min-w-0 flex-1 px-5 pb-4 pt-3.5">
        <p className="text-[13px] font-bold text-muted-foreground">Back in</p>
        <p className="mt-0.5 text-[34px] font-black leading-none tracking-tight tabular-nums text-sky-600 dark:text-sky-300">
          {formatTripLeft(tripLeftMs)}
        </p>
        <p className="mt-2 text-pretty text-[13px] font-semibold leading-snug text-muted-foreground">
          Every task you finish brings {frogName ?? 'your frog'} home {boostMinutes} min sooner.
        </p>
      </div>

      <div aria-hidden className="relative w-0">
        <span className="absolute -left-[10px] -top-[10px] h-5 w-5 rounded-full bg-background" />
        <span className="absolute -bottom-[10px] -left-[10px] h-5 w-5 rounded-full bg-background" />
        <span className="absolute inset-y-4 left-[-1px] border-l-2 border-dashed border-foreground/[0.12]" />
      </div>

      <motion.div
        initial={reduceMotion ? false : { scale: 0.6, rotate: -14, opacity: 0 }}
        animate={landed ? { scale: 1, rotate: 0, opacity: 1 } : undefined}
        transition={{ type: 'spring', stiffness: 380, damping: 15, delay: 0.32 }}
        className="flex w-[104px] shrink-0 flex-col items-center justify-center pb-3 pt-2"
      >
        <span className="grid h-11 w-11 place-items-center">
          <Fly size={42} y={-2} paused={!landed} />
        </span>
        <span className="text-[22px] font-black leading-none tabular-nums text-foreground">
          +{reward}
        </span>
        <span className="mt-1 text-[12px] font-bold text-amber-600 dark:text-amber-300">
          {reward === 1 ? 'fly' : 'flies'}
        </span>
      </motion.div>
    </div>
  );
}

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
  const wide = useWideStage();
  const reduceMotion = useReducedMotion();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { entered, markEntered } = useEntrance(true);
  const [landed, setLanded] = useState(false);
  const goRef = useRef(onGo);
  goRef.current = onGo;
  useRegisterOpenSheet(true);

  const land = useCallback(() => setLanded(true), []);

  useEffect(() => {
    const timer = window.setTimeout(land, LAND_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [land]);

  useEffect(() => {
    if (!landed) return;
    hapticCelebrate();
    playCelebrate();
    buttonRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    if (reduceMotion) return;
    void confetti({
      particleCount: 90,
      spread: 80,
      startVelocity: 38,
      origin: wide ? { x: 0.32, y: 0.4 } : { y: 0.3 },
      zIndex: 99999,
      colors: ['#fbbf24', '#38bdf8', '#93df6e', '#4f9a45', '#ffffff'],
      disableForReducedMotion: true,
    });
  }, [landed, reduceMotion, wide]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      goRef.current();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (typeof document === 'undefined') return null;

  const who = frogName ?? 'Your frog';

  const reveal = (delay: number) =>
    reduceMotion
      ? { initial: false as const, animate: { opacity: 1, y: 0 } }
      : {
          initial: { opacity: 0, y: 14 },
          animate: landed ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 },
          transition: { delay, type: 'spring' as const, stiffness: 260, damping: 24 },
        };

  const scene = (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden',
        wide
          ? 'h-[460px] rounded-[40px] shadow-[0_18px_40px_-22px_rgba(60,35,10,0.55)]'
          : 'min-h-[calc(env(safe-area-inset-top)+15rem)] max-h-[calc(env(safe-area-inset-top)+30rem)] flex-1',
      )}
    >
      <SheetEnteredContext.Provider value={entered}>
        <TrainSeat indices={indices} onLanded={land} landed={landed} wide={wide} />
      </SheetEnteredContext.Provider>
    </div>
  );

  const heading = (
    <motion.h2
      {...reveal(0)}
      id="adventure-depart-title"
      className={cn(
        'text-balance font-black tracking-tight text-foreground',
        wide ? 'text-left text-[40px] leading-[1.04]' : 'text-center text-[26px] leading-[1.1] short-screen:text-[23px]',
      )}
    >
      {who} is off on an adventure!
    </motion.h2>
  );

  const ticket = (
    <motion.div {...reveal(0.1)} className={wide ? 'mt-7' : 'mt-5'}>
      <Ticket tripLeftMs={tripLeftMs} reward={reward} frogName={frogName} landed={landed} />
    </motion.div>
  );

  const action = (
    <motion.div {...reveal(0.22)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={onGo}
        className="flex w-full items-center justify-center rounded-2xl bg-[#447d3f] py-3.5 text-base font-black tracking-tight text-white shadow-[0_4px_0_#2c511a] transition-[transform,box-shadow] duration-150 ease-out active:translate-y-0.5 active:shadow-[0_2px_0_#2c511a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#447d3f] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        Let&apos;s go
      </button>
    </motion.div>
  );

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="adventure-depart-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
      onAnimationComplete={markEntered}
      className="fixed inset-0 z-[10002] flex select-none flex-col overflow-hidden bg-background"
    >
      {wide ? (
        <div className="no-scrollbar relative flex min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-12 py-10">
          <div className="m-auto grid w-full max-w-[64rem] grid-cols-[1.15fr_1fr] items-center gap-16">
            {scene}
            <div className="w-full max-w-[26rem] justify-self-center">
              {heading}
              {ticket}
              <div className="mt-7">{action}</div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onGo}
            className="absolute right-6 top-6 grid h-11 w-11 place-items-center rounded-full bg-foreground/[0.06] text-muted-foreground transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      ) : (
        <>
          <div className="no-scrollbar relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain">
            {scene}
            <div className="relative z-10 -mt-7 shrink-0 rounded-t-[28px] bg-background px-6 pt-7 shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] short-screen:pt-5">
              <div className="mx-auto flex w-full max-w-sm flex-col">
                {heading}
                {ticket}
              </div>
            </div>
          </div>
          <div className="relative shrink-0 px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 short-screen:pb-[calc(0.75rem+env(safe-area-inset-bottom))] short-screen:pt-3">
            <div className="mx-auto w-full max-w-sm">{action}</div>
          </div>
        </>
      )}
    </motion.div>,
    document.body,
  );
}
