'use client';

import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import useSWR from 'swr';
import { Check, ChevronRight, TrainFront, Zap } from 'lucide-react';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { cn } from '@/lib/utils';
import {
  ADVENTURE_TASK_BOOST_MS,
  formatTripLeft,
  type AdventurePhase,
  type AdventureStatus,
} from '@/lib/adventure/adventure';

const FLASH_MS = 2400;
const ROLL = { type: 'spring', stiffness: 420, damping: 30 } as const;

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
    return (
      <div data-fly-hero-card className={cn('energy-ticket relative w-full', className)}>
        <div className="energy-ticket-sheet h-16" />
      </div>
    );
  }

  const who = frogName ?? 'Your frog';
  const talkable = phase === 'rested' && !!onTalk;
  const trip = phase === 'away' || phase === 'returning';

  let label: string;
  let detail: string | null = null;
  if (phase === 'away') label = `${who} is on the train`;
  else if (phase === 'returning') label = `${who} is heading home`;
  else if (talkable) {
    label = `${who} is back`;
    detail = 'Hear the story';
  } else if (phase === 'rested') {
    label = `${who} is back home`;
    detail = 'Next trip tomorrow';
  } else label = frogName ? `${frogName}'s energy` : 'Energy';

  const tripLeft = formatTripLeft((status.endsAt ?? now) - now);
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
      : phase === 'away'
        ? `${label}. Back in ${tripLeft}`
        : phase === 'returning'
          ? `${label}. Arriving`
          : `${label}. ${detail}`;

  const LabelIcon = trip ? TrainFront : phase === 'charging' ? Zap : null;
  const stubKey =
    phase === 'charging' ? `energy-${status.energy}` : phase === 'away' ? `left-${tripLeft}` : phase;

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
        'energy-ticket relative w-full text-left',
        talkable &&
          'cursor-pointer rounded-[18px] transition-transform duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        className,
      )}
    >
      <div className="energy-ticket-sheet flex h-16 items-stretch">
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 pl-4 pr-3.5">
          <div className="relative h-[18px] overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={flash ? `flash-${flash.id}` : `label-${phase}`}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={ROLL}
                className={cn(
                  'absolute inset-0 flex items-center gap-1.5 text-[14px] font-bold leading-none',
                  flash ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                {!flash && LabelIcon && (
                  <LabelIcon
                    aria-hidden
                    className={cn(
                      'h-[15px] w-[15px] shrink-0',
                      trip
                        ? 'text-sky-500 dark:text-sky-300'
                        : 'fill-amber-400 text-amber-500 dark:fill-amber-300 dark:text-amber-300',
                    )}
                    strokeWidth={2.5}
                  />
                )}
                <span className="min-w-0 truncate">{flash ? flash.text : label}</span>
              </motion.span>
            </AnimatePresence>
          </div>

          {detail ? (
            <span
              className={cn(
                'truncate text-[15px] font-black leading-none',
                talkable ? 'text-sky-600 dark:text-sky-300' : 'text-foreground',
              )}
            >
              {detail}
            </span>
          ) : (
            <div
              role="meter"
              aria-label={label}
              aria-valuetext={ariaText}
              aria-valuemin={0}
              aria-valuemax={status.max}
              aria-valuenow={phase === 'charging' ? status.energy : status.max}
            >
              {phase === 'charging' ? (
                <div className="flex h-3.5 w-full gap-1.5">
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
                            'absolute inset-0 origin-left rounded-full bg-amber-400 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
                            filled ? 'scale-x-100' : 'scale-x-0',
                          )}
                        />
                        {filled && <span aria-hidden className="quest-bar-gloss quest-bar-gloss-sm" />}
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
                <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-foreground/[0.08] dark:bg-white/[0.1]">
                  <div
                    className="absolute inset-0 rounded-full bg-sky-400 transition-[clip-path] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ clipPath: `inset(0 ${100 - tripDone * 100}% 0 0 round 9999px)` }}
                  />
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: `${tripDone * 100}%` }}
                  >
                    <span className="quest-bar-gloss quest-bar-gloss-sm" />
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        <span
          aria-hidden
          className="my-3 w-0 shrink-0 border-l-2 border-dashed border-foreground/[0.14] dark:border-white/[0.16]"
        />

        <div
          aria-hidden
          className="relative flex w-[var(--energy-stub)] shrink-0 items-center justify-center overflow-hidden"
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={stubKey}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
              transition={ROLL}
              className="flex flex-col items-center justify-center gap-1 whitespace-nowrap leading-none"
            >
              {phase === 'charging' && (
                <span className="text-[24px] font-black tabular-nums tracking-tight text-foreground">
                  {status.energy}
                  <span className="text-[15px] text-muted-foreground">/{status.max}</span>
                </span>
              )}
              {phase === 'away' && (
                <>
                  <span className="text-[11px] font-bold text-muted-foreground">Back in</span>
                  <span className="text-[16px] font-black tabular-nums tracking-tight text-sky-600 dark:text-sky-300">
                    {tripLeft}
                  </span>
                </>
              )}
              {phase === 'returning' && (
                <span className="text-[14px] font-black text-sky-600 dark:text-sky-300">
                  Arriving
                </span>
              )}
              {talkable && (
                <span className="grid h-9 w-9 place-items-center rounded-full bg-sky-500 text-white shadow-[0_3px_0_0_#0369a1]">
                  <ChevronRight className="h-5 w-5" strokeWidth={3.5} />
                </span>
              )}
              {phase === 'rested' && !talkable && (
                <span className="grid h-8 w-8 place-items-center rounded-full bg-primary/[0.12] text-primary dark:bg-primary/[0.18]">
                  <Check className="h-[18px] w-[18px]" strokeWidth={3.5} />
                </span>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
