'use client';

import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import useSWR from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { cn } from '@/lib/utils';
import {
  ADVENTURE_TASK_BOOST_MS,
  formatTripLeft,
  type AdventurePhase,
  type AdventureStatus,
} from '@/lib/adventure/adventure';

const FLASH_MS = 2400;

type Flash = { id: number; text: string };

export function FrogEnergyDeck({
  status,
  phase,
  now,
  className,
  onTalk,
}: {
  status: AdventureStatus | null;
  phase: AdventurePhase | null;
  now: number;
  className?: string;
  onTalk?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const { data: profile } = useSWR<{ frogName?: string | null }>(
    '/api/user',
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const rawName = profile?.frogName?.trim();
  const frogName = rawName && rawName.length <= 14 ? rawName : null;

  const [flash, setFlash] = React.useState<Flash | null>(null);
  const flashIdRef = React.useRef(0);
  const flashTimerRef = React.useRef(0);
  const prevRef = React.useRef<{ energy: number; endsAt: number | null } | null>(null);

  React.useEffect(() => {
    if (!status) return;
    const prev = prevRef.current;
    prevRef.current = { energy: status.energy, endsAt: status.endsAt };
    if (!prev) return;
    let text: string | null = null;
    if (phase === 'charging' && status.energy > prev.energy) text = '+1 energy';
    if (
      phase === 'away' &&
      prev.endsAt !== null &&
      status.endsAt !== null &&
      prev.endsAt - status.endsAt >= ADVENTURE_TASK_BOOST_MS - 1000
    ) {
      text = `${Math.round((prev.endsAt - status.endsAt) / 60_000)} min sooner`;
    }
    if (!text) return;
    flashIdRef.current += 1;
    setFlash({ id: flashIdRef.current, text });
    window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlash(null), FLASH_MS);
  }, [status, phase]);

  React.useEffect(() => () => window.clearTimeout(flashTimerRef.current), []);

  if (!status || !phase) {
    return <div data-fly-hero-card className={cn('relative h-[72px] w-full', className)} />;
  }

  const who = frogName ?? 'Your frog';
  let label: string;
  let value: string;
  if (phase === 'away') {
    label = `${who} is on the train`;
    value = `Back in ${formatTripLeft((status.endsAt ?? now) - now)}`;
  } else if (phase === 'returning') {
    label = `${who} is heading home`;
    value = 'Arriving';
  } else if (phase === 'rested' && onTalk) {
    label = `${who} is back`;
    value = 'Hear the story';
  } else if (phase === 'rested') {
    label = `${who} is back home`;
    value = 'Next trip tomorrow';
  } else {
    label = frogName ? `${frogName}'s energy` : 'Energy';
    value = `${status.energy}/${status.max}`;
  }

  const tripTotal =
    status.startedAt !== null && status.endsAt !== null
      ? Math.max(1, status.endsAt - status.startedAt)
      : 1;
  const tripDone =
    phase === 'away' && status.startedAt !== null
      ? Math.max(0, Math.min(1, (now - status.startedAt) / tripTotal))
      : 1;

  const ariaText =
    phase === 'charging'
      ? `${status.energy} of ${status.max} energy. ${status.max - status.energy} more ${status.max - status.energy === 1 ? 'task' : 'tasks'} until an adventure`
      : `${label}. ${value}`;

  const talkable = phase === 'rested' && !!onTalk;

  return (
    <div
      data-fly-hero-card
      data-hint="energy-bar"
      {...(talkable
        ? {
            role: 'button',
            tabIndex: 0,
            onClick: onTalk,
            onKeyDown: (event: React.KeyboardEvent) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              onTalk?.();
            },
          }
        : {})}
      className={cn(
        'relative w-full text-left',
        talkable &&
          'cursor-pointer rounded-[19px] transition-transform duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        className,
      )}
    >
      <div className={cn('relative flex w-full flex-col gap-2.5 px-4', phase === 'rested' ? 'py-3.5' : 'pb-4 pt-3')}>
        <span
          aria-hidden
          className="absolute bottom-full left-1/2 h-0 w-0 -translate-x-1/2 border-x-[9px] border-b-[8px] border-x-transparent border-b-[hsl(var(--card-raised))]"
        />
        <div className="flex h-5 items-center justify-between gap-3">
          <span className="min-w-0 truncate text-[14px] font-bold text-muted-foreground">
            {label}
          </span>
          <div className="relative h-5 shrink-0 overflow-hidden">
            <span aria-hidden className="invisible block whitespace-nowrap text-[15px] font-black leading-5">
              {flash ? flash.text : value}
            </span>
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={flash ? `flash-${flash.id}` : `${phase}-${value}`}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className={cn(
                  'absolute inset-0 flex items-center justify-end whitespace-nowrap text-[15px] font-black leading-none tabular-nums',
                  flash
                    ? 'text-primary'
                    : phase === 'away' || phase === 'returning' || talkable
                      ? 'text-sky-600 dark:text-sky-300'
                      : 'text-amber-600 dark:text-amber-300',
                )}
              >
                {flash ? flash.text : value}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>

        {phase !== 'rested' && (
          <div role="meter" aria-label={label} aria-valuetext={ariaText} aria-valuemin={0} aria-valuemax={status.max} aria-valuenow={phase === 'charging' ? status.energy : status.max}>
            {phase === 'charging' ? (
              <div className="flex h-4 w-full gap-1.5">
                {Array.from({ length: status.max }).map((_, i) => {
                  const filled = i < status.energy;
                  const justFilled = !!flash && filled && i === status.energy - 1;
                  return (
                    <div
                      key={i}
                      className="relative h-full flex-1 overflow-hidden rounded-full bg-foreground/[0.08] dark:bg-white/[0.1]"
                    >
                      <div
                        className={cn(
                          'absolute inset-0 origin-left rounded-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
                          'bg-amber-400',
                          filled ? 'scale-x-100' : 'scale-x-0',
                        )}
                      />
                      {filled && (
                        <div
                          aria-hidden
                          className="absolute left-2 right-2 top-[3px] h-[4px] rounded-full bg-white/40"
                        />
                      )}
                      {justFilled && !reduceMotion && (
                        <span
                          key={flash!.id}
                          aria-hidden
                          className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/80 to-transparent"
                          style={{ animation: 'bar-shine 900ms ease-out 250ms both' }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="relative h-4 w-full overflow-hidden rounded-full bg-foreground/[0.08] dark:bg-white/[0.1]">
                <div
                  className="absolute inset-0 rounded-full bg-sky-400 transition-[clip-path] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ clipPath: `inset(0 ${100 - tripDone * 100}% 0 0 round 9999px)` }}
                />
                <div
                  aria-hidden
                  className="absolute left-2 top-[3px] h-[4px] rounded-full bg-white/40 transition-[right] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ right: `calc(${100 - tripDone * 100}% + 10px)` }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
