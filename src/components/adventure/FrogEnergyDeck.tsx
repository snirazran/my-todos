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
const ENERGY_BAR =
  'relative flex h-9 w-full items-center gap-2.5 rounded-[18px] bg-[rgba(18,24,21,0.32)] px-3.5 backdrop-blur-[6px]';
const ROLL = { type: 'spring', stiffness: 420, damping: 30 } as const;

type Flash = { id: number; text: string; phase: AdventurePhase };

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

  const [cue, setCue] = React.useState<Flash | null>(null);
  const flash = cue?.phase === phase ? cue : null;
  const flashIdRef = React.useRef(0);
  const flashTimerRef = React.useRef(0);
  const prevRef = React.useRef<{ energy: number; endsAt: number | null } | null>(null);

  React.useEffect(() => {
    if (!status || !phase) return;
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
    setCue({ id: flashIdRef.current, text, phase });
    window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setCue(null), FLASH_MS);
  }, [status, phase]);

  React.useEffect(() => () => window.clearTimeout(flashTimerRef.current), []);

  if (!status || !phase) {
    return (
      <div data-fly-hero-card className={cn(ENERGY_BAR, className)}>
        <Zap aria-hidden className="h-4 w-4 shrink-0 fill-[#F5C542] text-[#F5C542]" strokeWidth={2.5} />
        <span className="text-[13px] font-extrabold text-white">Energy</span>
        <div className="flex h-2.5 flex-1 gap-[5px]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex-1 rounded-[5px] bg-white/[0.28]" />
          ))}
        </div>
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
  } else label = 'Energy';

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

  const LabelIcon = trip ? TrainFront : Zap;
  const energyFlash = phase === 'charging' ? flash : null;
  let endKey: string = phase;
  if (phase === 'charging') endKey = `energy-${status.energy}`;
  if (phase === 'away') endKey = flash ? `boost-${flash.id}` : `left-${tripLeft}`;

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
        ENERGY_BAR,
        'text-left [container-type:inline-size]',
        talkable &&
          'cursor-pointer transition-transform duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70',
        className,
      )}
    >
      <LabelIcon
        aria-hidden
        className={cn(
          'h-4 w-4 shrink-0',
          trip ? 'text-sky-300' : 'fill-[#F5C542] text-[#F5C542]',
        )}
        strokeWidth={2.5}
      />

      <div
        className={cn(
          'relative h-5 min-w-0 items-center overflow-hidden',
          trip ? 'hidden [@container(min-width:32rem)]:grid' : 'grid',
          phase === 'charging' && !flash ? 'shrink-0' : 'shrink',
          detail && 'flex-1',
        )}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={energyFlash ? `flash-${energyFlash.id}` : `label-${phase}`}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={ROLL}
            className={cn(
              'col-start-1 row-start-1 truncate text-[13px] font-extrabold leading-5',
              energyFlash ? 'text-[#F5C542]' : 'text-white',
            )}
          >
            {energyFlash?.text ?? label}
          </motion.span>
        </AnimatePresence>
      </div>

      {detail ? null : (
        <div
          role="meter"
          aria-label={label}
          aria-valuetext={ariaText}
          aria-valuemin={0}
          aria-valuemax={trip ? 100 : status.max}
          aria-valuenow={trip ? Math.round(tripDone * 100) : status.energy}
          className="flex h-2.5 min-w-[72px] flex-1 gap-[5px]"
        >
          {phase === 'charging' ? (
            Array.from({ length: status.max }).map((_, i) => {
              const filled = i < status.energy;
              const justFilled = !!flash && filled && i === status.energy - 1;
              return (
                <div key={i} className="relative h-full flex-1 overflow-hidden rounded-[5px] bg-white/[0.28]">
                  <div
                    className={cn(
                      'absolute inset-0 origin-left rounded-[5px] bg-[#F5C542] transition-transform duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                      filled ? 'scale-x-100' : 'scale-x-0',
                    )}
                  />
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
            })
          ) : (
            <div className="relative h-full flex-1 overflow-hidden rounded-[5px] bg-white/[0.28]">
              <div
                className="absolute inset-0 rounded-[5px] bg-sky-300 transition-[clip-path] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{ clipPath: `inset(0 ${100 - tripDone * 100}% 0 0 round 5px)` }}
              />
            </div>
          )}
        </div>
      )}

      <div aria-hidden className="relative flex shrink-0 items-center overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={endKey}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
            transition={ROLL}
            className="flex items-center gap-1 whitespace-nowrap leading-none"
          >
            {phase === 'charging' && (
              <span className="text-[15px] font-extrabold tabular-nums text-[#F5C542]">
                {status.energy}/{status.max}
              </span>
            )}
            {phase === 'away' && (
              <span
                className={cn(
                  'text-[13px] font-extrabold tabular-nums',
                  flash ? 'text-[#F5C542]' : 'text-sky-200',
                )}
              >
                {flash?.text ?? `Back in ${tripLeft}`}
              </span>
            )}
            {phase === 'returning' && (
              <span className="text-[13px] font-extrabold text-sky-200">Arriving</span>
            )}
            {talkable && (
              <span className="flex items-center text-[13px] font-extrabold text-sky-200">
                {detail}
                <ChevronRight className="h-4 w-4" strokeWidth={3} />
              </span>
            )}
            {phase === 'rested' && !talkable && (
              <span className="flex items-center gap-1 text-[13px] font-bold text-white/75">
                <Check className="h-3.5 w-3.5 text-[#F5C542]" strokeWidth={3.5} />
                {detail}
              </span>
            )}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}
