'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useAnimate, useReducedMotion } from 'framer-motion';
import { RotatingRays } from '@/components/ui/gift-box/RotatingRays';
import { TICKETS_PER_GIFT } from '@/lib/adventure/adventure';
import { playCelebrate, playFlyLand, playPackLand } from '@/lib/catchSounds';
import { hapticCelebrate, hapticImpact, hapticSelect } from '@/lib/haptics';
import { warmPacks } from '@/lib/packs/packRenderer';
import { PACK_RATIO, PACK_TEAR } from '@/lib/packs/tiers';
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

const SPARK_PATH = 'M12 0c1.2 7.4 4.6 10.8 12 12-7.4 1.2-10.8 4.6-12 12-1.2-7.4-4.6-10.8-12-12C7.4 10.8 10.8 7.4 12 0Z';

type Phase = 'wait' | 'toss' | 'ready';

const layoutFor = (width: number, height: number) => {
  const box = Math.max(128, Math.min(184, height * 0.205));
  const tall = box * PACK_RATIO;
  const boxTop = height * 0.47 - tall / 2;
  const mouthY = boxTop + tall * PACK_TEAR;
  const x = width / 2;
  const ticketScale = (box * 0.52) / TICKET_W;
  return {
    box,
    boxTop,
    x,
    boxLeft: x - box / 2,
    mouthY,
    floorY: mouthY + 12 + (TICKET_H * ticketScale) / 2,
    ticketScale,
    fanY: boxTop + tall + 62,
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
    warmPacks();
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
      { x: place.box * 0.3, y: -place.box * 0.5, rotate: 19 },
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
    playPackLand();
    hapticImpact();
    setPhase('ready');
    void animate(
      '[data-trade-seam]',
      { opacity: [0, 1, 0], scaleX: [0.1, 1, 1] },
      { duration: 0.6, times: [0, 0.45, 1], ease: 'easeOut' },
    );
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
    height: place.box * PACK_RATIO,
    transformOrigin: '50% 100%',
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
        <div data-trade-part className={cn('relative h-full w-full', ready && 'invisible')} style={{ transformOrigin: boxStyle.transformOrigin }}>
          <span
            className="absolute inset-x-[1.5%] rounded-[50%] bg-[linear-gradient(180deg,#dfe5f2,#8d97b3)] shadow-[inset_0_-6px_10px_rgba(20,30,60,0.55)]"
            style={{ top: `${PACK_TEAR * 100}%`, height: place.box * 0.15, marginTop: -place.box * 0.075 }}
          />
        </div>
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
              src="/packs/pack-simple-body.webp"
              alt=""
              draggable={false}
              className="absolute inset-x-0 bottom-0 w-full max-w-none"
              style={{ height: `${(1 - PACK_TEAR) * 100}%`, transformOrigin: '50% 100%' }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              data-trade-lid
              src="/packs/pack-simple-strip.webp"
              alt=""
              draggable={false}
              className="absolute inset-x-0 top-0 w-full max-w-none"
              style={{ height: `${PACK_TEAR * 100 + 0.2}%`, transformOrigin: '50% 100%' }}
            />
            <span
              data-trade-seam
              className="absolute inset-x-0 h-1 -translate-y-1/2 rounded-full bg-white opacity-0 shadow-[0_0_14px_4px_rgba(255,240,190,0.9)]"
              style={{ top: `${PACK_TEAR * 100}%` }}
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
