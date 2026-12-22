'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useAnimate, useReducedMotion } from 'framer-motion';
import { RotatingRays } from '@/components/ui/gift-box/RotatingRays';
import { TICKETS_PER_GIFT } from '@/lib/adventure/adventure';
import { playBoxPop, playCelebrate, playFlyLand } from '@/lib/catchSounds';
import { hapticCelebrate, hapticImpact, hapticSelect } from '@/lib/haptics';
import { preloadGiftFile } from '@/lib/riveLoader';
import { cn } from '@/lib/utils';
import { MiniTicket } from './TicketCard';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const TICKET_W = 58;
const TICKET_H = 77;
const FAN_X = 64;
const TOSS_S = 0.66;
const TOSS_GAP_S = 0.17;
const APEX = 0.6;
const UPRIGHT = 359.5;
const SPARKS = 14;

const BOX_UNITS = 900;
const BOX_UNITS_H = 861;
const BOX_MIDDLE = 447;
const LID_CLIP = 'polygon(0 0, 100% 0, 100% 47%, 87.8% 50.2%, 60.8% 60.7%, 11.6% 52.3%, 0 50%)';
const BODY_CLIP = 'polygon(0 50%, 11.6% 52.3%, 60.8% 60.7%, 87.8% 50.2%, 100% 47%, 100% 100%, 0 100%)';
const SPARK_PATH = 'M12 0c1.2 7.4 4.6 10.8 12 12-7.4 1.2-10.8 4.6-12 12-1.2-7.4-4.6-10.8-12-12C7.4 10.8 10.8 7.4 12 0Z';

type Phase = 'wait' | 'toss' | 'ready';

const layoutFor = (width: number, height: number) => {
  const box = Math.max(144, Math.min(216, height * 0.26));
  const unit = box / BOX_UNITS;
  const boxTop = height * 0.47 - (BOX_UNITS_H * unit) / 2;
  const x = width / 2;
  const ticketScale = Math.min(0.72, (262 * unit) / TICKET_H);
  return {
    box,
    boxTop,
    x,
    boxLeft: x - BOX_MIDDLE * unit,
    mouthY: boxTop + 440 * unit,
    floorY: boxTop + 535 * unit + (TICKET_H * ticketScale) / 2,
    ticketScale,
    fanY: boxTop + BOX_UNITS_H * unit + 62,
    gap: Math.min(FAN_X, (x - TICKET_W) / 2),
  };
};

const fanSpot = (index: number, gap: number) => {
  const offset = index - (TICKETS_PER_GIFT - 1) / 2;
  return { x: offset * gap, y: offset * offset * 9, rotate: offset * 9 };
};

function Sparks({ count, reach, size }: { count: number; reach: number; size: number }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const distance = i % 2 ? reach : reach * 0.74;
    return (
      <motion.svg
        key={i}
        aria-hidden
        viewBox="0 0 24 24"
        className="pointer-events-none absolute"
        style={{ width: size, height: size, left: -size / 2, top: -size / 2, fill: i % 3 ? '#ffd573' : '#8fdd74' }}
        initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
        animate={{
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance,
          scale: [0.4, 1.2, 0.5],
          opacity: [1, 1, 0],
          rotate: 90,
        }}
        transition={{ duration: 0.75, ease: EASE_OUT }}
      >
        <path d={SPARK_PATH} />
      </motion.svg>
    );
  });
}

