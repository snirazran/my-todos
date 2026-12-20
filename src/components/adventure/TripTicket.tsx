'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

function ticketParts(day: string | null) {
  const time = day ? Date.parse(`${day}T12:00:00Z`) : NaN;
  const known = Number.isFinite(time);
  const date = known ? new Date(time) : new Date();
  const timeZone = known ? 'UTC' : undefined;
  return {
    date: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone }).format(date),
    year: new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone }).format(date),
  };
}

export function TripTicket({
  who,
  day,
  total,
  onStamp,
}: {
  who: string;
  day: string | null;
  total: number;
  onStamp?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const { date, year } = ticketParts(day);
  const count = `${total} ${total === 1 ? 'ticket' : 'tickets'}`;

  return (
    <div className="trip-ticket w-full">
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, rotate: -5 }}
        animate={{ opacity: 1, y: 0, rotate: -1.5 }}
        transition={
          reduceMotion
            ? { duration: 0.2 }
            : { opacity: { duration: 0.18, ease: 'easeOut' }, default: { type: 'spring', duration: 0.5, bounce: 0.22 } }
        }
        className="trip-ticket-stack relative mx-auto w-[calc(100%-10px)]"
      >
        {total > 2 && (
          <span aria-hidden className="trip-ticket-under absolute inset-0 translate-x-[5px] translate-y-[7px] rotate-[4.5deg] opacity-60" />
        )}
        {total > 1 && (
          <span aria-hidden className="trip-ticket-under absolute inset-0 translate-x-[3px] translate-y-[4px] rotate-[2.2deg]" />
        )}
        <div
          role="img"
          aria-label={`Train ticket, day return, ${date} ${year}, passenger ${who}`}
          className="trip-ticket-sheet relative p-2"
        >
          <div className="flex items-center gap-[4.5cqi] rounded-lg border-2 border-dashed border-[color:var(--ticket-rule)] px-[6cqi] py-[4.6cqi]">
            <motion.div
              aria-hidden
              initial={reduceMotion ? false : { opacity: 0, scale: 1.3 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.42, duration: 0.2, ease: EASE_OUT }}
              onAnimationStart={onStamp}
              className="shrink-0 text-center"
            >
              <span className="block whitespace-nowrap font-display text-[length:clamp(26px,12.2cqi,42px)] leading-[0.9] uppercase">
                {date}
              </span>
              <span className="mt-1.5 block text-[10.5px] font-black leading-none tracking-[0.16em]">
                {year}
              </span>
            </motion.div>
            <span aria-hidden className="w-0.5 self-stretch rounded-full bg-[color:var(--ticket-rule)] opacity-60" />
            <div aria-hidden className="min-w-0 flex-1">
              <span className="block whitespace-nowrap font-display text-[length:clamp(15px,6cqi,21px)] leading-none tracking-[0.02em] uppercase">
                Day return
              </span>
              <span className="mt-1.5 block truncate text-[11.5px] font-bold leading-tight">
                Frogress Railway
              </span>
              <span className="block truncate text-[11.5px] font-black leading-tight">{who}</span>
            </div>
          </div>
        </div>
      </motion.div>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: reduceMotion ? 0 : 0.5, duration: 0.2, ease: 'easeOut' }}
        className="mt-3.5 text-balance text-center text-[13.5px] font-semibold leading-snug text-muted-foreground"
      >
        You made this trip possible. You have{' '}
        <span className="font-black text-foreground">{count}</span>.
      </motion.p>
    </div>
  );
}
