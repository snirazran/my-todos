'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useAnimate, useReducedMotion } from 'framer-motion';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { RotatingRays } from '@/components/ui/gift-box/RotatingRays';
import { TICKETS_PER_GIFT } from '@/lib/adventure/adventure';
import { playBoxPop, playCelebrate, playFlyLand } from '@/lib/catchSounds';
import { hapticCelebrate, hapticImpact, hapticSelect } from '@/lib/haptics';
import { MiniTicket } from './TicketCard';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const TICKET_W = 58;
const TICKET_H = 77;
const FAN_X = 64;
const FAN_Y = 150;
const FIRST_TOSS_MS = 1500;
const AUTO_TOSS_MS = 900;
const SPARKS = 14;

const fanSpot = (index: number, gap: number) => {
  const offset = index - (TICKETS_PER_GIFT - 1) / 2;
  return { x: offset * gap, y: FAN_Y + offset * offset * 9, rotate: offset * 9 };
};

export function TicketTrade({
  slots,
  onOpenGift,
}: {
  slots: DOMRect[];
  onOpenGift: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [tossed, setTossed] = useState(reduceMotion ? TICKETS_PER_GIFT : 0);
  const [landed, setLanded] = useState(reduceMotion ? TICKETS_PER_GIFT : 0);
  const [box, animateBox] = useAnimate<HTMLDivElement>();
  const openRef = useRef<HTMLButtonElement | null>(null);
  const tossRef = useRef<HTMLButtonElement | null>(null);
  const ready = landed >= TICKETS_PER_GIFT;
  const [center] = useState(() => ({ x: window.innerWidth / 2, y: window.innerHeight * 0.45 }));

  const toss = useCallback(() => {
    setTossed((count) => Math.min(TICKETS_PER_GIFT, count + 1));
  }, []);

  useEffect(() => {
    if (tossed >= TICKETS_PER_GIFT) return;
    const timer = window.setTimeout(toss, tossed === 0 ? FIRST_TOSS_MS : AUTO_TOSS_MS);
    return () => window.clearTimeout(timer);
  }, [tossed, toss]);

  useEffect(() => {
    (ready ? openRef : tossRef).current?.focus({ preventScroll: true });
    if (!ready) return;
    playCelebrate();
    hapticCelebrate();
  }, [ready]);

  const gap = Math.min(FAN_X, (center.x - TICKET_W) / 2);
  const peak = -Math.min(180, center.y - 205);

  const land = (index: number) => {
    const last = index === TICKETS_PER_GIFT - 1;
    setLanded((count) => count + 1);
    if (last) playBoxPop();
    else playFlyLand(index);
    hapticImpact();
    const size = 0.8 + (index + 1) * 0.04;
    void animateBox(
      box.current,
      last
        ? { scaleX: [size, 1.28, 0.9, 1.05, 1], scaleY: [size, 0.68, 1.22, 0.96, 1] }
        : { scaleX: [size, size * 1.16, size * 0.96, size], scaleY: [size, size * 0.84, size * 1.06, size] },
      { duration: last ? 0.62 : 0.34, ease: 'easeOut' },
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className="absolute inset-0 z-50 overflow-hidden bg-[radial-gradient(circle_at_50%_42%,#1f4a55,#0c1a2b_62%)] text-white"
    >
      <motion.div
        aria-hidden
        initial={false}
        animate={{ opacity: ready ? 1 : 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="absolute inset-x-0 h-[200vmax] -translate-y-1/2"
        style={{ top: center.y }}
      >
        <RotatingRays colorClass="text-amber-400/25" size="200vmax" />
      </motion.div>

      <div
        className="absolute inset-x-0 z-10 px-6 text-center"
        style={{ top: 'calc(env(safe-area-inset-top) + 9vh)' }}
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
          {ready ? 'You earned it together.' : 'Tap to toss them in'}
        </p>
      </div>

      <div className="absolute left-1/2 z-10" style={{ top: center.y }}>
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -160 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduceMotion ? { duration: 0.2 } : { type: 'spring', duration: 0.6, bounce: 0.3 }}
          className="absolute -left-[111px] -top-[219px]"
        >
          <div
            ref={box}
            className="h-[300px] w-[222px]"
            style={{ transform: reduceMotion ? undefined : 'scale(0.8)', transformOrigin: '50% 90%' }}
          >
            <GiftRive className="h-full w-full" color={0} ambient="jump" eager={ready} paused={!ready} />
          </div>
        </motion.div>

        {ready && !reduceMotion && Array.from({ length: SPARKS }, (_, i) => {
          const angle = (i / SPARKS) * Math.PI * 2;
          const reach = i % 2 ? 175 : 130;
          return (
            <motion.svg
              key={i}
              aria-hidden
              viewBox="0 0 24 24"
              className="pointer-events-none absolute -ml-3 -mt-3 h-6 w-6"
              style={{ fill: i % 3 ? '#ffd573' : '#8fdd74' }}
              initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
              animate={{ x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, scale: [0.4, 1.2, 0.5], opacity: [1, 1, 0], rotate: 90 }}
              transition={{ duration: 0.75, ease: EASE_OUT }}
            >
              <path d="M12 0c1.2 7.4 4.6 10.8 12 12-7.4 1.2-10.8 4.6-12 12-1.2-7.4-4.6-10.8-12-12C7.4 10.8 10.8 7.4 12 0Z" />
            </motion.svg>
          );
        })}
      </div>

      {!reduceMotion && Array.from({ length: TICKETS_PER_GIFT }, (_, i) => {
        const slot = slots[i];
        const spot = fanSpot(i, gap);
        const going = i < tossed;
        return (
          <motion.span
            key={i}
            aria-hidden
            className="pointer-events-none absolute z-20 block"
            style={{ left: center.x - TICKET_W / 2, top: center.y - TICKET_H / 2, width: TICKET_W, height: TICKET_H }}
            initial={
              slot
                ? {
                    x: slot.left + slot.width / 2 - center.x,
                    y: slot.top + slot.height / 2 - center.y,
                    scale: slot.width / TICKET_W,
                    rotate: 0,
                  }
                : { ...spot, scale: 0.9, opacity: 0 }
            }
            animate={
              going
                ? {
                    x: [spot.x, spot.x * 0.7, 0],
                    y: [spot.y, peak, 6],
                    rotate: [spot.rotate, 200, 360],
                    scale: [1, 1.12, 0.4],
                    opacity: [1, 1, 0],
                  }
                : { ...spot, scale: 1, opacity: 1 }
            }
            transition={
              going
                ? {
                    duration: 0.5,
                    times: [0, 0.5, 1],
                    ease: ['easeOut', 'easeIn'],
                    opacity: { duration: 0.5, times: [0, 0.92, 1] },
                  }
                : { type: 'spring', duration: 0.6, bounce: 0.25, delay: i * 0.045 }
            }
            onAnimationComplete={() => {
              if (going) land(i);
            }}
          >
            <MiniTicket className="h-full w-full" />
          </motion.span>
        );
      })}

      {ready ? (
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduceMotion ? 0 : 0.2, duration: 0.25, ease: EASE_OUT }}
          className="absolute inset-x-0 bottom-0 z-30 px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <button ref={openRef} type="button" onClick={onOpenGift} className="talk-gold-button mx-auto max-w-sm">
            Open it
          </button>
        </motion.div>
      ) : (
        <button
          ref={tossRef}
          type="button"
          aria-label="Toss a ticket into the box"
          onClick={() => {
            hapticSelect();
            toss();
          }}
          className="absolute inset-0 z-30 cursor-pointer touch-manipulation outline-none"
        />
      )}
    </motion.div>
  );
}
