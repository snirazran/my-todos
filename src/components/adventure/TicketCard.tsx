'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { TrainMarker } from '@/components/ui/PondMeter';
import { TICKETS_PER_GIFT } from '@/lib/adventure/adventure';
import { cn } from '@/lib/utils';

export function MiniTicket({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('mini-ticket talk-ticket block', className)}>
      <span className="mini-ticket-sheet flex h-full w-full flex-col items-center justify-evenly">
        <TrainMarker className="h-auto w-[66%] shrink-0" />
        <span className="w-[62%] border-t-2 border-dashed border-[color:var(--ticket-rule)]" />
        <span className="flex w-[46%] flex-col gap-[3px]">
          <span className="h-[3px] rounded-full bg-[color:var(--ticket-rule)]" />
          <span className="h-[3px] w-2/3 rounded-full bg-[color:var(--ticket-rule)]" />
        </span>
      </span>
    </span>
  );
}

export function TicketCard({
  before,
  stamped,
  slotsRef,
  onStamp,
}: {
  before: number;
  stamped: boolean;
  slotsRef?: React.RefObject<HTMLDivElement | null>;
  onStamp?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const filled = before + (stamped ? 1 : 0);
  const left = TICKETS_PER_GIFT - filled;
  const full = left <= 0;
  return (
    <div
      role="img"
      aria-label={`${filled} of ${TICKETS_PER_GIFT} tickets collected for a gift`}
      className={cn('ticket-card w-full rounded-[22px] px-3 pb-3 pt-2.5', full && 'ticket-card-full')}
    >
      <p aria-hidden className="mb-2 px-0.5 text-[14px] font-black leading-none">
        {full ? 'Card full!' : left === 1 ? '1 more ticket for a gift' : `${left} more tickets for a gift`}
      </p>
      <div aria-hidden className="flex items-center gap-1.5">
        <div ref={slotsRef} className="grid flex-1 grid-cols-5 gap-1.5">
          {Array.from({ length: TICKETS_PER_GIFT }, (_, i) => (
            <span key={i} data-ticket-slot className="ticket-slot relative block aspect-[3/4] rounded-[10px]">
              {i < before && <MiniTicket className="absolute inset-0" />}
              {i === before && stamped && (
                <motion.span
                  className="absolute inset-0 z-10 block"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 2.4, y: -70, rotate: -18 }}
                  animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
                  transition={
                    reduceMotion
                      ? { duration: 0.2 }
                      : { opacity: { duration: 0.12 }, default: { type: 'spring', duration: 0.5, bounce: 0.28 } }
                  }
                  onAnimationStart={() => window.setTimeout(() => onStamp?.(), reduceMotion ? 0 : 190)}
                >
                  <MiniTicket className="absolute inset-0" />
                </motion.span>
              )}
            </span>
          ))}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/packs/pack-simple-holo.webp" alt="" draggable={false} className="ticket-card-gift h-[66px] w-[48px] shrink-0 object-contain" />
      </div>
    </div>
  );
}