export function TicketTrade({
  slots,
  onOpenGift,
}: {
  slots: DOMRect[];
  onOpenGift: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(reduceMotion ? 'ready' : 'wait');
  const [landed, setLanded] = useState(0);
  const [stage, animate] = useAnimate<HTMLDivElement>();
  const tickets = useRef<(HTMLSpanElement | null)[]>([]);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [place] = useState(() => layoutFor(window.innerWidth, window.innerHeight));
  const ready = phase === 'ready';
  const waiting = phase === 'wait';

  useEffect(() => {
    void preloadGiftFile();
  }, []);

  useEffect(() => {
    if (phase !== 'toss') buttonRef.current?.focus({ preventScroll: true });
    if (phase !== 'ready') return;
    playCelebrate();
    hapticCelebrate();
  }, [phase]);

  useEffect(() => {
    if (reduceMotion) return;
    void animate(
      '[data-trade-lid]',
      { x: place.box * 0.34, y: -place.box * 0.36, rotate: 17 },
      { type: 'spring', duration: 0.7, bounce: 0.35, delay: 0.42 },
    );
  }, [animate, place, reduceMotion]);

  const toss = useCallback(() => {
    hapticSelect();
    setPhase((current) => (current === 'wait' ? 'toss' : current));
  }, []);

  const shut = async () => {
    await animate(
      '[data-trade-part]',
      { rotate: [0, -5, 5, -4, 4, 0], scaleY: 1, scaleX: 1 },
      { duration: 0.42, ease: 'easeInOut' },
    );
    await animate(
      '[data-trade-lid]',
      { x: [null, 0, 0], y: [null, -place.box * 0.42, 0], rotate: [null, 0, 0] },
      { duration: 0.38, times: [0, 0.55, 1], ease: ['easeOut', 'easeIn'] },
    );
    playBoxPop();
    hapticImpact();
    setPhase('ready');
    void animate(
      '[data-trade-squash]',
      { scaleX: [1, 1.2, 0.92, 1.04, 1], scaleY: [1, 0.76, 1.14, 0.97, 1] },
      { duration: 0.6, ease: 'easeOut' },
    );
  };

  const land = (index: number) => {
    setLanded(index + 1);
    playFlyLand(index);
    hapticImpact();
    if (index === TICKETS_PER_GIFT - 1) {
      void shut();
      return;
    }
    void animate(
      '[data-trade-part]',
      { scaleX: [1, 1.09, 0.98, 1], scaleY: [1, 0.89, 1.03, 1] },
      { duration: 0.26, ease: 'easeOut' },
    );
  };

  const boxStyle = {
    left: place.boxLeft,
    top: place.boxTop,
    width: place.box,
    height: (place.box * BOX_UNITS_H) / BOX_UNITS,
    transformOrigin: '49.7% 96%',
  };
  const arrive = {
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, y: -140 },
    animate: { opacity: 1, y: 0 },
    transition: reduceMotion ? { duration: 0.2 } : { type: 'spring' as const, duration: 0.6, bounce: 0.3 },
  };

  return (
    <motion.div
      ref={stage}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      onClick={waiting ? toss : undefined}
      className={cn(
        'absolute inset-0 z-50 touch-manipulation overflow-clip bg-[radial-gradient(circle_at_50%_47%,#1f4a55,#0c1a2b_62%)] text-white',
        waiting && 'cursor-pointer',
      )}
    >
      <motion.div
        aria-hidden
        initial={false}
        animate={{ opacity: ready ? 1 : 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="absolute inset-x-0 h-[200vmax] -translate-y-1/2"
        style={{ top: place.mouthY + place.box * 0.1 }}
      >
        <RotatingRays colorClass="text-amber-400/25" size="200vmax" />
      </motion.div>

      <div
        className="absolute inset-x-0 z-10 px-6 text-center"
        style={{ top: 'calc(env(safe-area-inset-top) + 7vh)' }}
        aria-live="polite"
      >
        <motion.p
          key={ready ? 'ready' : 'toss'}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', duration: 0.5, bounce: 0.3 }}
          className="font-display text-[34px] uppercase leading-none tracking-wide"
        >
          {ready ? 'It’s a gift!' : `${TICKETS_PER_GIFT} tickets!`}
        </motion.p>
        <p className="mt-2.5 text-[16px] font-bold text-white/80">
          {ready ? 'You earned it together.' : 'They’re worth one gift.'}
        </p>
      </div>

      <motion.div {...arrive} aria-hidden className="absolute z-[1]" style={boxStyle}>
        <svg
          data-trade-part
          viewBox={`0 0 ${BOX_UNITS} ${BOX_UNITS_H}`}
          className={cn('h-full w-full overflow-visible', ready && 'invisible')}
          style={{ transformOrigin: boxStyle.transformOrigin }}
        >
          <path d="M107 452 347 362 787 434 547 526Z" fill="#0b4a17" stroke="#0e5d17" strokeWidth="12" strokeLinejoin="round" />
          <path d="M113 452 347 366 347 492Z" fill="#1b7a2a" />
          <path d="M347 366 781 434 547 522 347 490Z" fill="#0d5519" />
        </svg>
      </motion.div>

      {!reduceMotion && Array.from({ length: TICKETS_PER_GIFT }, (_, i) => {
        if (i < landed) return null;
        const slot = slots[i];
        const spot = fanSpot(i, place.gap);
        const fan = { x: spot.x, y: place.fanY + spot.y, rotate: spot.rotate, scale: 1 };
        const going = !waiting;
        const delay = i * TOSS_GAP_S;
        const flight = { duration: TOSS_S, delay };
        return (
          <span
            key={i}
            aria-hidden
            ref={(node) => { tickets.current[i] = node; }}
            className="pointer-events-none absolute z-[6] block"
            style={{
              left: place.x - TICKET_W / 2,
              top: -TICKET_H / 2,
              width: TICKET_W,
              height: TICKET_H,
            }}
          >
            <motion.span
              className="block h-full w-full"
              initial={
                slot
                  ? {
                      x: slot.left + slot.width / 2 - place.x,
                      y: slot.top + slot.height / 2,
                      scale: slot.width / TICKET_W,
                      rotate: 0,
                    }
                  : { ...fan, scale: 0.9 }
              }
              animate={
                going
                  ? {
                      x: [spot.x, spot.x * 1.08, 0, 0],
                      y: [fan.y, fan.y + 12, place.mouthY - 62, place.floorY],
                      rotate: [spot.rotate, spot.rotate * 1.3, spot.x > 0 ? -360 : 360, spot.x > 0 ? -360 : 360],
                      scale: [1, 0.94, 1, place.ticketScale],
                    }
                  : fan
              }
              transition={
                going
                  ? {
                      ...flight,
                      times: [0, 0.14, APEX, 1],
                      ease: ['easeOut', 'easeOut', 'easeIn'],
                    }
                  : { type: 'spring', duration: 0.6, bounce: 0.25, delay: i * 0.045 }
              }
              onUpdate={({ rotate }) => {
                const ticket = tickets.current[i];
                if (going && ticket && Math.abs(Number(rotate)) >= UPRIGHT) ticket.style.zIndex = '2';
              }}
              onAnimationComplete={() => {
                if (going) land(i);
              }}
            >
              <span
                className={cn('block h-full w-full', waiting && 'trade-ticket-wave')}
                style={{ animationDelay: `${1.1 + i * 0.09}s` }}
              >
                <MiniTicket className="h-full w-full" />
              </span>
            </motion.span>
          </span>
        );
      })}

      <motion.div {...arrive} aria-hidden className="pointer-events-none absolute z-[3]" style={boxStyle}>
        <div data-trade-squash className="h-full w-full" style={{ transformOrigin: boxStyle.transformOrigin }}>
          <div className={cn('relative h-full w-full', ready && !reduceMotion && 'trade-gift-call')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              data-trade-part
              src="/gift1.webp"
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full max-w-none"
              style={{ clipPath: BODY_CLIP, transformOrigin: boxStyle.transformOrigin }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              data-trade-lid
              src="/gift1.webp"
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full max-w-none"
              style={{ clipPath: LID_CLIP, transformOrigin: '50% 40%' }}
            />
          </div>
        </div>
      </motion.div>

      {!reduceMotion && (
        <div className="absolute z-[4]" style={{ left: place.x, top: place.mouthY }}>
          {landed > 0 && !ready && <Sparks key={landed} count={6} reach={place.box * 0.42} size={14} />}
          {ready && <Sparks key="ready" count={SPARKS} reach={place.box * 0.95} size={24} />}
        </div>
      )}

      {phase !== 'toss' && (
        <motion.div
          key={phase}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduceMotion ? 0 : waiting ? 0.5 : 0.25, duration: 0.25, ease: EASE_OUT }}
          className="absolute inset-x-0 bottom-0 z-30 px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <button
            ref={buttonRef}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              if (waiting) toss();
              else onOpenGift();
            }}
            className={cn('talk-gold-button mx-auto max-w-sm', waiting && 'trade-button-call')}
          >
            {waiting ? 'Toss them in' : 'Open it'}
          </button>
        </motion.div>
      )}
    </motion.div>
  );
}
